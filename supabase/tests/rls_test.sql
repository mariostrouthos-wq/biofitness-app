-- Run after auth_stub.sql + migrations on a scratch database.
-- Supabase grants these by default; plain Postgres needs them for the test.
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- First user becomes admin, the rest clients
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@bio.test', '{"full_name":"Owner"}');
insert into public.members (full_name, email) values ('Πελάτης Α', 'a@bio.test'), ('Πελάτης Β', 'b@bio.test');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'a@bio.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'b@bio.test');

do $$ begin
  assert (select role from public.profiles where email = 'owner@bio.test') = 'admin', 'first user should be admin';
  assert (select role from public.profiles where email = 'a@bio.test') = 'client', 'later users should be clients';
  assert (select profile_id from public.members where email = 'a@bio.test') is not null, 'member should link to account by email';
end $$;

insert into public.class_sessions (title, starts_at, capacity) values ('HIIT', now() + interval '1 day', 1);

set role authenticated;

-- Client A sees only their own member row and cannot promote themselves
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.members) = 1, 'client must see only own member row';
  update public.profiles set role = 'admin' where id = auth.uid();
exception when insufficient_privilege or check_violation then null;
end $$;
do $$ begin
  assert (select role from public.profiles where id = auth.uid()) = 'client', 'client must not self-promote';
end $$;

-- Client A books the only seat; client B goes on the waiting list
insert into public.bookings (class_id, member_id)
  select id, public.my_member_id() from public.class_sessions;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
insert into public.bookings (class_id, member_id)
  select id, public.my_member_id() from public.class_sessions;
do $$ begin
  assert (select count(*) from public.bookings) = 1, 'client B sees only own booking';
  assert (select status from public.bookings) = 'waitlisted', 'full class puts B on the waiting list';
  begin
    insert into public.exercises (name) values ('hack');
    assert false, 'client must not create exercises';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A cancels, B is promoted automatically
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
update public.bookings set status = 'cancelled' where member_id = public.my_member_id();
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
do $$ begin
  assert (select status from public.bookings) = 'booked', 'B promoted from waiting list after A cancels';
end $$;

-- Admin sees everything and can add an exercise with a YouTube link
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.locations (name) values ('Pilates studio'), ('Massage room');
do $$ begin
  assert (select count(*) from public.members) = 2, 'admin sees all members';
  assert (select count(*) from public.bookings) = 2, 'admin sees all bookings';
  insert into public.exercises (name, youtube_url) values ('Squat', 'https://www.youtube.com/watch?v=abc');
  insert into public.expenses (name, amount, category_id) select 'Ενοίκιο Δεκ', 1500, id from public.expense_categories where name = 'Ενοίκιο';
  begin
    insert into public.exercises (name, youtube_url) values ('Bad', 'https://example.com/x');
    assert false, 'non-YouTube link must be refused';
  exception when check_violation then null;
  end;
end $$;

-- Clients and trainers cannot see expenses
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.expenses) = 0, 'client must not see expenses';
  assert (select count(*) from public.locations) = 2, 'client can read locations';
  begin
    insert into public.locations (name) values ('hack');
    assert false, 'client must not create locations';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'RLS_TESTS_PASSED';
