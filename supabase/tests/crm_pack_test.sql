-- CRM pack: 24h cancellation, leads, family, kiosk, at-risk, new message rules. Runs after gym_business_test.
reset role;
-- A class in 3 hours and one in 3 days for gym X; client b2 books both
insert into public.class_sessions (title, starts_at, capacity, gym_id)
select t, now() + i, 5, id from public.gyms, (values ('Soon', interval '3 hours'), ('Later', interval '3 days')) v(t, i)
where code = 'xfitness';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
insert into public.bookings (class_id, member_id)
select id, public.my_member_id() from public.class_sessions where title in ('Soon', 'Later');
do $$ begin
  begin
    update public.bookings set status = 'cancelled'
    where member_id = public.my_member_id() and class_id = (select id from public.class_sessions where title = 'Soon');
    assert false, 'cannot cancel within 24 hours';
  exception when sqlstate 'P0002' then null;
  end;
  update public.bookings set status = 'cancelled'
  where member_id = public.my_member_id() and class_id = (select id from public.class_sessions where title = 'Later');
  assert (select status from public.bookings b join public.class_sessions c on c.id = b.class_id
          where c.title = 'Later' and b.member_id = public.my_member_id()) = 'cancelled', 'can cancel 3 days before';
  assert (select count(*) from public.my_family()) = 0, 'no family yet';
end $$;

-- Staff (gym X admin) can still cancel late, links a family member, uses the kiosk, sees at-risk
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
update public.bookings set status = 'cancelled' where class_id = (select id from public.class_sessions where title = 'Soon');
insert into public.members (full_name) values ('Παιδί Χ');
update public.members set family_id = (select id from public.members where full_name = 'Πελάτης Χ') where full_name = 'Παιδί Χ';
do $$
declare r jsonb;
begin
  assert (select count(*) from public.members_at_risk()) >= 0, 'at-risk runs';
  r := public.kiosk_check_in((select id from public.members where full_name = 'Πελάτης Χ'));
  assert (r ->> 'found')::boolean and not (r ->> 'ok')::boolean, 'no membership = not ok';
  r := public.kiosk_check_in((select id from public.members where gym_id = public.default_gym_id() limit 1));
  assert not (r ->> 'found')::boolean, 'other gym member is not found';
  begin
    perform public.platform_stats();
    assert false, 'gym admin is not platform';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Membership, then kiosk works once within 2 hours
insert into public.packages (name, kind, price, duration_days, session_count) values ('5 visits', 'sessions', 50, 30, 5);
insert into public.memberships (member_id, package_id, price, ends_on, sessions_left)
select m.id, p.id, 50, current_date + 30, 5 from public.members m, public.packages p where m.full_name = 'Πελάτης Χ' and p.name = '5 visits';
do $$
declare r jsonb;
begin
  r := public.kiosk_check_in((select id from public.members where full_name = 'Πελάτης Χ'));
  assert (r ->> 'ok')::boolean and not (r ->> 'already')::boolean and (r ->> 'sessions_left')::int = 4, 'checked in, one session used';
  r := public.kiosk_check_in((select id from public.members where full_name = 'Πελάτης Χ'));
  assert (r ->> 'already')::boolean and (r ->> 'sessions_left')::int = 4, 'second scan does nothing';
end $$;

-- Family: the head sees the child and books for them, the child cannot see pay links
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  assert (select count(*) from public.my_family()) = 2, 'head sees family';
  assert (select count(*) from public.my_family() where pay_token is not null) = 2, 'head sees pay links';
  assert public.family_booking((select id from public.class_sessions where title = 'Later'),
                               (select id from public.my_family() where not is_me)) = 'booked', 'booked for child';
  begin
    perform public.family_booking((select id from public.class_sessions where title = 'Later'), gen_random_uuid());
    assert false, 'not family';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Public lead form (anon), referral, duplicates, staff sees lead, trial follow-up queued
reset role;
select set_config('test.ref', (select referral_code from public.members where full_name = 'Πελάτης Χ'), false);
set role anon;
select public.submit_lead('xfitness', 'Νέος Φίλος', '99000000', 'friend@x.test', 'instagram', 'Θέλω δοκιμή',
  current_setting('test.ref'));
select public.submit_lead('xfitness', 'Νέος Φίλος', '99000000', null);  -- duplicate, ignored
do $$ begin
  begin
    perform public.submit_lead('xfitness', 'A', null, null);
    assert false, 'needs name and contact';
  exception when invalid_parameter_value then null;
  end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.leads) = 1, 'one lead';
  assert (select referred_by is not null and source = 'instagram' from public.leads), 'referral kept';
end $$;
update public.leads set stage = 'trial', trial_at = now() - interval '1 day 1 hour';
reset request.jwt.claim.sub;
select public.enqueue_due_messages();
do $$ begin
  assert (select count(*) from public.message_outbox where lead_id is not null and recipient = 'friend@x.test') = 1, 'trial follow-up queued';
  assert (select count(*) from public.message_outbox o join public.message_rules r on r.id = o.rule_id
          where r.trigger::text = 'class_reminder') = 0, 'no reminder for a class in 3 days';
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $$ begin
  assert (select count(*) from public.leads) = 0, 'members do not see leads';
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.leads) = 0, 'other gym staff do not see leads';
  assert (select count(*) from public.platform_stats()) = 2, 'platform sees every gym';
end $$;
reset role;
