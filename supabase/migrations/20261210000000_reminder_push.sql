create table public.reminder_push_configuration (
  singleton boolean primary key default true check (singleton),
  public_key text not null check (public_key ~ '^B[A-Za-z0-9_-]{86}$')
);
alter table public.reminder_push_configuration enable row level security;
revoke all on public.reminder_push_configuration from public, anon, authenticated;
grant select (public_key) on public.reminder_push_configuration to authenticated;
create policy "Signed-in devices can read the public push key" on public.reminder_push_configuration
for select to authenticated using (true);

create function public.reminder_push_valid_schedule(schedules jsonb, zone text)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(schedules) = 'object'
    and not exists (
      select 1
      from unnest(array['decision', 'principle', 'week', 'month']) as kinds(kind)
      where jsonb_typeof(schedules -> kind -> 'enabled') is distinct from 'boolean'
         or coalesce(schedules -> kind ->> 'time', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    )
    and exists (select 1 from pg_catalog.pg_timezone_names where name = zone),
    false
  );
$$;

create table public.reminder_push_devices (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 40 and 2048 and endpoint ~ '^https://'),
  auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}={0,2}$'),
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]{87}={0,2}$'),
  time_zone text not null,
  schedules jsonb not null check (octet_length(schedules::text) <= 512 and public.reminder_push_valid_schedule(schedules, time_zone)),
  decision_day smallint not null check (decision_day between 1 and 7),
  principle_id text check (length(principle_id) between 1 and 256),
  sound boolean not null default false,
  dismissed jsonb not null default '{}'::jsonb check (jsonb_typeof(dismissed) = 'object' and octet_length(dismissed::text) <= 128),
  configuration_version uuid not null default gen_random_uuid(),
  last_attempt jsonb not null default '{}'::jsonb
);
create index reminder_push_devices_owner_idx on public.reminder_push_devices(user_id);

alter table public.reminder_push_devices enable row level security;
revoke all on public.reminder_push_devices from public, anon, authenticated;
grant select (id, user_id), delete on public.reminder_push_devices to authenticated;
grant insert (id, user_id, endpoint, auth_key, public_key, time_zone, schedules, decision_day, principle_id, sound, dismissed),
  update (endpoint, auth_key, public_key, time_zone, schedules, decision_day, principle_id, sound, dismissed)
  on public.reminder_push_devices to authenticated;
grant select, update, delete on public.reminder_push_devices to service_role;
grant select (user_id, payload) on public.trajectory_snapshots to service_role;

create policy "Owners manage their reminder devices" on public.reminder_push_devices
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create function public.reminder_push_change_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new is distinct from old then
    new.configuration_version := gen_random_uuid();
  end if;
  return new;
end;
$$;

create trigger reminder_push_change_version
before update of endpoint, auth_key, public_key, time_zone, schedules, decision_day, principle_id, sound, dismissed
on public.reminder_push_devices for each row execute function public.reminder_push_change_version();

create function public.reminder_push_array(value jsonb)
returns setof jsonb language sql immutable set search_path = '' as $$
  select jsonb_array_elements(case when jsonb_typeof(value) = 'array' then value else '[]'::jsonb end);
$$;

-- Each snapshot can differ from what the device last displayed. Read the current saved
-- snapshot and expose only a yes/no result to the queue.
create function public.reminder_push_review_has_content(snapshot jsonb, kind text, starts date, ends date)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.reminder_push_array(snapshot -> 'dailyEntries') as entries(entry)
    where entry ->> 'date' between starts::text and ends::text
      and (
        exists (
          select 1 from unnest(array[
            'sleepMinutes', 'timeInBedMinutes', 'energy', 'sleepQuality', 'actionDirection',
            'nutritionState', 'weightKg', 'specialDay', 'experimentCompleted'
          ]) as fields(field)
          where entry ->> field is not null
        )
        or exists (
          select 1 from unnest(array[
            'bedtime', 'wakeTime', 'careerState', 'importantFact', 'nutritionNote', 'contextNote', 'experimentNote'
          ]) as fields(field)
          where btrim(coalesce(entry ->> field, '')) <> ''
        )
        or (entry -> 'recordedFields') ?| array['actionDirection', 'careerStates', 'activities', 'lifeAreas', 'contextFactors']
        or exists (
          select 1 from unnest(array['careerStates', 'activities', 'lifeAreas', 'contextFactors']) as fields(field)
          where exists (select 1 from public.reminder_push_array(entry -> field))
        )
        or exists (
          select 1 from unnest(array['activitiesRecorded', 'lifeAreasRecorded', 'contextFactorsRecorded']) as fields(field)
          where entry ->> field = 'true'
        )
      )
  )
  or exists (
    select 1
    from public.reminder_push_array(snapshot -> 'results') as results(entry)
    where entry ->> 'date' between starts::text and ends::text
      and (btrim(coalesce(entry ->> 'title', '')) <> '' or btrim(coalesce(entry ->> 'note', '')) <> '')
  )
  or exists (
    select 1
    from public.reminder_push_array(snapshot -> 'lifeEvents') as events(entry)
    where entry ->> 'date' between starts::text and ends::text
      and (btrim(coalesce(entry ->> 'title', '')) <> '' or btrim(coalesce(entry ->> 'note', '')) <> '')
  )
  or (kind = 'month' and (
    exists (
      select 1 from public.reminder_push_array(snapshot -> 'selfReminders') as reminders(entry)
      where entry ->> 'archived' is distinct from 'true'
        and left(entry ->> 'createdAt', 10) <= (ends + 1)::text
        and btrim(coalesce(entry ->> 'text', '')) <> ''
    )
    or exists (
      select 1 from public.reminder_push_array(snapshot -> 'weeklyReviews') as reviews(entry)
      where entry ->> 'weekStart' between (starts - 6)::text and ends::text
        and coalesce(nullif(entry ->> 'coveredThrough', ''), starts::text) >= starts::text
        and (
          exists (
            select 1 from unnest(array[
              'nextLever', 'previousPlanOutcome', 'support', 'obstacle', 'stateContext', 'impression', 'ifThenPlan'
            ]) as fields(field)
            where btrim(coalesce(entry ->> field, '')) <> ''
          )
          or exists (select 1 from public.reminder_push_array((entry -> 'results')) as items(item) where btrim(item #>> '{}') <> '')
          or exists (select 1 from public.reminder_push_array((entry -> 'highlights')) as items(item) where btrim(item #>> '{}') <> '')
        )
    )
  ));
$$;

create function public.reminder_push_is_relevant(snapshot jsonb, kind text, period date, today date, principle_id text, dismissed jsonb)
returns boolean language sql stable set search_path = '' as $$
  select case kind
    when 'decision' then exists (
      select 1 from public.reminder_push_array(snapshot -> 'weeklyReviews') as reviews(entry)
      where entry ->> 'weekStart' = (period - 7)::text
        and (
          btrim(coalesce(entry ->> 'nextLever', '')) not in ('', 'Пока без решения')
          or btrim(coalesce(entry ->> 'ifThenPlan', '')) <> ''
        )
    )
    when 'principle' then exists (
      select 1 from public.reminder_push_array(snapshot -> 'selfReminders') as reminders(entry)
      where entry ->> 'id' = principle_id and entry ->> 'category' = 'principle'
        and entry ->> 'archived' is distinct from 'true' and btrim(coalesce(entry ->> 'text', '')) <> ''
    )
    when 'week' then dismissed ->> kind is distinct from period::text and not exists (
      select 1 from public.reminder_push_array(snapshot -> 'weeklyReviews') as reviews(entry) where entry ->> 'weekStart' = period::text
    ) and public.reminder_push_review_has_content(snapshot, kind, period, today)
    when 'month' then dismissed ->> kind is distinct from period::text and not exists (
      select 1 from public.reminder_push_array(snapshot -> 'monthlyReviews') as reviews(entry) where entry ->> 'monthStart' = period::text
    ) and public.reminder_push_review_has_content(snapshot, kind, period, today)
    else false
  end;
$$;

create function public.due_reminder_push(p_now timestamptz default now())
returns table (id uuid, kind text, day date, period date, configuration_version uuid)
language sql stable set search_path = '' as $$
  select device.id, due.kind, local_time.day, due.period, device.configuration_version
  from public.reminder_push_devices as device
  cross join lateral (
    select (p_now at time zone device.time_zone)::date as day, (p_now at time zone device.time_zone)::time as clock
  ) as local_time
  cross join lateral (
    values
      ('decision', date_trunc('week', local_time.day::timestamp)::date, extract(isodow from local_time.day) = device.decision_day),
      ('principle', local_time.day, device.principle_id is not null),
      ('week', date_trunc('week', local_time.day::timestamp)::date, extract(isodow from local_time.day) = 7),
      ('month', date_trunc('month', local_time.day::timestamp)::date, extract(day from local_time.day + 1) = 1)
  ) as due(kind, period, scheduled_day)
  join public.trajectory_snapshots as snapshot on snapshot.user_id = device.user_id
  where due.scheduled_day
    and device.schedules -> due.kind ->> 'enabled' = 'true'
    and local_time.clock - (device.schedules -> due.kind ->> 'time')::time >= interval '0 minutes'
    and local_time.clock - (device.schedules -> due.kind ->> 'time')::time < interval '5 minutes'
    and coalesce(device.last_attempt ->> due.kind, '') < local_time.day::text
    and public.reminder_push_is_relevant(snapshot.payload, due.kind, due.period, local_time.day, device.principle_id, device.dismissed)
  order by device.id, due.kind
  limit 120;
$$;

create function public.claim_reminder_push(p_id uuid, p_kind text, p_day date, p_period date, p_version uuid)
returns table (endpoint text, auth_key text, public_key text, sound boolean)
language sql volatile set search_path = '' as $$
  update public.reminder_push_devices as device
  set last_attempt = jsonb_set(device.last_attempt, array[p_kind], to_jsonb(p_day::text))
  from public.trajectory_snapshots as snapshot
  where device.id = p_id and device.configuration_version = p_version
    and snapshot.user_id = device.user_id
    and p_day = (now() at time zone device.time_zone)::date
    and p_kind in ('decision', 'principle', 'week', 'month')
    and device.schedules -> p_kind ->> 'enabled' = 'true'
    and coalesce(device.last_attempt ->> p_kind, '') < p_day::text
    and public.reminder_push_is_relevant(snapshot.payload, p_kind, p_period, p_day, device.principle_id, device.dismissed)
  returning device.endpoint, device.auth_key, device.public_key, device.sound;
$$;

revoke all on function public.reminder_push_valid_schedule(jsonb, text) from public, anon;
grant execute on function public.reminder_push_valid_schedule(jsonb, text) to authenticated, service_role;
revoke all on function public.reminder_push_change_version(), public.reminder_push_array(jsonb),
  public.reminder_push_review_has_content(jsonb, text, date, date),
  public.reminder_push_is_relevant(jsonb, text, date, date, text, jsonb),
  public.due_reminder_push(timestamptz), public.claim_reminder_push(uuid, text, date, date, uuid)
  from public, anon, authenticated;
grant execute on function public.reminder_push_array(jsonb),
  public.reminder_push_review_has_content(jsonb, text, date, date),
  public.reminder_push_is_relevant(jsonb, text, date, date, text, jsonb),
  public.due_reminder_push(timestamptz), public.claim_reminder_push(uuid, text, date, date, uuid)
  to service_role;
