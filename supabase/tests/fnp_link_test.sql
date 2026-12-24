-- BioZeus ↔ Fit&NutriPlans: one-time code, consent for pain, trial seats, usage days. Runs last (the migration has run twice by then).
reset role;
insert into public.members (full_name, email) values ('Λίνα Δοκιμή', 'lina@fnp.test'), ('Μάκης Δοκιμή', 'makis@fnp.test');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'lina@fnp.test'), ('00000000-0000-0000-0000-0000000000f2', 'makis@fnp.test');
insert into public.programs (id, name, member_id, is_template) select '00000000-0000-4000-8000-0000000000f1', 'Δοκιμή', id, false from public.members where email = 'lina@fnp.test';
insert into public.program_days (id, program_id, week, day, title) values ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000f1', 1, 1, 'Α');
insert into public.program_exercises (id, program_day_id, exercise_id, position)
  select '00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000f2', id, 1 from public.exercises limit 1;
insert into public.memberships (member_id, package_id, starts_on, price) select m.id, p.id, current_date, 50 from public.members m, (select id from public.packages limit 1) p where m.email = 'lina@fnp.test';
create temp table tk (k text primary key, v text);
grant all on tk to authenticated, anon;

-- Owner: Lina is a candidate, goes into the trial; the limit holds; a client cannot touch it
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ declare lina uuid := (select id from public.members where email = 'lina@fnp.test'); begin
  assert exists (select 1 from public.fnp_trial_candidates() where member_id = lina), 'candidate';
  assert not exists (select 1 from public.fnp_trial_candidates() where full_name = 'Μάκης Δοκιμή'), 'no program: not a candidate';
  perform public.fnp_trial_set(lina, true);
  perform public.fnp_trial_set(lina, true);
  assert (select count(*) from public.fnp_trial_list()) = 1, 'in the trial once';
  assert (select starts_on is null and not linked from public.fnp_trial_list()), 'the 3 months wait for the link';
  update public.gyms set fnp_seats = 1 where is_default;
  begin
    perform public.fnp_trial_set((select id from public.members where email = 'makis@fnp.test'), true);
    assert false, 'over the seats';
  exception when raise_exception then null; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $$ begin
  assert (select count(*) from public.fnp_trial_list()) = 0, 'other gym sees nothing';
  begin
    update public.gyms set fnp_seats = 500 where code = 'xfitness';
    assert false, 'only the platform changes seats';
  exception when insufficient_privilege then null; end;
  begin
    perform public.fnp_trial_set('00000000-0000-4000-8000-0000000000ff', true);
    assert false, 'not a member of this gym';
  exception when raise_exception then null; end;
end $$;

-- Lina: consent without pain, one-time code
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
do $$ begin
  begin perform public.fnp_trial_set(public.my_member_id(), true); assert false, 'client'; exception when insufficient_privilege then null; end;
  assert (select count(*) from public.fnp_trial_list()) = 0, 'client sees no trial list';
  begin perform public.fnp_link_code('', false); assert false, 'consent needed'; exception when raise_exception then null; end;
  insert into tk values ('old', public.fnp_link_code('2026-12-24', false));
  insert into tk values ('code', public.fnp_link_code('2026-12-24', false));
  assert (select v ~ '^[A-HJ-NP-Z2-9]{8}$' from tk where k = 'code'), 'code format';
  assert not (public.fnp_link_status() ->> 'linked')::boolean, 'not linked until the code is used';
  assert (public.fnp_link_status() ->> 'trial')::boolean, 'invited';
end $$;
set role anon;
reset request.jwt.claim.sub;
do $$ declare c text := (select v from tk where k = 'code'); t text; begin
  assert public.fnp_link_claim((select v from tk where k = 'old')) is null, 'an older code stops';
  assert public.fnp_link_claim('AAAAAAAA') is null, 'wrong code';
  t := public.fnp_link_claim(lower(substr(c, 1, 4)) || '-' || substr(c, 5));
  assert length(t) = 64, 'typed with a dash and in lower case';
  assert public.fnp_link_claim(c) is null, 'one use';
  insert into tk values ('tok', t);
  assert public.fnp_gym(t) ->> 'gym' = 'BioFitness' and (public.fnp_gym(t) ->> 'pro_until')::date = (public.gym_today() + interval '3 months')::date, 'gym and trial';
  assert public.fnp_gym('x') is null, 'bad key';
  assert public.fnp_program(t) ->> 'member' = 'Λίνα', 'program';
  perform public.fnp_opened(t); perform public.fnp_opened(t); perform public.fnp_opened('x');
  insert into tk values ('ses1', public.fnp_log(t, '00000000-0000-4000-8000-0000000000f2', current_date, '[{"id":"00000000-0000-4000-8000-0000000000f3","pain":true,"sets":[{"kg":50,"reps":8}]}]'));
  begin perform public.fnp_log_raw(t, '00000000-0000-4000-8000-0000000000f2', current_date, '[]'); assert false, 'raw is closed'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.fnp_opens; assert false, 'table is closed'; exception when insufficient_privilege then null; when others then raise; end;
end $$;
reset role;
do $$ begin
  assert (select not pain and weight_kg = 50 from public.workout_logs where session_id = (select v::uuid from tk where k = 'ses1')), 'pain stays out without consent';
end $$;

-- She allows pain, then links a second phone; both keys work, unlinking one leaves the other
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select public.fnp_set_pain(true);
insert into tk values ('code2', public.fnp_link_code('2026-12-24', true));
set role anon;
reset request.jwt.claim.sub;
do $$ declare a text := (select v from tk where k = 'tok'); b text := public.fnp_link_claim((select v from tk where k = 'code2')); begin
  assert (public.fnp_gym(a) ->> 'pain')::boolean and public.fnp_program(b) is not null, 'both phones';
  insert into tk values ('ses2', public.fnp_log(b, '00000000-0000-4000-8000-0000000000f2', current_date, '[{"id":"00000000-0000-4000-8000-0000000000f3","pain":true,"sets":[]}]'));
  perform public.fnp_unlink(b);
  assert public.fnp_program(b) is null and public.fnp_program(a) is not null, 'one unlinked';
end $$;
reset role;
do $$ begin
  assert (select pain from public.workout_logs where session_id = (select v::uuid from tk where k = 'ses2')), 'pain with consent';
end $$;
-- An expired code
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
insert into tk values ('code3', public.fnp_link_code('2026-12-24', false));
reset role;
update public.fnp_codes set created_at = now() - interval '16 minutes' where used_at is null;
do $$ begin assert public.fnp_link_claim((select v from tk where k = 'code3')) is null, 'expired'; end $$;
-- The trial board, and a member already linked starts at once
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ declare r record; begin
  select * into r from public.fnp_trial_list();
  assert r.linked and r.weeks[1:4] = array[1, 0, 0, 0] and cardinality(r.weeks) between 13 and 14 and r.workouts = 2 and r.last_open = public.gym_today(), 'usage: ' || r::text;
  perform public.fnp_trial_set(r.member_id, false);
  assert (select count(*) from public.fnp_trial_list()) = 0, 'out of the trial';
  perform public.fnp_trial_set(r.member_id, true);
  assert (select starts_on = public.gym_today() from public.fnp_trial_list()), 'already linked: starts today';
end $$;

-- Everyone with a current membership at once: only the admin, only their own gym, within the seats
do $$ declare
  due int := (select count(*) from public.members m where m.gym_id = public.my_gym_id() and m.status = 'active' and exists (select 1 from public.memberships s where s.member_id = m.id and (s.ends_on is null or s.ends_on >= public.gym_today())));
begin
  assert due > 1, 'more than one member to add';
  begin
    perform public.fnp_trial_add_all(); -- one seat, from above
    assert false, 'over the seats';
  exception when raise_exception then null; end;
  update public.gyms set fnp_seats = 300 where is_default;
  assert public.fnp_trial_add_all() = due - 1, 'all but Lina, who is in';
  assert public.fnp_trial_add_all() = 0, 'second time: nobody new';
  assert (select count(*) from public.fnp_trial_list()) = due, 'all in the trial';
  assert (select ends_on = (public.gym_today() + interval '3 months')::date from public.fnp_trial_list() where linked), 'linked: 3 months from today';
  assert not exists (select 1 from public.fnp_trial_list() where not linked and starts_on is not null), 'the others start when they connect';
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $$ begin
  update public.gyms set fnp_months = 12 where code = 'xfitness';
  assert false, 'only the platform changes the months';
exception when insufficient_privilege then null; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
do $$ begin
  perform public.fnp_trial_add_all();
  assert false, 'client';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.fnp_trial_fill('00000000-0000-4000-8000-000000000001');
  assert false, 'not open to users';
exception when insufficient_privilege then null; end $$;
reset role;
select 'FNP_LINK_TESTS_PASSED';
