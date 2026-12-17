-- Παράσημα: ειδοποίηση μία φορά, μόνο όταν περνιέται το όριο. Runs after push_test.
reset role;
reset request.jwt.claim.sub;
insert into public.members (full_name, email, gym_id, joined_on)
  select 'Badge Μέλος', 'badge@bio.test', id, current_date - 92 from public.gyms where is_default;
insert into public.workout_sessions (member_id, performed_on) select id, current_date from public.members where email = 'badge@bio.test';
insert into public.workout_sessions (member_id, performed_on) select id, current_date - 1 from public.members where email = 'badge@bio.test';
insert into public.attendance (member_id, checked_in_at)
  select m.id, now() - make_interval(days => g) from public.members m, generate_series(1, 11) g where m.email = 'badge@bio.test';
do $$ begin
  assert (select count(*) from public.message_outbox o join public.members m on m.id = o.member_id
          where m.email = 'badge@bio.test' and o.dedupe_key = 'badge:w1:' || m.id) = 1, 'first workout once';
  assert (select count(*) from public.message_outbox o join public.members m on m.id = o.member_id
          where m.email = 'badge@bio.test' and o.dedupe_key = 'badge:v10:' || m.id) = 1, '10 visits once';
  assert (select count(*) from public.message_outbox o join public.members m on m.id = o.member_id
          where m.email = 'badge@bio.test' and o.dedupe_key = 'badge:m3:' || m.id) = 1, '3 months once';
  assert (select channel from public.message_outbox o join public.members m on m.id = o.member_id
          where m.email = 'badge@bio.test' and o.dedupe_key like 'badge:w1:%') = 'email', 'no app: email';
end $$;
-- An old member (joined long ago, already 50 visits) gets nothing on the next visit
insert into public.members (full_name, email, gym_id, joined_on)
  select 'Παλιό Μέλος', 'old@bio.test', id, current_date - 900 from public.gyms where is_default;
insert into public.attendance (member_id, checked_in_at)
  select m.id, now() - make_interval(days => g) from public.members m, generate_series(1, 50) g where m.email = 'old@bio.test';
do $$ begin
  assert (select count(*) from public.message_outbox o join public.members m on m.id = o.member_id
          where m.email = 'old@bio.test' and o.dedupe_key like 'badge:%') = 1, 'only the 10th visit counted once';
end $$;
select 'MILESTONES_TESTS_PASSED';
