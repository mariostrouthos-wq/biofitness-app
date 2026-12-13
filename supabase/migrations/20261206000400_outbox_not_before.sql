-- Μαζικές αποστολές: ένα μήνυμα στην ουρά φεύγει όχι νωρίτερα από not_before.
alter table public.message_outbox add column if not exists not_before timestamptz;
