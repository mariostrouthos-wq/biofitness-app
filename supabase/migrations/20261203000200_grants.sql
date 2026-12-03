-- Δικαιώματα για τους συνδεδεμένους χρήστες.
-- Τα νέα Supabase projects δεν τα δίνουν πια αυτόματα· ποιος βλέπει τι
-- αποφασίζεται από τους κανόνες Row Level Security κάθε πίνακα.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.enqueue_due_messages(timestamptz) from anon;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
