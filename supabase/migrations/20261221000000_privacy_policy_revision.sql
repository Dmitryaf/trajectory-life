-- Deploy with the matching client. Existing acceptance records keep their original versions.
create or replace function private.valid_registration_terms(acceptance jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(acceptance = jsonb_build_object(
    'accepted', true,
    'terms_version', '2026-12-21-v1',
    'privacy_policy_version', '2026-12-21-v1'
  ), false);
$$;
