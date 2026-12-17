-- Multi-gym (B2B): a second gym sees nothing of BioFitness and vice versa. Runs after the other tests.
reset role;
-- (in production the migration marks the existing admin; here the owner was created after it)
update public.profiles set is_platform_admin = true where email = 'owner@bio.test';

-- Platform owner (the first admin) creates gym X and invites its admin
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert public.is_platform_admin(), 'first admin is platform admin';
end $$;
insert into public.gyms (code, name, color) values ('xfitness', 'Xfitness', '#1d4ed8');
insert into public.gym_invites (gym_id, email, role) select id, 'boss@x.test', 'admin' from public.gyms where code = 'xfitness';
reset role;

-- Invited admin signs up -> admin of gym X; a client signs up with the gym code -> client of gym X
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b1', 'boss@x.test');
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000b2', 'a@bio.test2', '{"gym":"XFitness"}');
do $$ begin
  assert (select role from public.profiles where email = 'boss@x.test') = 'admin', 'invited admin';
  assert (select g.code from public.profiles p join public.gyms g on g.id = p.gym_id where p.email = 'boss@x.test') = 'xfitness', 'invite gym';
  assert (select g.code from public.profiles p join public.gyms g on g.id = p.gym_id where p.email = 'a@bio.test2') = 'xfitness', 'gym from code';
  assert (select role from public.profiles where email = 'a@bio.test2') = 'client', 'client';
  assert (select g.code from public.profiles p join public.gyms g on g.id = p.gym_id where p.email = 'a@bio.test') = 'biofitness', 'old accounts are BioFitness';
  assert (select count(*) from public.gym_by_code('XFITNESS ')) = 1, 'public lookup by code';
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
-- Gym X admin: sees no BioFitness data, but sees the shared library
do $$ begin
  assert (select count(*) from public.members) = 0, 'X sees no BioFitness members';
  assert (select count(*) from public.payments) = 0, 'X sees no BioFitness payments';
  assert (select count(*) from public.class_sessions) = 0, 'X sees no BioFitness classes';
  assert (select count(*) from public.locations) = 0, 'X sees no BioFitness locations';
  assert (select count(*) from public.gyms) = 1, 'X sees only its own gym';
  assert (select count(*) from public.profiles) = 2, 'X sees only its own people (admin + client)';
end $$;
-- Same member email and location name as BioFitness is fine in another gym
insert into public.members (full_name, email) values ('Πελάτης Χ', 'a@bio.test');
insert into public.locations (name) values ('Pilates studio');
insert into public.class_sessions (title, starts_at, capacity) values ('Yoga X', now() + interval '2 days', 5);
insert into public.engine_settings (key, value) values ('prefs', '{"x":1}') on conflict (gym_id, key) do update set value = excluded.value;
do $$ begin
  assert (select count(*) from public.members) = 1, 'X has its own member';
  assert (select gym_id from public.members) = public.my_gym_id(), 'gym filled automatically';
  begin
    update public.gyms set name = 'hack' where code = 'biofitness';
    assert (select count(*) from public.gyms where name = 'hack') = 0, 'cannot touch other gym';
  end;
  begin
    update public.profiles set gym_id = (select public.default_gym_id()) where id = auth.uid();
    assert false, 'cannot move to another gym';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.members (full_name, gym_id) values ('Spy', public.default_gym_id());
    assert false, 'cannot insert into another gym';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.exercises set name = 'hack' where gym_id is null;
    assert (select count(*) from public.exercises where name = 'hack') = 0, 'shared library is read-only for gyms';
  end;
end $$;
insert into public.exercises (name) values ('X move');

-- The client of gym X links to gym X's member with that email (not BioFitness's 'a@bio.test')
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
update public.members set email = 'a@bio.test2';
do $$ begin
  assert (select count(*) from public.members) = 0, 'client sees no members before linking';
end $$;
reset role;
update public.members set email = 'a@bio.test2' where full_name = 'Πελάτης Χ';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ declare m uuid; begin
  m := public.link_my_member();
  assert m = (select id from public.members where full_name = 'Πελάτης Χ'), 'linked within own gym';
  assert (select count(*) from public.class_sessions) = 1, 'client sees only own gym classes';
end $$;
insert into public.bookings (class_id, member_id) select id, public.my_member_id() from public.class_sessions;
-- cancel and book again (member app)
update public.bookings set status = 'cancelled';
update public.bookings set status = 'booked';
do $$ begin
  assert (select status from public.bookings) = 'booked', 'rebook after cancel';
  assert (select taken from public.class_spots(array(select id from public.class_sessions))) = 1, 'spots';
end $$;

-- BioFitness admin still sees only BioFitness
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.members where full_name = 'Πελάτης Χ') = 0, 'BioFitness does not see X members';
  assert (select count(*) from public.exercises where name = 'X move') = 0, 'BioFitness does not see X exercises';
  assert (select count(*) from public.locations where name = 'Pilates studio') = 1, 'BioFitness sees its own location';
  assert (select count(*) from public.gyms) = 2, 'platform admin sees all gyms';
end $$;
reset role;

-- Service role (webhooks): rows for a member go to the member's gym
insert into public.messages (member_id, body) select id, 'hi' from public.members where full_name = 'Πελάτης Χ';
do $$ begin
  assert (select g.code from public.messages m join public.gyms g on g.id = m.gym_id where body = 'hi') = 'xfitness', 'webhook row gets member gym';
end $$;
-- An existing account accepts an invite (becomes trainer of gym X)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
insert into public.gym_invites (gym_id, email, role) values (public.my_gym_id(), 'b@bio.test', 'trainer');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
do $$ begin
  assert public.accept_gym_invite(), 'invite accepted';
  assert public.is_staff() and (select code from public.gyms) = 'xfitness', 'now trainer of X';
  assert not public.accept_gym_invite(), 'only once';
end $$;
-- Each gym has its own receipt details; staff see only their own row
do $$ begin
  assert (select count(*) from public.gym_settings) = 1, 'one settings row visible';
  assert (select name from public.gym_settings) = 'Xfitness', 'new gym got its own settings';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.gym_settings) = (select count(*) from public.gyms), 'a settings row per gym';
end $$;
select 'multi gym ok';

-- Staff can try the client app with their own test member (inactive, own gym); clients cannot
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $$
declare a uuid; b uuid;
begin
  a := public.my_test_member();
  b := public.my_test_member();
  assert a = b, 'one test member per staff account';
  assert public.my_member_id() = a, 'staff account linked to its test member';
  assert (select status from public.members where id = a) = 'inactive', 'test member is inactive';
  assert (select g.code from public.members m join public.gyms g on g.id = m.gym_id where m.id = a) = 'xfitness', 'test member in own gym';
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  begin perform public.my_test_member(); assert false, 'client must not create a test member';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'staff test member ok';
