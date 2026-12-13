import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { addDays, dayStartIso, today } from "@/lib/format";
import { Card, PageTitle, Table, Td } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { WhatsAppLink } from "@/components/whatsapp";
import { firstName, waDate, waMessage } from "@/lib/whatsapp";
import { getMyGym } from "@/lib/gym";
import { CoachAlerts } from "./coach-alerts";

export default async function Dashboard() {
  const { t, date, euro, time } = await getI18n();
  const gymName = (await getMyGym()).name;
  const staff = await requireStaff();
  const { supabase } = staff;
  const day = today();
  const in7 = addDays(day, 7);

  const [classes, expiring, balances, checkins] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, starts_at, capacity, bookings(count)")
      .gte("starts_at", dayStartIso(day))
      .lt("starts_at", dayStartIso(addDays(day, 1)))
      .eq("bookings.status", "booked")
      .order("starts_at"),
    supabase
      .from("memberships")
      .select("id, ends_on, members(id, full_name, phone), packages(name)")
      .gte("ends_on", day)
      .lte("ends_on", in7)
      .order("ends_on"),
    supabase.from("member_balances").select("member_id, balance").gt("balance", 0).order("balance", { ascending: false }).limit(10),
    supabase.from("attendance").select("id", { count: "exact", head: true }).gte("checked_in_at", dayStartIso(day)),
  ]);

  const debtorIds = balances.data?.map((b) => b.member_id as string) ?? [];
  const { data: debtors } = debtorIds.length
    ? await supabase.from("members").select("id, full_name, phone").in("id", debtorIds)
    : { data: [] };
  const debtorOf = new Map(debtors?.map((d) => [d.id, d]));

  return (
    <>
      <PageTitle>{t("Σήμερα, {date}", { date: date(day) })}</PageTitle>
      <div className="mb-4">
        <CoachAlerts staff={staff} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t("Μαθήματα σήμερα · {n} check-in", { n: checkins.count ?? 0 })}>
          <Table head={[t("Ώρα"), t("Μάθημα"), t("Κρατήσεις")]} empty={!classes.data?.length}>
            {classes.data?.map((c) => (
              <tr key={c.id}>
                <Td>{time(c.starts_at)}</Td>
                <Td><Link className="underline" href={`/classes/${c.id}`}>{c.title}</Link></Td>
                <Td>{(c.bookings as unknown as { count: number }[])[0]?.count ?? 0} / {c.capacity}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title={t("Συνδρομές που λήγουν σε 7 ημέρες")}>
          <Table head={[t("Μέλος"), t("Πακέτο"), t("Λήξη")]} empty={!expiring.data?.length}>
            {expiring.data?.map((m) => {
              const member = m.members as unknown as { id: string; full_name: string; phone: string | null } | null;
              const pkg = m.packages as unknown as { name: string } | null;
              return (
                <tr key={m.id}>
                  <Td><Link className="underline" href={`/members/${member?.id}`}>{member?.full_name}</Link></Td>
                  <Td>{pkg?.name}</Td>
                  <Td>
                    <span className="inline-flex items-center gap-1">
                      {date(m.ends_on)}
                      <WhatsAppLink
                        phone={member?.phone}
                        title={t("Υπενθύμιση λήξης στο WhatsApp")}
                        text={waMessage("expiring", "el", { name: firstName(member?.full_name), package: pkg?.name, endDate: waDate(m.ends_on), appUrl: "", gym: gymName })}
                      />
                    </span>
                  </Td>
                </tr>
              );
            })}
          </Table>
        </Card>
        <Card title={t("Οφειλές")}>
          <Table head={[t("Μέλος"), t("Υπόλοιπο")]} empty={!balances.data?.length}>
            {balances.data?.map((b) => (
              <tr key={b.member_id}>
                <Td><Link className="underline" href={`/members/${b.member_id}`}>{debtorOf.get(b.member_id as string)?.full_name}</Link></Td>
                <Td className="font-medium text-red-600">
                  <span className="inline-flex items-center gap-1">
                    {euro(b.balance)}
                    <WhatsAppLink
                      phone={debtorOf.get(b.member_id as string)?.phone}
                      title={t("Υπενθύμιση οφειλής στο WhatsApp")}
                      text={waMessage("balance", "el", { name: firstName(debtorOf.get(b.member_id as string)?.full_name), balance: euro(b.balance), appUrl: "", gym: gymName })}
                    />
                  </span>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
