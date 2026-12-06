-- Run after the other tests on the same scratch database (as superuser).
reset role;
reset request.jwt.claim.sub;
-- the member (client c1 = a@bio.test) sees their link code and picks Telegram after connecting
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $$
declare tok text;
begin
  select token into tok from public.my_chat_links();
  assert length(tok) = 32, 'member has a link code';
  assert not (select telegram from public.my_chat_links()), 'not connected yet';
  -- members cannot call the webhook functions
  begin
    perform public.link_chat(tok, 'telegram', '123');
    assert false, 'client must not link directly';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
reset request.jwt.claim.sub;
-- the webhook links the chat with the code; the first channel becomes the preference
select public.link_chat((select chat_link_token from public.members where email = 'a@bio.test'), 'telegram', '555') is not null as linked;
select public.link_chat('wrong-code', 'telegram', '556') is null as wrong_code_ignored;
do $$ begin
  assert (select telegram_chat_id = '555' and preferred_channel = 'telegram' from public.members where email = 'a@bio.test'), 'linked';
  assert public.member_by_chat('telegram', '555') = (select id from public.members where email = 'a@bio.test');
end $$;
-- a rule that follows the member's preference sends on Telegram; members without one get the rule's channel
delete from public.message_outbox;
insert into public.message_rules (name, trigger, channel, offset_days, template, send_time, use_member_channel)
  values ('Γενέθλια TG', 'birthday', 'email', 2, 'Χρόνια πολλά {{first_name}}!', '09:00', true);
select public.enqueue_due_messages('2026-12-03 08:00:00+00');
do $$ begin
  assert exists (select 1 from public.message_outbox where body = 'Χρόνια πολλά Πελάτης!' and channel = 'telegram' and recipient = '555' and status = 'pending'), 'telegram message queued';
end $$;
-- the member switches to email, then disconnects Telegram (new code, preference cleared)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select public.set_my_preferred_channel('email');
do $$ begin
  assert (select preferred = 'email' from public.my_chat_links());
  begin
    perform public.set_my_preferred_channel('sms');
    assert false, 'sms is not a member choice';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.set_my_preferred_channel('telegram');
create temp table old_tok as select token from public.my_chat_links();
select public.unlink_my_chat('telegram');
do $$ begin
  assert not (select telegram from public.my_chat_links()), 'disconnected';
  assert (select preferred from public.my_chat_links()) is null, 'preference cleared';
  assert (select token from public.my_chat_links()) <> (select token from old_tok), 'new code';
end $$;
-- clients don't see chat replies; staff do
reset role;
reset request.jwt.claim.sub;
insert into public.chat_inbound (channel, external_id, body) values ('telegram', '555', 'Γεια');
set role authenticated;
do $$ begin assert (select count(*) from public.chat_inbound) = 0, 'client sees no chat replies'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin assert (select count(*) from public.chat_inbound) = 1, 'staff sees chat replies'; end $$;
reset role;
reset request.jwt.claim.sub;
-- Telegram /stop unlinks
select public.link_chat((select chat_link_token from public.members where email = 'a@bio.test'), 'telegram', '555');
select public.unlink_chat('telegram', '555');
do $$ begin assert (select telegram_chat_id is null from public.members where email = 'a@bio.test'), 'stop unlinks'; end $$;
select 'telegram viber ok';
