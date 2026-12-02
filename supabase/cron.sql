-- Τρέξτε το μία φορά στο SQL editor του Supabase, αφού ανεβάσετε τη function send-messages.
-- Αντικαταστήστε <PROJECT_REF> και <CRON_SECRET> (το ίδιο secret με τη function).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Κάθε ώρα: βάζει στην ουρά τα μηνύματα της ημέρας (γενέθλια, λήξεις, οφειλές κ.λπ.)
select cron.schedule('enqueue-messages', '5 * * * *', $$ select public.enqueue_due_messages(); $$);

-- Κάθε 5 λεπτά: στέλνει ό,τι περιμένει στην ουρά
select cron.schedule('send-messages', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-messages',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
  );
$$);
