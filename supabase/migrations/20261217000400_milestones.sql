-- Παράσημα με ειδοποίηση (Mario 2026-12-17): 1η προπόνηση, 10 επισκέψεις, 3 μήνες μέλος, 100 προπονήσεις.
-- Το μέλος ειδοποιείται τη στιγμή που κερδίζει το παράσημο (push στην εφαρμογή, αλλιώς email/Telegram/Viber),
-- μία φορά (dedupe_key). Μετράει ως τη στιγμή της εγγραφής, ώστε και μαζική εισαγωγή να δίνει το όριο μία φορά. Μόνο όταν το όριο περνιέται τώρα: όσοι το είχαν ήδη ξεπεράσει δεν παίρνουν παλιά μηνύματα.

create or replace function public.notify_milestones(p_member uuid, p_kind text, p_at timestamptz default now())
returns void
language plpgsql security definer set search_path = public as $$
declare
  m public.members;
  n int;
begin
  select * into m from public.members where id = p_member;
  if not found then return; end if;

  if p_kind = 'workout' then
    select count(*) into n from public.workout_sessions where member_id = p_member and created_at <= p_at;
    if n = 1 then
      perform public.notify_member(p_member, '🎯 Νέο παράσημο: Πρώτη προπόνηση',
        'Μπράβο ' || split_part(m.full_name, ' ', 1) || '! Ολοκλήρωσες την πρώτη σου προπόνηση. Δες τα παράσημά σου στην εφαρμογή.',
        'badge:w1:' || p_member);
    elsif n = 100 then
      perform public.notify_member(p_member, '🥇 Νέο παράσημο: 100 προπονήσεις',
        'Απίστευτο ' || split_part(m.full_name, ' ', 1) || '! Έφτασες τις 100 προπονήσεις. Συγχαρητήρια!',
        'badge:w100:' || p_member);
    end if;
  elsif p_kind = 'visit' then
    select count(*) into n from public.attendance where member_id = p_member and checked_in_at <= p_at;
    if n = 10 then
      perform public.notify_member(p_member, '🚪 Νέο παράσημο: 10 επισκέψεις',
        'Μπράβο ' || split_part(m.full_name, ' ', 1) || '! Ήρθες 10 φορές στο γυμναστήριο. Συνέχισε έτσι!',
        'badge:v10:' || p_member);
    end if;
  end if;

  -- 3 μήνες μέλος: μόλις κλείσει το τρίμηνο (μέσα στην τελευταία εβδομάδα), με την πρώτη δραστηριότητα μετά
  if m.joined_on <= (current_date - interval '3 months')::date
     and m.joined_on > (current_date - interval '3 months' - interval '7 days')::date then
    perform public.notify_member(p_member, '🗓️ Νέο παράσημο: 3 μήνες μέλος',
      'Ευχαριστούμε ' || split_part(m.full_name, ' ', 1) || '! Κλείνεις 3 μήνες μαζί μας.',
      'badge:m3:' || p_member);
  end if;
end $$;
revoke all on function public.notify_milestones(uuid, text, timestamptz) from public, anon, authenticated;

create or replace function public.milestones_after_workout()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_milestones(new.member_id, 'workout', new.created_at);
  return new;
end $$;
drop trigger if exists workout_sessions_milestones on public.workout_sessions;
create trigger workout_sessions_milestones after insert on public.workout_sessions
  for each row execute function public.milestones_after_workout();

create or replace function public.milestones_after_visit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_milestones(new.member_id, 'visit', new.checked_in_at);
  return new;
end $$;
drop trigger if exists attendance_milestones on public.attendance;
create trigger attendance_milestones after insert on public.attendance
  for each row execute function public.milestones_after_visit();
