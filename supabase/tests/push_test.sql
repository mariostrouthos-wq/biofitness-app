-- Push: device registration, channel, waiting-list promotion notice. Runs after auto_billing_test.
reset role;
reset request.jwt.claim.sub;
update public.members set preferred_channel = null where full_name = 'Πελάτης Χ';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select public.register_push_token('apns-token-0000000000000001', 'ios');
select public.register_push_token('apns-token-0000000000000001', 'ios'); -- twice = once
do $$ begin
  assert (select count(*) from public.push_tokens) = 1, 'own token visible once';
  assert (select preferred_channel from public.members where id = public.my_member_id()) = 'push', 'app becomes the channel';
  begin
    perform public.notify_member(public.my_member_id(), 'x', 'y', 'k');
    assert false, 'members cannot call notify_member';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ begin
  assert (select public.recipient_for(m, 'push') = m.profile_id::text from public.members m where full_name = 'Πελάτης Χ'), 'push recipient = account';
end $$;
-- A full class: the waiting member gets a push the moment a place frees up
insert into public.class_sessions (title, starts_at, capacity, gym_id) select 'Full', now() + interval '3 days', 1, id from public.gyms where code = 'xfitness';
insert into public.members (full_name, gym_id) select 'First X', id from public.gyms where code = 'xfitness';
insert into public.bookings (class_id, member_id, status) select c.id, m.id, 'booked' from public.class_sessions c, public.members m where c.title = 'Full' and m.full_name = 'First X';
insert into public.bookings (class_id, member_id, status) select c.id, m.id, 'waitlisted' from public.class_sessions c, public.members m where c.title = 'Full' and m.full_name = 'Πελάτης Χ';
update public.bookings set status = 'cancelled' where member_id = (select id from public.members where full_name = 'First X');
do $$ begin
  assert (select b.status from public.bookings b join public.members m on m.id = b.member_id where m.full_name = 'Πελάτης Χ' and b.class_id = (select id from public.class_sessions where title = 'Full')) = 'booked', 'promoted';
  assert (select count(*) from public.message_outbox where channel = 'push' and vars ->> 'important' = 'true' and dedupe_key like 'promoted:%') = 1, 'push queued';
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select public.unregister_push_token('apns-token-0000000000000001');
do $$ begin
  assert (select count(*) from public.push_tokens) = 0, 'token removed';
  assert (select preferred_channel from public.members where id = public.my_member_id()) is null, 'channel back to default';
end $$;
reset role;
