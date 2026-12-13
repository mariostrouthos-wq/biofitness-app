-- The server (service role) reads the pay link and records online payments.
-- New Supabase projects don't grant table privileges automatically, so give the service role exactly what it uses.
grant usage on schema public to service_role;
grant select on public.members, public.memberships, public.packages, public.payments, public.member_balances,
  public.membership_dues, public.member_dues, public.gym_settings, public.installments to service_role;
grant select, insert, update on public.online_payments to service_role;
grant execute on function public.record_online_payment(uuid, text) to service_role;
grant execute on function public.queue_member_message(uuid, text, text, text) to service_role;
grant execute on function public.gym_today() to service_role;
