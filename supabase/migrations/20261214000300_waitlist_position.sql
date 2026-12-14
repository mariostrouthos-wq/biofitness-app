-- Θέση του μέλους στη λίστα αναμονής κάθε μαθήματος (1 = ο επόμενος που θα μπει).
-- security definer: το μέλος δεν βλέπει τις κρατήσεις των άλλων, μόνο τον αριθμό.
create or replace function public.my_wait_position(ids uuid[])
returns table (class_id uuid, place int)
language sql stable security definer set search_path = public as $$
  select w.class_id, w.pos::int
  from (
    select b.class_id, b.member_id,
           row_number() over (partition by b.class_id order by b.created_at, b.id) as pos
    from public.bookings b
    where b.class_id = any(ids) and b.status = 'waitlisted'
  ) w
  where w.member_id = public.my_member_id()
$$;
revoke all on function public.my_wait_position(uuid[]) from public, anon;
grant execute on function public.my_wait_position(uuid[]) to authenticated;
