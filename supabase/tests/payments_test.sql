-- Run after the other tests on the same scratch database (as superuser).
reset role;
reset request.jwt.claim.sub;
insert into public.members (full_name, email) values ('Πληρωτής Δ', 'd@bio.test');
insert into public.packages (name, kind, price, duration_days) values ('Ετήσια', 'monthly', 600, 365);

-- 600 € in 3 installments: 200 due 10 days ago, 200 today+20, 200 today+50
insert into public.memberships (member_id, package_id, starts_on, price)
  select m.id, p.id, current_date - 10, 600 from public.members m, public.packages p where m.email = 'd@bio.test' and p.name = 'Ετήσια';
insert into public.installments (membership_id, member_id, due_on, amount)
  select ms.id, ms.member_id, current_date + x.o, 200 from public.memberships ms join public.members m on m.id = ms.member_id, (values (-10), (20), (50)) x(o)
  where m.email = 'd@bio.test';

do $$
declare mid uuid := (select id from public.members where email = 'd@bio.test');
declare msid uuid := (select id from public.memberships where member_id = (select id from public.members where email = 'd@bio.test'));
declare oid uuid; pid uuid; pid2 uuid; n bigint;
begin
  assert (select balance from public.member_dues where member_id = mid) = 600, 'balance 600';
  assert (select due_now from public.member_dues where member_id = mid) = 200, 'only first installment due';
  -- pays 250 → nothing overdue, 350 left
  insert into public.payments (member_id, membership_id, amount) values (mid, msid, 250);
  assert (select due_now from public.member_dues where member_id = mid) = 0, 'nothing overdue after 250';
  assert (select balance from public.member_dues where member_id = mid) = 350;
  -- receipts are numbered
  select max(receipt_no) into n from public.payments;
  assert (select receipt_no from public.payments where member_id = mid) = n, 'new payment gets last receipt number';
  assert (select count(distinct receipt_no) = count(*) from public.payments), 'receipt numbers unique';

  -- online order recorded once
  insert into public.online_payments (member_id, membership_id, amount, provider, order_ref) values (mid, msid, 100, 'viva', '123') returning id into oid;
  pid := public.record_online_payment(oid, 'tx-1');
  pid2 := public.record_online_payment(oid, 'tx-1');
  assert pid = pid2, 'idempotent';
  assert (select count(*) from public.payments where member_id = mid) = 2, 'one online payment';
  assert (select method::text || provider || note from public.payments where id = pid) = 'cardvivaOnline · Viva Wallet';
  assert (select status from public.online_payments where id = oid) = 'paid';

  -- message to the member goes by email
  assert public.queue_member_message(mid, 'Απόδειξη', 'Λάβαμε 100 €', 'rcpt:' || pid) = 'email';
  perform public.queue_member_message(mid, 'Απόδειξη', 'Λάβαμε 100 €', 'rcpt:' || pid);
  assert (select count(*) from public.message_outbox where dedupe_key = 'rcpt:' || pid and recipient = 'd@bio.test') = 1;
end $$;

-- the reminder carries the pay link and only the overdue amount
update public.payments set amount = 10 where provider = 'viva';
delete from public.payments where amount = 250;
insert into public.message_rules (name, trigger, channel, template, send_time) values ('Πληρωμή', 'balance_due', 'email', '{{due}} {{pay_link}}', '00:00');
select public.enqueue_due_messages(now());
do $$ begin
  assert exists (select 1 from public.message_outbox o join public.members m on m.id = o.member_id
                 where m.email = 'd@bio.test' and o.body = '190.00 € https://biofitness-app.vercel.app/pay/' || m.pay_token), 'reminder with due + link';
end $$;

-- a member cannot call record_online_payment or write online orders; can read own
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  begin perform public.record_online_payment(gen_random_uuid(), 'x'); assert false, 'member must not record';
  exception when insufficient_privilege then null; end;
  begin insert into public.online_payments (member_id, amount, provider, order_ref) values (public.my_member_id(), 1, 'viva', 'z'); assert false, 'member must not insert';
  exception when insufficient_privilege then null; end;
  begin perform public.queue_member_message(public.my_member_id(), 's', 'b'); assert false, 'member must not queue';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.online_payments) = 0, 'member A sees no orders of D';
  assert (select count(*) from public.gym_settings) = 1, 'members read gym settings';
end $$;
reset role;
select 'payments ok';
do $$ begin
  assert has_table_privilege('service_role', 'public.member_dues', 'select'), 'service role reads dues';
  assert has_table_privilege('service_role', 'public.online_payments', 'insert'), 'service role writes orders';
  assert has_function_privilege('service_role', 'public.record_online_payment(uuid,text)', 'execute'), 'service role records';
end $$;
do $$ begin
  assert (select vat_rate from public.gym_settings where gym_id = public.default_gym_id()) = 5, 'default VAT 5% (gyms in Cyprus)';
end $$;

-- buying a package online: the membership is created when the bank confirms, after the current one ends
insert into public.packages (name, kind, price, duration_days, session_count, sell_online) values ('Μηνιαία online', 'monthly', 50, 30, 12, true);
do $$
declare mid uuid := (select id from public.members where email = 'd@bio.test');
declare pk uuid := (select id from public.packages where name = 'Μηνιαία online');
declare oid uuid; pid uuid; ms public.memberships;
begin
  update public.memberships set ends_on = current_date + 5 where member_id = mid;
  insert into public.online_payments (member_id, package_id, amount, provider, order_ref) values (mid, pk, 50, 'viva', 'pk-1') returning id into oid;
  pid := public.record_online_payment(oid, 'tx-pk');
  assert pid = public.record_online_payment(oid, 'tx-pk'), 'package order idempotent';
  select * into ms from public.memberships where package_id = pk;
  assert ms.member_id = mid and ms.price = 50 and ms.sessions_left = 12, 'membership from package';
  assert ms.starts_on = current_date + 6 and ms.ends_on = current_date + 35, 'starts after current one ends';
  assert (select membership_id from public.payments where id = pid) = ms.id, 'payment on the new membership';
  assert (select count(*) from public.memberships where package_id = pk) = 1, 'one membership';
  assert (select receipt_no from public.payments where id = pid) is not null, 'invoice number';
end $$;
select 'package online ok';
