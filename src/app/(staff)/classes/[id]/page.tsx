import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { Button, Card, ErrorNote, PageTitle, Select, Table, Td } from "@/components/ui";
import { bookMember, deleteClass, setBookingStatus } from "../actions";

const statusLabel = { booked: "Κράτηση", waitlisted: "Λίστα αναμονής", attended: "Ήρθε", cancelled: "Ακυρώθηκε", no_show: "Δεν ήρθε" } as const;

export default async function ClassPage({ params, searchParams }: PageProps<"/classes/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: c } = await supabase
    .from("class_sessions")
    .select("id, title, starts_at, duration_min, capacity, bookings(id, status, members(id, full_name))")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const { data: members } = await supabase.from("members").select("id, full_name").eq("status", "active").order("full_name");

  const bookings = c.bookings as unknown as { id: string; status: keyof typeof statusLabel; members: { id: string; full_name: string } }[];
  const active = bookings.filter((b) => b.status !== "cancelled").length;

  return (
    <>
      <PageTitle
        action={
          <form action={deleteClass.bind(null, id)}>
            <Button variant="ghost" type="submit">Διαγραφή μαθήματος</Button>
          </form>
        }
      >
        {c.title} · {dateTime(c.starts_at)}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <Card title={`Κρατήσεις ${active}/${c.capacity}`}>
        <form action={bookMember.bind(null, id)} className="mb-4 flex flex-wrap items-end gap-2">
          <div className="flex-1">
            <Select label="Προσθήκη μέλους" name="member_id" required>
              {members?.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
            </Select>
          </div>
          <Button type="submit">Κράτηση</Button>
        </form>
        <Table head={["Μέλος", "Κατάσταση", ""]} empty={!bookings.length}>
          {bookings.map((b) => (
            <tr key={b.id}>
              <Td>{b.members.full_name}</Td>
              <Td>{statusLabel[b.status]}</Td>
              <Td>
                <div className="flex gap-3 text-xs">
                  {b.status !== "attended" && b.status !== "waitlisted" && (
                    <form action={setBookingStatus.bind(null, id, b.id, "attended")}><button className="text-emerald-700 underline">Ήρθε</button></form>
                  )}
                  {b.status === "waitlisted" && (
                    <form action={setBookingStatus.bind(null, id, b.id, "cancelled")}><button className="text-red-600 underline">Αφαίρεση</button></form>
                  )}
                  {b.status === "booked" && (
                    <>
                      <form action={setBookingStatus.bind(null, id, b.id, "no_show")}><button className="underline">Δεν ήρθε</button></form>
                      <form action={setBookingStatus.bind(null, id, b.id, "cancelled")}><button className="text-red-600 underline">Ακύρωση</button></form>
                    </>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
