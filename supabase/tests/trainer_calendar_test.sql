-- Trainer calendar: PT appointments are private, free PT slots are visible, calendar tokens, session reminders.
-- Runs after the other tests (members A = c1, C = c3 (B became a trainer of another gym), admin = a1).
reset role;
reset request.jwt.claim.sub;
insert into public.class_sessions (title, kind, starts_at, capacity) values
  ('PT A', 'pt', now() + interval '3 hours', 1),
  ('PT free', 'pt', now() + interval '5 hours', 1),
  ('Group', 'class', now() + interval '30 hours', 10);
insert into public.bookings (class_id, member_id, status)
  select c.id, m.id, 'booked' from public.class_sessions c, public.members m where c.title = 'PT A' and m.email = 'a@bio.test';

set role authenticated;
-- A sees own PT, the free slot and the class
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.class_sessions where title in ('PT A', 'PT free', 'Group')) = 3, 'A sees own PT, free PT and class';
  assert public.my_calendar_token() is not null, 'A has a calendar token';
end $$;
-- C does not see A's appointment
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ declare old text; begin
  assert not exists (select 1 from public.class_sessions where title = 'PT A'), 'C must not see A PT';
  assert exists (select 1 from public.class_sessions where title = 'PT free'), 'C sees free PT slot';
  old := public.my_calendar_token();
  assert public.reset_my_calendar_token() <> old, 'token changes';
  assert public.my_calendar_token() <> old, 'new token stored';
end $$;
-- Staff sees all
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  assert (select count(*) from public.class_sessions where title in ('PT A', 'PT free', 'Group')) = 3, 'admin sees all';
  begin
    update public.class_sessions set video_url = 'http://x' where title = 'PT A';
    assert false, 'video link must be https';
  exception when check_violation then null;
  end;
end $$;
reset role;

-- Reminder rule 24 h: A's PT (in 3 h) gets one message, once
insert into public.message_rules (name, trigger, channel, offset_hours, template)
  values ('Υπενθύμιση', 'session_reminder', 'email', 24, 'Γεια {{first_name}}, {{class}} {{date}} {{time}} {{place}}');
do $$ declare n int; txt text; begin
  perform public.enqueue_due_messages();
  select count(*), max(o.body) into n, txt from public.message_outbox o join public.message_rules r on r.id = o.rule_id
    where r.trigger::text = 'session_reminder' and o.body like '%PT A%';
  assert n = 1, format('one reminder for PT A expected, got %s', n);
  assert not exists (select 1 from public.message_outbox where body like '%Group%'), 'class in 30 h is outside the 24 h window';
  perform public.enqueue_due_messages();
  assert (select count(*) from public.message_outbox where body like '%PT A%') = 1, 'no duplicate';
end $$;
select 'TRAINER_CALENDAR_TESTS_PASSED';
