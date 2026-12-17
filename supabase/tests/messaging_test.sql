-- Run after rls_test.sql on the same scratch database (as superuser).
reset request.jwt.claim.sub;
-- rls_test promotes a waitlisted member, which now queues a "spot freed" notice: start clean.
delete from public.message_outbox;
insert into public.packages (name, kind, price, duration_days) values ('Μηνιαία', 'monthly', 50, 30);
update public.members set birth_date = '1990-12-05', phone = '+35799000001' where email = 'a@bio.test';
insert into public.memberships (member_id, package_id, starts_on, ends_on, price)
  select m.id, p.id, '2026-11-08', '2026-12-07', 50 from public.members m, public.packages p where m.email = 'b@bio.test';

insert into public.message_rules (name, trigger, channel, offset_days, template, send_time) values
  ('Γενέθλια', 'birthday', 'sms', 3, 'Χρόνια πολλά {{first_name}}!', '09:00'),
  ('Λήξη', 'membership_expiring', 'email', 5, 'Γεια σου {{first_name}}, το {{package}} λήγει {{end_date}}.', '09:00'),
  ('Οφειλή', 'balance_due', 'email', 0, 'Υπόλοιπο {{balance}}', '09:00');

-- 2026-12-02 10:00 Nicosia: birthday in 3 days (A), expiry in 5 days (B), B owes 50
select public.enqueue_due_messages('2026-12-02 08:00:00+00') as first_run;
select public.enqueue_due_messages('2026-12-02 09:00:00+00') as second_run_same_day;
-- before send_time nothing is due
select public.enqueue_due_messages('2026-12-03 05:00:00+00') as before_send_time;
select channel, recipient, status, body from public.message_outbox order by body;

do $$ begin
  assert (select count(*) from public.message_outbox) = 3, 'expected 3 messages';
  assert exists (select 1 from public.message_outbox where body = 'Χρόνια πολλά Πελάτης!' and recipient = '+35799000001');
  assert exists (select 1 from public.message_outbox where body like '%Μηνιαία λήγει 07/12/2026.' and recipient = 'b@bio.test');
  assert exists (select 1 from public.message_outbox where body = 'Υπόλοιπο 50.00 €');
end $$;

-- assign_program copies days and exercises
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.programs (name) values ('Full body');
insert into public.program_days (program_id, week, day) select id, 1, 1 from public.programs where name = 'Full body';
insert into public.program_exercises (program_day_id, exercise_id, sets, reps)
  select d.id, e.id, 3, '10' from public.program_days d, public.exercises e where e.name = 'Squat';
select public.assign_program((select id from public.programs where name = 'Full body' and is_template),
                             (select id from public.members where email = 'a@bio.test')) is not null as assigned;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.program_exercises) = 1, 'client sees only own copied program exercise';
  assert (select count(*) from public.programs) = 1 and (select not is_template from public.programs), 'client sees own program only';
  begin
    perform public.enqueue_due_messages();
    assert false, 'client must not run the queue';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'MESSAGING_TESTS_PASSED';
