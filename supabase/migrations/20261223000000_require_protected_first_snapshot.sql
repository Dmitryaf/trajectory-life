-- Provisioning sets this server-owned flag only when a client can open a protected diary.
-- Never use user_metadata or a cached JWT to decide whether plaintext is allowed.
create function public.require_protected_first_snapshot()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() is distinct from new.user_id then
    raise exception 'Diary owner changed' using errcode = '23514';
  end if;
  if exists (
    select 1 from auth.users u
    where u.id = new.user_id
      and u.raw_app_meta_data @> '{"diary_protection_required":true}'::jsonb
  ) then
    if tg_table_name = 'reminder_push_devices' then
      raise exception 'This diary uses in-app reminders only' using errcode = '23514';
    elsif new.payload ->> 'format' is distinct from 'trajectory-encrypted-v1' then
      raise exception 'Protected snapshot required' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

revoke all on function public.require_protected_first_snapshot() from public, anon, authenticated;

-- Existing check_diary_protection validates encrypted payloads and revision numbers.
create trigger require_protected_first_snapshot
before insert or update on public.trajectory_snapshots
for each row when (new.payload ->> 'format' is distinct from 'trajectory-encrypted-v1')
execute function public.require_protected_first_snapshot();

create trigger require_local_reminders_for_protected_accounts
before insert or update on public.reminder_push_devices
for each row execute function public.require_protected_first_snapshot();
