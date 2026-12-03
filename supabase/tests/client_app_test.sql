-- Client app: workout sessions and late account linking. Runs after rls_test.sql.

-- A member whose email is added after the account was created
insert into public.members (full_name) values ('Πελάτης Γ');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c3', 'c@bio.test');
update public.members set email = 'c@bio.test' where full_name = 'Πελάτης Γ';

-- Admin gives client A a program with one day and one exercise
insert into public.programs (name, is_template, member_id)
  select 'Πρόγραμμα Α', false, id from public.members where email = 'a@bio.test';
insert into public.program_days (program_id, week, day, title)
  select id, 1, 1, 'Ημέρα 1' from public.programs where name = 'Πρόγραμμα Α';
insert into public.program_exercises (program_day_id, exercise_id, sets, reps)
  select d.id, e.id, 3, '10' from public.program_days d, public.exercises e where d.title = 'Ημέρα 1' and e.name = 'Squat';

select set_config('test.member_a', (select id::text from public.members where email = 'a@bio.test'), false);
set role authenticated;

-- Client C links on first visit; doing it again is harmless
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare m uuid; begin
  assert public.my_member_id() is null, 'C not linked yet';
  m := public.link_my_member();
  assert m is not null and m = public.my_member_id(), 'C linked by email';
  assert public.link_my_member() = m, 'second call returns the same member';
end $$;

-- Client A logs a workout with two sets
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ declare s uuid; pe record; begin
  select x.id, x.exercise_id, d.id as day_id into pe
    from public.program_exercises x join public.program_days d on d.id = x.program_day_id limit 1;
  assert pe.id is not null, 'A sees own program exercise';
  insert into public.workout_sessions (member_id, program_day_id, title)
    values (public.my_member_id(), pe.day_id, 'Ημέρα 1') returning id into s;
  insert into public.workout_logs (member_id, session_id, program_exercise_id, exercise_id, set_number, reps, weight_kg)
    values (public.my_member_id(), s, pe.id, pe.exercise_id, 1, 10, 40), (public.my_member_id(), s, pe.id, pe.exercise_id, 2, 8, 45);
  assert (select count(*) from public.workout_logs where session_id = s) = 2, 'A sees own sets';
end $$;

-- Client B cannot see or forge A's workouts
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
do $$ begin
  assert (select count(*) from public.workout_sessions) = 0, 'B must not see A sessions';
  assert (select count(*) from public.workout_logs) = 0, 'B must not see A logs';
  begin
    insert into public.workout_sessions (member_id) values (current_setting('test.member_a')::uuid);
    assert false, 'B must not log for A';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Staff sees every session
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.workout_sessions) = 1, 'admin sees the session';
  assert public.link_my_member() is null, 'staff accounts are never linked to members';
end $$;
reset role;
select 'CLIENT_APP_TESTS_PASSED';
