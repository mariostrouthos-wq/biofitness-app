import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td, TextArea } from "@/components/ui";
import { WhatsAppLink } from "@/components/whatsapp";

const triggers = {
  birthday: { label: "Γενέθλια", offset: "Ημέρες πριν (0 = ανήμερα)" },
  membership_expiring: { label: "Λήξη συνδρομής", offset: "Ημέρες πριν (αρνητικό = μετά)" },
  balance_due: { label: "Οφειλή", offset: "—" },
  inactive: { label: "Δεν έρχεται", offset: "Ημέρες χωρίς check-in" },
  scheduled: { label: "Μία φορά σε όλους", offset: "—" },
} as const;
const channels = { email: "Email", sms: "SMS", whatsapp: "WhatsApp", viber: "Viber", telegram: "Telegram", push: "Push (εφαρμογή)" } as const;
const statusLabel = { pending: "Σε αναμονή", sent: "Στάλθηκε", failed: "Απέτυχε", skipped: "Παραλείφθηκε" } as const;

async function createRule(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  const template = str(fd, "template");
  const trigger = str(fd, "trigger") as keyof typeof triggers | null;
  if (!name || !template || !trigger || !(trigger in triggers)) fail("/messages", "Συμπληρώστε όνομα, αφορμή και κείμενο.");
  if (trigger === "scheduled" && !str(fd, "send_on")) fail("/messages", "Για αποστολή μία φορά, ορίστε ημερομηνία.");
  const { error } = await supabase.from("message_rules").insert({
    name,
    trigger,
    channel: str(fd, "channel") ?? "email",
    offset_days: num(fd, "offset_days") ?? 0,
    min_amount: num(fd, "min_amount"),
    repeat_days: num(fd, "repeat_days") ?? 7,
    send_on: str(fd, "send_on"),
    send_time: str(fd, "send_time") ?? "10:00",
    subject: str(fd, "subject"),
    template,
  });
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
  redirect("/messages");
}

async function toggleRule(id: string, active: boolean) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("message_rules").update({ active }).eq("id", id);
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
}

async function deleteRule(id: string) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("message_rules").delete().eq("id", id);
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
}

async function markWhatsAppRead() {
  "use server";
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("whatsapp_inbound").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
}

async function runNow() {
  "use server";
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("enqueue_due_messages");
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
  redirect(`/messages?queued=${data ?? 0}`);
}

export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  const { supabase, profile } = await requireStaff();
  const { error, queued } = await searchParams;
  const isAdmin = profile.role === "admin";
  const { t, dateTime } = await getI18n();

  const [{ data: rules }, { data: outbox }, { data: replies }] = await Promise.all([
    supabase.from("message_rules").select("*").order("created_at"),
    supabase
      .from("message_outbox")
      .select("id, channel, recipient, body, status, error, created_at, sent_at, members(full_name)")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("whatsapp_inbound")
      .select("id, from_number, from_name, body, received_at, read_at, member_id, members(full_name)")
      .order("received_at", { ascending: false })
      .limit(30),
  ]);
  const unread = replies?.filter((r) => !r.read_at).length ?? 0;

  return (
    <>
      <PageTitle action={isAdmin && <form action={runNow}><Button type="submit">{t("Έλεγχος τώρα")}</Button></form>}>{t("Αυτόματα μηνύματα")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof queued === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Μπήκαν {n} νέα μηνύματα στην ουρά.", { n: queued })}</p>
      )}

      {!!replies?.length && (
        <div className="mb-4">
          <Card
            title={
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("Απαντήσεις στο WhatsApp")}{unread > 0 && <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">{t("{n} νέες", { n: unread })}</span>}</span>
                {unread > 0 && <form action={markWhatsAppRead}><button className="text-xs font-normal underline">{t("Σήμανση ως διαβασμένες")}</button></form>}
              </span>
            }
          >
            <Table head={[t("Ώρα"), t("Από"), t("Μήνυμα"), ""]} empty={false}>
              {replies.map((r) => {
                const member = r.members as unknown as { full_name: string } | null;
                return (
                  <tr key={r.id} className={r.read_at ? "" : "font-medium"}>
                    <Td className="text-xs whitespace-nowrap">{dateTime(r.received_at)}</Td>
                    <Td>
                      {member ? <Link className="underline" href={`/members/${r.member_id}`}>{member.full_name}</Link> : (r.from_name ?? t("Άγνωστος"))}
                      <span className="block text-xs text-zinc-500">+{r.from_number}</span>
                    </Td>
                    <Td className="max-w-md whitespace-pre-line text-sm">{r.body}</Td>
                    <Td><WhatsAppLink phone={"+" + r.from_number} title={t("Απάντηση στο WhatsApp")} /></Td>
                  </tr>
                );
              })}
            </Table>
          </Card>
        </div>
      )}

      <div className="mb-4">
        <Card title={t("Κανόνες")}>
          <Table head={[t("Όνομα"), t("Αφορμή"), t("Κανάλι"), t("Πότε"), t("Κείμενο"), ""]} empty={!rules?.length}>
            {rules?.map((r) => (
              <tr key={r.id} className={r.active ? "" : "opacity-50"}>
                <Td className="font-medium">{r.name}</Td>
                <Td>{t(triggers[r.trigger as keyof typeof triggers].label)}</Td>
                <Td>{t(channels[r.channel as keyof typeof channels])}</Td>
                <Td className="text-xs">
                  {r.trigger === "scheduled" ? r.send_on : r.trigger === "balance_due" ? t("≥ {min} €, κάθε {n} ημ.", { min: r.min_amount ?? 0.01, n: r.repeat_days }) : t("{n} ημ.", { n: r.offset_days })} · {String(r.send_time).slice(0, 5)}
                </Td>
                <Td className="max-w-xs truncate text-xs text-zinc-500">{r.template}</Td>
                <Td>
                  {isAdmin && (
                    <div className="flex gap-3 text-xs">
                      <form action={toggleRule.bind(null, r.id, !r.active)}><button className="underline">{r.active ? t("Παύση") : t("Ενεργοποίηση")}</button></form>
                      <form action={deleteRule.bind(null, r.id)}><button className="text-red-600 underline">{t("Διαγραφή")}</button></form>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>

      {isAdmin && (
        <div className="mb-4">
          <Card title={t("Νέος κανόνας")}>
            <form action={createRule} className="grid gap-3 sm:grid-cols-4">
              <Field label={t("Όνομα")} name="name" required placeholder={t("π.χ. Υπενθύμιση λήξης")} />
              <Select label={t("Αφορμή")} name="trigger">
                {Object.entries(triggers).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </Select>
              <Select label={t("Κανάλι")} name="channel">
                {Object.entries(channels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </Select>
              <Field label={t("Ώρα αποστολής")} name="send_time" type="time" defaultValue="10:00" />
              <Field label={t("Ημέρες (πριν / χωρίς check-in)")} name="offset_days" type="number" defaultValue={0} />
              <Field label={t("Ελάχιστη οφειλή (€)")} name="min_amount" inputMode="decimal" />
              <Field label={t("Επανάληψη οφειλής (ημέρες)")} name="repeat_days" type="number" min={1} defaultValue={7} />
              <Field label={t("Ημερομηνία (για «μία φορά»)")} name="send_on" type="date" />
              <div className="sm:col-span-4"><Field label={t("Θέμα (για email)")} name="subject" /></div>
              <div className="sm:col-span-4">
                <TextArea
                  label={t("Κείμενο. Μπορείτε να γράψετε {{first_name}}, {{name}}, {{end_date}}, {{package}}, {{balance}}")}
                  name="template"
                  rows={3}
                  required
                  placeholder={t("Γεια σου {{first_name}}! Η συνδρομή σου {{package}} λήγει στις {{end_date}}.")}
                />
              </div>
              <div><Button type="submit">{t("Αποθήκευση κανόνα")}</Button></div>
            </form>
          </Card>
        </div>
      )}

      <Card title={t("Τελευταία μηνύματα")}>
        <Table head={[t("Δημιουργία"), t("Μέλος"), t("Κανάλι"), t("Κατάσταση"), t("Κείμενο")]} empty={!outbox?.length}>
          {outbox?.map((m) => (
            <tr key={m.id}>
              <Td className="text-xs">{dateTime(m.created_at)}</Td>
              <Td>{(m.members as unknown as { full_name: string } | null)?.full_name ?? "—"}</Td>
              <Td>{t(channels[m.channel as keyof typeof channels])}</Td>
              <Td className={m.status === "failed" ? "text-red-600" : m.status === "sent" ? "text-emerald-700" : ""}>
                {t(statusLabel[m.status as keyof typeof statusLabel])}
                {m.error && <span className="block text-xs text-zinc-500">{m.error}</span>}
              </Td>
              <Td className="max-w-sm text-xs">{m.body}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
