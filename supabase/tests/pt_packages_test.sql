-- PT packages: prepay before booking a trainer who sells packages, one session per booking, refunds on time.
-- Runs after trainer_availability_test.sql (admin a1 = trainer, member C = c3).
reset role;
reset request.jwt.claim.sub;
select set_config('test.day3', (current_date + 3)::text, false);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.trainer_availability (trainer_id, weekday, start_time, end_time, slot_min)
  values (auth.uid(), extract(isodow from current_setting('test.day3')::date)::int, '08:00', '11:00', 60);
insert into public.packages (name, kind, price, session_count, trainer_id, sell_online)
  values ('PT x2', 'personal', 70, 2, auth.uid(), true);

-- Without a package C cannot book
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare s timestamptz; begin
  select starts_at into s from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day3')::date, 1) order by starts_at limit 1;
  begin
    perform public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', s);
    assert false, 'booking without a package must fail';
  exception when raise_exception then null;
  end;
end $$;

-- C buys the package by card (the bank confirms; server side)
reset role;
insert into public.online_payments (member_id, package_id, amount, provider, order_ref, gym_id)
  select m.id, p.id, 70, 'viva', 'pt-test-1', m.gym_id from public.members m, public.packages p
  where m.full_name = 'Πελάτης Γ' and p.name = 'PT x2';
select public.record_online_payment((select id from public.online_payments where order_ref = 'pt-test-1'), 'pt-ref-1');
do $$ begin
  assert (select ms.starts_on = public.gym_today() and ms.sessions_left = 2 from public.memberships ms join public.packages p on p.id = ms.package_id where p.name = 'PT x2'), 'PT package starts today with 2 sessions';
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare s timestamptz; sid uuid; b record; begin
  assert (select sessions_left from public.my_pt_sessions() where trainer_id = '00000000-0000-0000-0000-0000000000a1') = 2, 'C sees 2 sessions';
  select starts_at into s from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day3')::date, 1) where not busy order by starts_at limit 1;
  sid := public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', s);
  assert (select sessions_left from public.my_pt_sessions()) = 1, 'one session used';
  select * into b from public.bookings where class_id = sid;
  assert b.membership_id is not null, 'booking remembers the package';
  begin
    update public.bookings set membership_id = null where id = b.id;
    assert false, 'member cannot change the package of a booking';
  exception when insufficient_privilege then null;
  end;
  -- Cancelled 3 days before: the session comes back
  update public.bookings set status = 'cancelled' where id = b.id;
  assert (select sessions_left from public.my_pt_sessions()) = 2, 'refund on time';
  assert not (select busy from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day3')::date, 1) where starts_at = s), 'cancelled hour is free again';
  assert public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', s) = sid, 'the same session is reused';
  assert (select sessions_left from public.my_pt_sessions()) = 1, 'rebooking uses a session';
  update public.bookings set status = 'cancelled' where id = b.id;
  assert (select sessions_left from public.my_pt_sessions()) = 2, 'refund again';
end $$;

-- Late cancellation (gym rule: 168 hours) is refused, the session stays booked and used
reset role;
update public.gyms set cancel_hours = 168;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare s timestamptz; sid uuid; begin
  select starts_at into s from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day3')::date, 1) where not busy order by starts_at limit 1;
  sid := public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', s);
  begin
    update public.bookings set status = 'cancelled' where class_id = sid;
    raise exception 'late cancel should fail';
  exception when sqlstate 'P0002' then null;
  end;
  assert (select sessions_left from public.my_pt_sessions()) = 1, 'late cancel: no refund';
end $$;
reset role;
update public.gyms set cancel_hours = 24;
select 'PT_PACKAGES_TESTS_PASSED';
