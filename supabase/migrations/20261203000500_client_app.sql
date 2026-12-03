-- Εφαρμογή πελάτη: ολοκληρωμένες προπονήσεις, σύνδεση λογαριασμού με μέλος.

-- Μία εγγραφή για κάθε προπόνηση που ολοκληρώνει ο πελάτης (ή καταγράφει ο προπονητής).
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  program_day_id uuid references public.program_days (id) on delete set null,
  title text,
  performed_on date not null default current_date,
  note text check (length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index workout_sessions_member_idx on public.workout_sessions (member_id, performed_on desc, created_at desc);

alter table public.workout_logs
  add column session_id uuid references public.workout_sessions (id) on delete cascade,
  add column duration_seconds int check (duration_seconds >= 0);
create index workout_logs_session_idx on public.workout_logs (session_id);
create index workout_logs_member_exercise_idx on public.workout_logs (member_id, exercise_id, performed_on desc);

alter table public.workout_sessions enable row level security;
create policy workout_sessions_staff on public.workout_sessions for all
  using (public.is_staff()) with check (public.is_staff());
create policy workout_sessions_self on public.workout_sessions for all
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());
grant select, insert, update, delete on public.workout_sessions to authenticated;

-- Αν το μέλος πήρε email αφού έφτιαξε λογαριασμό, ο λογαριασμός συνδέεται στην επόμενη είσοδο.
-- Ο χρήστης έχει αποδείξει ότι του ανήκει το email (κωδικός ή σύνδεσμος στο email του).
create or replace function public.link_my_member()
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  linked uuid;
begin
  select id into linked from public.members where profile_id = auth.uid();
  if linked is not null then
    return linked;
  end if;
  update public.members m set profile_id = auth.uid()
    from auth.users u
    where u.id = auth.uid()
      and m.profile_id is null
      and m.email is not null
      and lower(m.email) = lower(u.email)
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'client')
    returning m.id into linked;
  return linked;
end $$;
revoke execute on function public.link_my_member() from public, anon;
grant execute on function public.link_my_member() to authenticated;
