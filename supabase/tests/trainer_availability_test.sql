-- Trainer availability, member self-booking without double bookings, platform privacy.
-- Runs after trainer_calendar_test.sql (admin a1 = platform admin of BioFitness, members A = c1, C = c3; b1 = admin of gym X).
reset role;
reset request.jwt.claim.sub;
select set_config('test.day', (current_date + 2)::text, false);
set role authenticated;

-- The trainer (admin a1) opens 08:00-10:00 in 60-minute slots, the day after tomorrow
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.trainer_availability (trainer_id, weekday, start_time, end_time, slot_min)
  values (auth.uid(), extract(isodow from current_setting('test.day')::date)::int, '08:00', '10:00', 60);

-- C sees two free slots and the trainer in the list, books 08:00
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare n int; s timestamptz; begin
  select count(*) filter (where not busy) into n from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day')::date, 1);
  assert n = 2, format('2 free slots expected, got %s', n);
  assert exists (select 1 from public.gym_trainers() where id = '00000000-0000-0000-0000-0000000000a1'), 'trainer listed for members';
  select starts_at into s from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day')::date, 1) order by starts_at limit 1;
  perform public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', s);
  assert exists (select 1 from public.bookings b join public.class_sessions c on c.id = b.class_id where c.starts_at = s and b.member_id = public.my_member_id()), 'C booked';
end $$;

-- A sees 08:00 as busy (no name), cannot take it, takes 09:00
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ declare first timestamptz; second timestamptz; begin
  select starts_at into first from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day')::date, 1) order by starts_at limit 1;
  select starts_at into second from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day')::date, 1) order by starts_at offset 1 limit 1;
  assert (select busy from public.trainer_slots('00000000-0000-0000-0000-0000000000a1', current_setting('test.day')::date, 1) where starts_at = first), '08:00 busy for A';
  assert not exists (select 1 from public.class_sessions where starts_at = first), 'A must not see C session';
  begin
    perform public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', first);
    assert false, 'double booking must fail';
  exception when raise_exception then null;
  end;
  perform public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', second);
  begin
    perform public.book_trainer_slot('00000000-0000-0000-0000-0000000000a1', first + interval '30 minutes');
    assert false, 'a time outside the slots must fail';
  exception when raise_exception then null;
  end;
  begin
    insert into public.trainer_availability (trainer_id, weekday, start_time, end_time) values (auth.uid(), 1, '08:00', '09:00');
    assert false, 'members cannot add availability';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Staff cannot put the trainer in two places at once either
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  begin
    insert into public.class_sessions (title, trainer_id, starts_at, duration_min)
      values ('Clash', auth.uid(), (current_setting('test.day')::date + time '08:30') at time zone 'Europe/Nicosia', 60);
    assert false, 'overlap must fail';
  exception when raise_exception then null;
  end;
  -- Platform owner: no accounts of other gyms, and cannot move into another gym
  assert not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'platform admin must not see gym X accounts';
  begin
    update public.profiles set gym_id = (select id from public.gyms where code = 'xfitness') where id = auth.uid();
    assert false, 'moving gym must fail';
  exception when insufficient_privilege then null;
  end;
  assert exists (select 1 from public.gyms where code = 'xfitness'), 'platform admin still sees the gyms list';
end $$;
reset role;
select 'TRAINER_AVAILABILITY_TESTS_PASSED';
