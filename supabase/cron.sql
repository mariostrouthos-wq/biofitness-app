-- Run once in the Supabase SQL editor, after the send-messages function is deployed
-- and migration 20261203000700_cron_secret.sql is applied. No secret to paste: the call
-- reads the secret the database created for itself (private.settings).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Every hour: queue today's messages (birthdays, expiries, balances, etc.)
select cron.schedule('enqueue-messages', '5 * * * *', $$ select public.enqueue_due_messages(); $$);

-- Every 5 minutes: send whatever is waiting in the queue
select cron.schedule('send-messages', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://myjknwmcjzjrjjihnzjj.supabase.co/functions/v1/send-messages',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select value from private.settings where key = 'cron_secret')
    )
  );
$$);
