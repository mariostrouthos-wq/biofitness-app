-- Member search (accents, Greek/Latin letters, own gym only), public gym page and map (only gyms that chose it).
begin;
do $$
declare
  pair text[];
begin
  foreach pair slice 1 in array array[
    ['Γιώργος','giorgos'], ['Γιώργος','Yiorgos'], ['Βασίλης','Basilis'], ['Λευτέρης','Lefteris'], ['Χαραλάμπους','Charalambous'],
    ['Χριστίνα','Xristina'], ['Κωνσταντίνου','Konstantinou'], ['Νίκος','Nicos'], ['Μιχαήλ','Michail'], ['Ευαγγελία','Evangelia'], ['Ξένια','Xenia']]
  loop
    if public.name_search_key(pair[1]) <> public.name_search_key(pair[2]) then
      raise exception 'search key: % <> %', pair[1], pair[2];
    end if;
  end loop;
  if public.name_search_key('Μαρία') = public.name_search_key('Μάριος') then raise exception 'different names have the same key'; end if;
end $$;

insert into public.gyms (id, code, name) values ('00000000-0000-4000-8000-0000000000e2', 'searchgym', 'Search Gym');
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a1', 's1@x.y'), ('00000000-0000-4000-8000-0000000000a2', 's2@x.y'), ('00000000-0000-4000-8000-0000000000a3', 's3@x.y');
update public.profiles set role = 'trainer', gym_id = '00000000-0000-4000-8000-000000000001' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set role = 'trainer', gym_id = '00000000-0000-4000-8000-0000000000e2' where id = '00000000-0000-4000-8000-0000000000a2';
update public.profiles set role = 'client', gym_id = '00000000-0000-4000-8000-000000000001' where id = '00000000-0000-4000-8000-0000000000a3';
insert into public.members (full_name, phone, gym_id) values
  ('Ζηνοβία Τεστάκη', '+357 99 777 123', '00000000-0000-4000-8000-000000000001'),
  ('Ζηνοβία Άλλη', '+357 99 777 456', '00000000-0000-4000-8000-0000000000e2');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  if (select array_agg(full_name) from public.search_members('zinovia')) is distinct from array['Ζηνοβία Τεστάκη'] then raise exception 'staff must find own gym only'; end if;
  if (select count(*) from public.search_members('testaki zinovia')) <> 1 then raise exception 'words in any order'; end if;
  if (select count(*) from public.search_members('99777')) <> 1 then raise exception 'phone digits'; end if;
  if (select count(*) from public.search_members('  ')) <> 0 then raise exception 'empty search must find nothing'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  if exists (select 1 from public.search_members('zinovia')) then raise exception 'a client must not find other members'; end if;
end $$;
reset role;

-- Public page and map: nothing until the gym switches it on, then only what it publishes.
do $$ begin
  if public.gym_public('searchgym') is not null or exists (select 1 from public.gyms_directory() where code = 'searchgym') then raise exception 'a gym that is not listed is public'; end if;
end $$;
update public.gyms set listed = true, lat = 34.7, lng = 33.05 where code = 'searchgym';
insert into public.packages (name, price, gym_id, sell_online, includes) values
  ('Public', 40, '00000000-0000-4000-8000-0000000000e2', true, array['Sauna']),
  ('Hidden', 10, '00000000-0000-4000-8000-0000000000e2', false, '{}');
set local role anon;
do $$
declare j jsonb := public.gym_public('SearchGym');
begin
  if jsonb_array_length(j -> 'packages') <> 1 or j -> 'packages' -> 0 ->> 'name' <> 'Public' then raise exception 'only packages sold online are public'; end if;
  if j ? 'id' or j ? 'plan_price' or j ? 'paid_until' then raise exception 'private gym fields are public'; end if;
  if not exists (select 1 from public.gyms_directory() where code = 'searchgym' and lat = 34.7) then raise exception 'listed gym missing from the map'; end if;
end $$;
reset role;
rollback;
