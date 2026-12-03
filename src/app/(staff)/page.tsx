import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { addDays, date, dayStartIso, euro, time, today } from "@/lib/format";
import { Card, PageTitle, Table, Td } from "@/components/ui";

export default async function Dashboard() {
  const { supabase } = await requireStaff();
  const t = today();
  const in7 = addDays(t, 7);

  const [classes, expiring, balances, checkins] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, starts_at, capacity, bookings(count)")
      .gte("starts_at", dayStartIso(t))
      .lt("starts_at", dayStartIso(addDays(t, 1)))
      .eq("bookings.status", "booked")
      .order("starts_at"),
    supabase
      .from("memberships")
      .select("id, ends_on, members(id, full_name), packages(name)")
      .gte("ends_on", t)
      .lte("ends_on", in7)
      .order("ends_on"),
    supabase.from("member_balances").select("member_id, balance").gt("balance", 0).order("balance", { ascending: false }).limit(10),
    supabase.from("attendance").select("id", { count: "exact", head: true }).gte("checked_in_at", dayStartIso(t)),
  ]);

  const debtorIds = balances.data?.map((b) => b.member_id as string) ?? [];
  const { data: debtors } = debtorIds.length
    ? await supabase.from("members").select("id, full_name").in("id", debtorIds)
    : { data: [] };
  const nameOf = new Map(debtors?.map((d) => [d.id, d.full_name]));

  return (
    <>
      <PageTitle>Σήμερα, {date(t)}</PageTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={`Μαθήματα σήμερα · ${checkins.count ?? 0} check-in`}>
          <Table head={["Ώρα", "Μάθημα", "Κρατήσεις"]} empty={!classes.data?.length}>
            {classes.data?.map((c) => (
              <tr key={c.id}>
                <Td>{time(c.starts_at)}</Td>
                <Td><Link className="underline" href={`/classes/${c.id}`}>{c.title}</Link></Td>
                <Td>{(c.bookings as unknown as { count: number }[])[0]?.count ?? 0} / {c.capacity}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Συνδρομές που λήγουν σε 7 ημέρες">
          <Table head={["Μέλος", "Πακέτο", "Λήξη"]} empty={!expiring.data?.length}>
            {expiring.data?.map((m) => {
              const member = m.members as unknown as { id: string; full_name: string } | null;
              const pkg = m.packages as unknown as { name: string } | null;
              return (
                <tr key={m.id}>
                  <Td><Link className="underline" href={`/members/${member?.id}`}>{member?.full_name}</Link></Td>
                  <Td>{pkg?.name}</Td>
                  <Td>{date(m.ends_on)}</Td>
                </tr>
              );
            })}
          </Table>
        </Card>
        <Card title="Οφειλές">
          <Table head={["Μέλος", "Υπόλοιπο"]} empty={!balances.data?.length}>
            {balances.data?.map((b) => (
              <tr key={b.member_id}>
                <Td><Link className="underline" href={`/members/${b.member_id}`}>{nameOf.get(b.member_id as string)}</Link></Td>
                <Td className="font-medium text-red-600">{euro(b.balance)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
