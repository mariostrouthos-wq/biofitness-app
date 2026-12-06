-- Health declarations: the member signs their own, nobody edits, only member + staff read. Runs after rls_test.sql.
select set_config('test.member_b', (select id::text from public.members where email = 'b@bio.test'), false);
set role authenticated;

-- Client A signs; the database sets the time and account, not the app
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  insert into public.health_declarations (member_id, form_version, form, answers, signer_name, signature, signed_at, signed_by)
    values (public.my_member_id(), 'test-1', '{"questions":[]}', '{"q1":false}', 'Πελάτης Α', 'data:image/png;base64,AAAA',
            now() - interval '1 year', '00000000-0000-0000-0000-0000000000a1');
  assert (select count(*) from public.health_declarations) = 1, 'client sees own declaration';
  assert (select signed_by from public.health_declarations) = auth.uid(), 'signed_by is the signer';
  assert (select signed_at from public.health_declarations) > now() - interval '1 minute', 'signed_at cannot be backdated';

  -- Cannot change or delete it
  update public.health_declarations set has_risk = true;
  assert not (select has_risk from public.health_declarations), 'client cannot edit';
  delete from public.health_declarations;
  assert (select count(*) from public.health_declarations) = 1, 'client cannot delete';

  -- Cannot sign for someone else
  begin
    insert into public.health_declarations (member_id, form_version, form, signer_name, signature)
      values (current_setting('test.member_b')::uuid, 'test-1', '{}', 'Πελάτης Β', 'data:image/png;base64,AAAA');
    assert false, 'client must not sign for another member';
  exception when insufficient_privilege then null;
  end;

  -- A signature must be an image
  begin
    insert into public.health_declarations (member_id, form_version, form, signer_name, signature)
      values (public.my_member_id(), 'test-1', '{}', 'Πελάτης Α', 'not an image');
    assert false, 'signature must be a PNG';
  exception when check_violation then null;
  end;
end $$;

-- Client B cannot see A's declaration
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
do $$ begin
  assert (select count(*) from public.health_declarations) = 0, 'other client sees nothing';
end $$;

-- Staff read it but cannot edit; the admin can delete
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.health_declarations) = 1, 'staff see declarations';
  update public.health_declarations set signer_name = 'Άλλος';
  assert (select signer_name from public.health_declarations) = 'Πελάτης Α', 'staff cannot edit';
  delete from public.health_declarations;
  assert (select count(*) from public.health_declarations) = 0, 'admin can delete';
end $$;

-- Anonymous visitors have no access at all
reset role;
set role anon;
do $$ begin
  perform 1 from public.health_declarations;
  assert false, 'anon must not read';
exception when insufficient_privilege then null;
end $$;
reset role;
