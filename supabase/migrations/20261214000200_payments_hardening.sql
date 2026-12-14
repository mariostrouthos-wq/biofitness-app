-- Έλεγχος ασφαλείας (2026-12-14):
-- 1. Αγορά πακέτου: κλείδωμα του μέλους, ώστε δύο ταυτόχρονες πληρωμές να μη δίνουν συνδρομές που συμπίπτουν.
-- 2. ΦΠΑ γυμναστηρίων στην Κύπρο: 5% (όχι 19%), ως προεπιλογή και για τα υπάρχοντα γυμναστήρια που είχαν 19.

alter table public.gym_settings alter column vat_rate set default 5;
update public.gym_settings set vat_rate = 5 where vat_rate = 19;

create or replace function public.record_online_payment(p_id uuid, p_ref text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o public.online_payments;
  pkg public.packages;
  pid uuid;
  mid uuid;
  starts date;
begin
  select * into o from public.online_payments where id = p_id for update;
  if not found then raise exception 'no order'; end if;
  if o.payment_id is not null then return o.payment_id; end if;
  -- Ένα μέλος τη φορά: δύο πληρωμές πακέτου μαζί (επιστροφή + webhook, ή δύο παραγγελίες) δεν βγάζουν
  -- επικαλυπτόμενες συνδρομές.
  perform 1 from public.members where id = o.member_id for update;

  -- Αγορά πακέτου: νέα συνδρομή, που αρχίζει σήμερα ή την επομένη της λήξης της τρέχουσας.
  mid := o.membership_id;
  if o.package_id is not null and mid is null then
    select * into pkg from public.packages where id = o.package_id;
    if not found then raise exception 'no package'; end if;
    select greatest(public.gym_today(), coalesce(max(ends_on) + 1, public.gym_today())) into starts
      from public.memberships where member_id = o.member_id and ends_on is not null;
    insert into public.memberships (member_id, package_id, starts_on, ends_on, sessions_left, credits_left, price, gym_id)
    values (o.member_id, pkg.id, starts,
            case when pkg.duration_days is not null then starts + pkg.duration_days - 1 end,
            pkg.session_count, pkg.credits, o.amount, o.gym_id)
    returning id into mid;
    update public.online_payments set membership_id = mid where id = p_id;
  end if;

  insert into public.payments (member_id, membership_id, amount, method, paid_on, note, created_by, provider, provider_ref)
  values (o.member_id, mid, o.amount, 'card', public.gym_today(),
          'Online · ' || case o.provider when 'viva' then 'Viva Wallet' else 'Revolut' end, null, o.provider, p_ref)
  on conflict (provider, provider_ref) where provider_ref is not null do nothing
  returning id into pid;
  if pid is null then
    select id into pid from public.payments where provider = o.provider and provider_ref = p_ref;
  end if;
  update public.online_payments set status = 'paid', payment_id = pid, paid_at = now() where id = p_id;
  return pid;
end $$;
revoke all on function public.record_online_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.record_online_payment(uuid, text) to service_role;
