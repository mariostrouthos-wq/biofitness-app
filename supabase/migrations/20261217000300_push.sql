-- Push ειδοποιήσεις μέσα από την εφαρμογή BioZeus (iOS: APNs, Android: FCM).
-- Η εφαρμογή γράφει το token της συσκευής (register_push_token). Το κανάλι 'push' στέλνει στον λογαριασμό
-- (recipient = profile_id) σε όλες τις συσκευές του. Όριο: 3 την εβδομάδα ανά άτομο (εκτός από τις σημαντικές,
-- π.χ. «ελευθερώθηκε θέση»), το ελέγχει η send-messages.

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  token text not null unique check (length(token) between 16 and 4096),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_tokens_profile_idx on public.push_tokens (profile_id);
alter table public.push_tokens enable row level security;
drop policy if exists push_tokens_own on public.push_tokens;
create policy push_tokens_own on public.push_tokens for select using (profile_id = auth.uid());
grant select on public.push_tokens to authenticated;
grant select, delete on public.push_tokens to service_role;

-- Η συσκευή γράφεται στον συνδεδεμένο χρήστη. Αν το μέλος δεν έχει διαλέξει κανάλι, οι ειδοποιήσεις
-- πάνε από εδώ και πέρα στην εφαρμογή.
create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_platform not in ('ios', 'android') then raise exception 'platform' using errcode = '22023'; end if;
  insert into public.push_tokens (profile_id, platform, token) values (auth.uid(), p_platform, p_token)
  on conflict (token) do update set profile_id = excluded.profile_id, platform = excluded.platform, last_seen_at = now();
  update public.members set preferred_channel = 'push' where profile_id = auth.uid() and preferred_channel is null;
end $$;
revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

create or replace function public.unregister_push_token(p_token text)
returns void
language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and profile_id = auth.uid();
  update public.members set preferred_channel = null
  where profile_id = auth.uid() and preferred_channel = 'push'
    and not exists (select 1 from public.push_tokens where profile_id = auth.uid());
$$;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;

-- Το μέλος μπορεί να διαλέξει και την εφαρμογή (push)
create or replace function public.set_my_preferred_channel(ch public.message_channel)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if ch is not null and ch not in ('email', 'whatsapp', 'telegram', 'viber', 'push') then
    raise exception 'Μη έγκυρο κανάλι' using errcode = '22023';
  end if;
  update public.members set preferred_channel = ch where profile_id = auth.uid();
end $$;

-- Push μόνο σε όποιον έχει εφαρμογή με ενεργές ειδοποιήσεις
create or replace function public.recipient_for(m public.members, ch public.message_channel)
returns text
language sql stable security definer set search_path = public as $$
  select case ch
    when 'email' then m.email
    when 'sms' then m.phone
    when 'whatsapp' then m.phone
    when 'viber' then m.viber_user_id
    when 'telegram' then m.telegram_chat_id
    when 'push' then (select m.profile_id::text where exists (select 1 from public.push_tokens t where t.profile_id = m.profile_id))
  end
$$;

-- Ειδοποίηση συστήματος σε μέλος (χωρίς έλεγχο ρόλου: μόνο για triggers/συναρτήσεις της βάσης).
-- Πρώτα στην εφαρμογή αν έχει push, αλλιώς στο κανάλι που προτιμά, αλλιώς email.
create or replace function public.notify_member(p_member uuid, p_subject text, p_body text, p_key text, p_important boolean default false)
returns void
language plpgsql security definer set search_path = public as $$
declare
  m public.members;
  ch public.message_channel;
begin
  select * into m from public.members where id = p_member;
  if not found or m.messages_opt_out then return; end if;
  ch := case
    when public.recipient_for(m, 'push') is not null then 'push'
    when m.preferred_channel in ('telegram', 'viber', 'email') and public.recipient_for(m, m.preferred_channel) is not null then m.preferred_channel
    when m.email is not null then 'email'
  end;
  if ch is null then return; end if;
  insert into public.message_outbox (member_id, gym_id, channel, recipient, subject, body, vars, dedupe_key)
  values (m.id, m.gym_id, ch, public.recipient_for(m, ch), p_subject, p_body,
          case when p_important then '{"important":"true"}'::jsonb else '{}'::jsonb end, p_key)
  on conflict (dedupe_key) do nothing;
end $$;
revoke all on function public.notify_member(uuid, text, text, text, boolean) from public, anon, authenticated;

-- Ελευθερώθηκε θέση: ο πρώτος της αναμονής μπαίνει και ειδοποιείται αμέσως
create or replace function public.promote_waitlist()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  next_b public.bookings;
  c public.class_sessions;
begin
  if old.status in ('booked', 'attended') and new.status = 'cancelled' then
    select * into next_b from public.bookings
      where class_id = new.class_id and status = 'waitlisted'
      order by created_at
      limit 1;
    if next_b.id is not null then
      update public.bookings set status = 'booked' where id = next_b.id;
      select * into c from public.class_sessions where id = new.class_id;
      if c.starts_at > now() then
        perform public.notify_member(next_b.member_id,
          'Ελευθερώθηκε θέση: ' || c.title,
          'Καλά νέα! Μπήκες στο ' || c.title || ' στις ' ||
            to_char(c.starts_at at time zone 'Europe/Nicosia', 'DD/MM HH24:MI') ||
            '. Αν τελικά δεν μπορείς να έρθεις, ενημέρωσε το γυμναστήριο.',
          'promoted:' || next_b.id, true);
      end if;
    end if;
  end if;
  return new;
end $$;
