-- Member profiles: staff only, health data needs consent. Runs after rls_test.sql.
set role authenticated;

-- A client cannot read or write profiles
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.member_profiles) = 0, 'client sees no profiles';
  begin
    insert into public.member_profiles (member_id, profile) values (public.my_member_id(), '{"goal":"hyp"}');
    assert false, 'client must not write a profile';
  exception when insufficient_privilege then null;
  end;
end $$;

-- The admin saves a profile; health data without consent is refused
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ declare m uuid := (select id from public.members where email = 'a@bio.test'); begin
  insert into public.member_profiles (member_id, profile) values (m, '{"goal":"hyp","days":3}');
  begin
    update public.member_profiles set health = '{"conditions":["asthma"]}' where member_id = m;
    assert false, 'health without consent must fail';
  exception when check_violation then null;
  end;
  update public.member_profiles set health = '{"conditions":["asthma"]}', health_consent_at = now() where member_id = m;
  insert into public.program_generations (member_id, engine_version, seed, profile, result) values (m, '1.0.0', 1, '{}', '{}');
  assert (select count(*) from public.program_generations where member_id = m) = 1, 'generation saved';
end $$;
reset role;
