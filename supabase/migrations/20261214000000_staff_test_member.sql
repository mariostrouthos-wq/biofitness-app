-- Δοκιμή ως πελάτης: κάθε μέλος του προσωπικού (ιδιοκτήτης, προπονητής) μπορεί να μπει στην εφαρμογή
-- πελατών με ένα δικό του δοκιμαστικό μέλος. Το μέλος είναι «ανενεργό», ώστε να μη μετράει στα ενεργά μέλη
-- και να μην παίρνει αυτόματα μηνύματα, και δεν έχει email.

create or replace function public.my_test_member()
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  mid uuid;
  who text;
begin
  if not public.is_staff() then
    raise exception 'Μόνο για το προσωπικό' using errcode = '42501';
  end if;
  select id into mid from public.members where profile_id = auth.uid();
  if mid is not null then
    return mid;
  end if;
  select coalesce(nullif(full_name, ''), email, 'προσωπικό') into who from public.profiles where id = auth.uid();
  insert into public.members (profile_id, full_name, status, notes, gym_id)
  values (auth.uid(), '🧪 Δοκιμή – ' || who, 'inactive',
          'Δοκιμαστικό μέλος για να βλέπει το προσωπικό την εφαρμογή πελατών. Μπορεί να διαγραφεί.', public.my_gym_id())
  returning id into mid;
  return mid;
end $$;
revoke all on function public.my_test_member() from public, anon;
grant execute on function public.my_test_member() to authenticated;
