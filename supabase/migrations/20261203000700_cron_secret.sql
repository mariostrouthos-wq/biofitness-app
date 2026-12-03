-- Secret for the scheduled call to the send-messages function, created inside the database,
-- so nobody has to make one up or paste it anywhere. Only the database itself (pg_cron) and the
-- service role (the function) can read or check it.
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.settings (
  key text primary key,
  value text not null
);
revoke all on private.settings from public;
alter table private.settings enable row level security; -- no policies: only the owner (postgres) and security definer code read it

insert into private.settings (key, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- The function asks the database whether the secret it received is the right one.
create or replace function public.cron_secret_ok(secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.settings where key = 'cron_secret' and value = secret and secret <> '');
$$;
revoke all on function public.cron_secret_ok(text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.cron_secret_ok(text) from anon, authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.cron_secret_ok(text) to service_role';
  end if;
end $$;
