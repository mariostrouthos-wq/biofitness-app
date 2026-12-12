-- Κρατήσεις μαθημάτων από την εφαρμογή πελατών:
-- το μέλος βλέπει μόνο τις δικές του κρατήσεις, οπότε οι ελεύθερες θέσεις έρχονται από εδώ (μόνο αριθμοί, όχι ονόματα).
create or replace function public.class_spots(ids uuid[])
returns table (class_id uuid, taken int, waiting int)
language sql stable security definer set search_path = public as $$
  select b.class_id,
         count(*) filter (where b.status in ('booked', 'attended'))::int,
         count(*) filter (where b.status = 'waitlisted')::int
  from public.bookings b
  where auth.uid() is not null and b.class_id = any(ids)
  group by b.class_id
$$;
revoke all on function public.class_spots(uuid[]) from public, anon;
grant execute on function public.class_spots(uuid[]) to authenticated;

-- Νέα κράτηση μετά από ακύρωση: η γραμμή υπάρχει ήδη (unique class_id, member_id), άρα γίνεται update σε 'booked'.
-- Αν το μάθημα είναι γεμάτο, μπαίνει σε αναμονή αντί για σφάλμα (όπως και στη νέα κράτηση).
create or replace function public.enforce_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  taken int;
  cap int;
begin
  if new.status <> 'booked' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status in ('booked', 'attended') then
    return new;
  end if;
  select capacity into cap from public.class_sessions where id = new.class_id for update;
  select count(*) into taken from public.bookings
    where class_id = new.class_id and status in ('booked', 'attended') and id <> new.id;
  if taken >= cap then
    if tg_op = 'INSERT' or old.status = 'cancelled' then
      new.status := 'waitlisted';
    else
      raise exception 'Το μάθημα είναι πλήρες' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
