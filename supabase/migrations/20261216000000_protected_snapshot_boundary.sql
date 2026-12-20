-- Only a committed transition affects subscriptions. No existing diary is converted here.
-- Both writers serialize by owner, including the first insert where no snapshot row exists.
create function public.check_diary_protection()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    raise exception 'Diary owner changed' using errcode = '23514';
  end if;

  if tg_table_name = 'reminder_push_devices' then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 617));
    if exists (
      select 1 from public.trajectory_snapshots s
      where s.user_id = new.user_id and s.payload ->> 'format' = 'trajectory-encrypted-v1'
    ) then
      raise exception 'This diary uses in-app reminders only' using errcode = '23514';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and old.payload ->> 'format' = 'trajectory-encrypted-v1'
     and new.payload ->> 'format' is distinct from 'trajectory-encrypted-v1' then
    raise exception 'Protected snapshot required' using errcode = '23514';
  end if;
  if new.payload ->> 'format' = 'trajectory-encrypted-v1' then
    if (tg_op = 'UPDATE' and new.revision <> old.revision + 1) or (tg_op = 'INSERT' and new.revision <> 1) then
      raise exception 'Unexpected protected revision' using errcode = '23514';
    end if;
    if (new.payload - array['format','keys','content']) <> '{}'::jsonb
       or (new.payload -> 'keys') - array['salt','password','recovery'] is distinct from '{}'::jsonb
       or (new.payload #> '{keys,password}') - array['iv','data'] is distinct from '{}'::jsonb
       or (new.payload #> '{keys,recovery}') - array['iv','data'] is distinct from '{}'::jsonb
       or (new.payload -> 'content') - array['iv','data'] is distinct from '{}'::jsonb
       or length(new.payload #>> '{keys,salt}') is distinct from 24
       or length(new.payload #>> '{keys,password,iv}') is distinct from 16
       or length(new.payload #>> '{keys,recovery,iv}') is distinct from 16
       or length(new.payload #>> '{content,iv}') is distinct from 16
       or length(new.payload #>> '{keys,password,data}') is distinct from 64
       or length(new.payload #>> '{keys,recovery,data}') is distinct from 64
       or jsonb_typeof(new.payload #> '{keys,password,data}') is distinct from 'string'
       or jsonb_typeof(new.payload #> '{keys,recovery,data}') is distinct from 'string'
       or jsonb_typeof(new.payload #> '{content,data}') is distinct from 'string' then
      raise exception 'Invalid protected snapshot' using errcode = '23514';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 617));
  end if;
  return new;
end $$;

create function public.stop_protected_diary_push()
returns trigger language plpgsql set search_path = '' as $$
begin
  delete from public.reminder_push_devices where user_id = new.user_id;
  return null;
end $$;

revoke all on function public.check_diary_protection(), public.stop_protected_diary_push()
  from public, anon, authenticated;

create trigger check_diary_protection
before insert or update on public.trajectory_snapshots
for each row execute function public.check_diary_protection();

create trigger check_reminder_diary_protection
before insert or update of user_id, endpoint, auth_key, public_key, time_zone, schedules, decision_day, principle_id, sound, dismissed
on public.reminder_push_devices
for each row execute function public.check_diary_protection();

create trigger stop_protected_diary_push
after insert or update of payload on public.trajectory_snapshots
for each row when (new.payload ->> 'format' = 'trajectory-encrypted-v1')
execute function public.stop_protected_diary_push();

-- Legacy clients must not downgrade via delete/recreate. Account deletion still cascades.
create policy "Keep protected snapshots during client deletes"
on public.trajectory_snapshots as restrictive for delete to authenticated
using (payload ->> 'format' is distinct from 'trajectory-encrypted-v1');

-- Single-use handoff between a verified device and the conversion transaction.
-- No service key, diary contents, password, recovery code or refresh token is stored here.
create table public.diary_protection_intents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ticket uuid not null default gen_random_uuid(),
  session_id uuid not null,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.diary_protection_intents enable row level security;
revoke all on public.diary_protection_intents from public, anon, authenticated;

-- Only these narrowly scoped operations need to read auth.sessions. Never expose
-- a list of sessions. A new ticket invalidates the previous attempt for this user.
create function public.diary_protection_ticket(p_owner uuid, p_action text, p_ticket uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  current_session uuid := (auth.jwt() ->> 'session_id')::uuid;
  result uuid;
begin
  if p_owner is null or auth.uid() is distinct from p_owner or current_session is null
     or not exists(select 1 from auth.sessions where user_id = p_owner and id = current_session) then
    raise exception 'Diary owner changed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 617));
  if p_action = 'cancel' and p_ticket is not null then
    delete from public.diary_protection_intents where user_id = p_owner and ticket = p_ticket;
    return p_ticket;
  end if;
  if exists(select 1 from auth.sessions where user_id = p_owner and id <> current_session) then
    raise exception 'Other diary sessions are active' using errcode = 'P0001';
  end if;
  if p_action = 'begin' and p_ticket is null then
    insert into public.diary_protection_intents(user_id, session_id) values (p_owner, current_session)
      on conflict (user_id) do update set
        session_id = excluded.session_id, ticket = excluded.ticket, expires_at = excluded.expires_at
      returning ticket into result;
  elsif p_action = 'consume' and p_ticket is not null then
    delete from public.diary_protection_intents
    where user_id = p_owner and ticket = p_ticket and session_id = current_session and expires_at > clock_timestamp()
    returning ticket into result;
  end if;
  if result is null then
    raise exception 'Diary transition expired' using errcode = 'P0001';
  end if;
  return result;
end $$;
revoke all on function public.diary_protection_ticket(uuid, text, uuid) from public, anon;
grant execute on function public.diary_protection_ticket(uuid, text, uuid) to authenticated;

-- A dedicated transition prevents an old server accepting a conversion without
-- the matching push and downgrade protections. The caller must reread the row.
create function public.protect_diary_snapshot(p_owner uuid, p_revision bigint, p_snapshot jsonb, p_ticket uuid)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  accepted bigint;
begin
  if p_owner is null or p_owner is distinct from auth.uid() then
    raise exception 'Diary owner changed' using errcode = '42501';
  end if;
  if p_snapshot ->> 'format' is distinct from 'trajectory-encrypted-v1' then
    raise exception 'Protected snapshot required' using errcode = '23514';
  end if;
  perform public.diary_protection_ticket(p_owner, 'consume', p_ticket);
  if p_revision = 0 then
    insert into public.trajectory_snapshots(user_id, payload, revision)
    values (p_owner, p_snapshot, 1)
    on conflict (user_id) do nothing returning revision into accepted;
  else
    update public.trajectory_snapshots
    set payload = p_snapshot, revision = revision + 1, updated_at = now()
    where user_id = p_owner and revision = p_revision and not (payload ? 'format')
    returning revision into accepted;
  end if;
  if accepted is null then
    raise exception 'Cloud revision changed' using errcode = '40001';
  end if;
  return accepted;
end $$;
revoke all on function public.protect_diary_snapshot(uuid, bigint, jsonb, uuid) from public, anon;
grant execute on function public.protect_diary_snapshot(uuid, bigint, jsonb, uuid) to authenticated;

-- Rotation is separate from the first conversion. Never replace a different key generation.
create function public.rotate_diary_snapshot(p_owner uuid, p_revision bigint, p_snapshot jsonb, p_ticket uuid, p_previous_salt text)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  accepted bigint;
begin
  if p_owner is null or auth.uid() is distinct from p_owner then
    raise exception 'Diary owner changed' using errcode = '42501';
  end if;
  if p_snapshot ->> 'format' is distinct from 'trajectory-encrypted-v1'
    or p_snapshot #>> '{keys,salt}' is not distinct from p_previous_salt then
    raise exception 'New protected keys required' using errcode = '23514';
  end if;
  perform public.diary_protection_ticket(p_owner, 'consume', p_ticket);
  update public.trajectory_snapshots
    set payload = p_snapshot, revision = revision + 1, updated_at = now()
    where user_id = p_owner and revision = p_revision
      and payload ->> 'format' = 'trajectory-encrypted-v1'
      and payload #>> '{keys,salt}' = p_previous_salt
    returning revision into accepted;
  if accepted is null then
    raise exception 'Cloud revision changed' using errcode = '40001';
  end if;
  return accepted;
end $$;
revoke all on function public.rotate_diary_snapshot(uuid, bigint, jsonb, uuid, text) from public, anon;
grant execute on function public.rotate_diary_snapshot(uuid, bigint, jsonb, uuid, text) to authenticated;
