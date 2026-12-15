import { MemberPicker } from "@/components/member-picker";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, PageTitle, Table, Td } from "@/components/ui";
import { bookMember, deleteClass, setBookingStatus } from "../actions";
import { getI18n } from "@/lib/i18n/server";

const statusLabel = { booked: "Κράτηση", waitlisted: "Λίστα αναμονής", attended: "Ήρθε", cancelled: "Ακυρώθηκε", no_show: "Δεν ήρθε" } as const;

export default async function ClassPage({ params, searchParams }: PageProps<"/classes/[id]">) {
  const { t, dateTime } = await getI18n();
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: c } = await supabase
    .from("class_sessions")
    .select("*, trainer:profiles(full_name, email), bookings(id, status, members(id, full_name))")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const { data: members } = await supabase.from("members").select("id, full_name, phone, email").eq("status", "active").order("full_name").range(0, 4999);

  const bookings = c.bookings as unknown as { id: string; status: keyof typeof statusLabel; members: { id: string; full_name: string } }[];
  const active = bookings.filter((b) => b.status !== "cancelled").length;

  return (
    <>
      <PageTitle
        action={
          <form action={deleteClass.bind(null, id)}>
            <Button variant="ghost" type="submit">{t("Διαγραφή μαθήματος")}</Button>
          </form>
        }
      >
        {c.title} · {dateTime(c.starts_at)}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {(c.kind === "pt" || c.mode === "online" || c.notes || c.trainer) && (
        <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          {c.kind === "pt" && <span>🏋️ Personal training</span>}
          {c.trainer && <span>{t("Προπονητής")}: {(c.trainer as { full_name: string; email: string }).full_name || (c.trainer as { email: string }).email}</span>}
          {c.mode === "online" && (c.video_url ? <a href={c.video_url} target="_blank" rel="noreferrer" className="text-sky-700 underline">💻 {t("Βιντεοκλήση")}</a> : <span>💻 Online</span>)}
          {c.notes && <span>📝 {c.notes}</span>}
        </p>
      )}
      <Card title={t("Κρατήσεις {n}/{max}", { n: active, max: c.capacity })}>
        <form action={bookMember.bind(null, id)} className="mb-4 flex flex-wrap items-end gap-2">
          <div className="flex-1">
            <MemberPicker members={members ?? []} label={t("Προσθήκη μέλους")} searchPlaceholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")} noMatch={t("Κανένα μέλος δεν ταιριάζει")} />
          </div>
          <Button type="submit">{t("Κράτηση")}</Button>
        </form>
        <Table head={[t("Μέλος"), t("Κατάσταση"), ""]} empty={!bookings.length}>
          {bookings.map((b) => (
            <tr key={b.id}>
              <Td>{b.members.full_name}</Td>
              <Td>{t(statusLabel[b.status])}</Td>
              <Td>
                <div className="flex gap-3 text-xs">
                  {b.status !== "attended" && b.status !== "waitlisted" && (
                    <form action={setBookingStatus.bind(null, id, b.id, "attended")}><button className="text-emerald-700 underline">{t("Ήρθε")}</button></form>
                  )}
                  {b.status === "waitlisted" && (
                    <form action={setBookingStatus.bind(null, id, b.id, "cancelled")}><button className="text-red-600 underline">{t("Αφαίρεση")}</button></form>
                  )}
                  {b.status === "booked" && (
                    <>
                      <form action={setBookingStatus.bind(null, id, b.id, "no_show")}><button className="underline">{t("Δεν ήρθε")}</button></form>
                      <form action={setBookingStatus.bind(null, id, b.id, "cancelled")}><button className="text-red-600 underline">{t("Ακύρωση")}</button></form>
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
