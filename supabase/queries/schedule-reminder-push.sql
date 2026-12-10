-- Operator installation. Enable pg_cron, pg_net and Supabase Vault first.
-- In Vault, set reminder_push_function_url to the full Edge function HTTPS URL
-- and reminder_push_dispatch_key to the same secret used by the dispatcher.
do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'reminder_push_function_url' and decrypted_secret like 'https://%'
  ) or not exists (
    select 1 from vault.decrypted_secrets
    where name = 'reminder_push_dispatch_key' and length(decrypted_secret) >= 32
  ) then
    raise exception 'Configure the reminder push URL and dispatch key in Vault first';
  end if;
end;
$$;

select cron.schedule('dispatch-reminder-push', '* * * * *', $dispatch$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_push_function_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-reminder-dispatch-key', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_push_dispatch_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 90000
  );
$dispatch$);
