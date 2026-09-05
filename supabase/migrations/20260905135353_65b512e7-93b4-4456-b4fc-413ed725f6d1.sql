create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

insert into public.integration_settings (key, value)
values ('renewal_cron', jsonb_build_object('key', encode(extensions.gen_random_bytes(24), 'hex')))
on conflict (key) do nothing;

select cron.unschedule('hyperhost-renewal-reminders')
where exists (select 1 from cron.job where jobname = 'hyperhost-renewal-reminders');

select cron.schedule(
  'hyperhost-renewal-reminders',
  '30 3 * * *',
  $$
  select net.http_post(
    url := 'https://project--a7210df5-1965-4f5e-a3fd-84063c9c9047.lovable.app/api/public/renewal-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-key', (select value->>'key' from public.integration_settings where key = 'renewal_cron')
    ),
    body := '{}'::jsonb
  );
  $$
);