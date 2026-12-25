import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { AddCard, Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td, TextArea, TextButton } from "@/components/ui";
import { WhatsAppLink } from "@/components/whatsapp";

const triggers = {
  birthday: { label: "Γενέθλια", offset: "Ημέρες πριν (0 = ανήμερα)" },
  membership_expiring: { label: "Λήξη συνδρομής", offset: "Ημέρες πριν (αρνητικό = μετά)" },
  balance_due: { label: "Οφειλή", offset: "—" },
  inactive: { label: "Δεν έρχεται", offset: "Ημέρες χωρίς check-in" },
  scheduled: { label: "Μία φορά σε όλους", offset: "—" },
  class_reminder: { label: "Υπενθύμιση μαθήματος", offset: "Ώρες πριν το μάθημα" },
  trial_followup: { label: "Μετά τη δοκιμή (leads)", offset: "Ημέρες μετά τη δοκιμή" },
  review_request: { label: "Αίτημα κριτικής Google", offset: "Μετά από τόσες επισκέψεις" },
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
    ...(fd.get("use_member_channel") === "on" ? { use_member_channel: true } : {}),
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

async function markChatRead() {
  "use server";
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("chat_inbound").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) fail("/messages", dbMessage(error));
  revalidatePath("/messages");
}

/** Points the Telegram / Viber bot at our webhook and saves the bot's name (the token stays in Supabase secrets). */
async function setupBot(channel: "telegram" | "viber") {
  "use server";
  const { supabase } = await requireAdmin();
  const { data: { session } } = await supabase.auth.getSession();
  const name = channel === "telegram" ? "Telegram" : "Viber";
  let res: Response;
  try {
    res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${channel}-webhook?setup=1`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session?.access_token ?? ""}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
    });
  } catch {
    fail("/messages", `Δεν απάντησε η function ${channel}-webhook.`);
  }
  if (res.status === 404) fail("/messages", `Η function ${channel}-webhook δεν έχει ανέβει ακόμη στο Supabase.`);
  if (res.status === 503) fail("/messages", `Λείπει το token του ${name} στα Secrets του Supabase.`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) fail("/messages", `${name}: ${json.error ?? res.status}`);
  revalidatePath("/messages");
  redirect(`/messages?bot=${channel}`);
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
  const { error, queued, bot } = await searchParams;
  const isAdmin = profile.role === "admin";
  const { t, dateTime } = await getI18n();

  const [{ data: rules }, { data: outbox }, { data: replies }, { data: chats }, { data: bots }, { count: telegramCount }, { count: viberCount }] = await Promise.all([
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
    supabase
      .from("chat_inbound")
      .select("id, channel, from_name, body, received_at, read_at, member_id, members(full_name)")
      .order("received_at", { ascending: false })
      .limit(30),
    supabase.from("messaging_bots").select("channel, username, uri"),
    supabase.from("members").select("id", { count: "exact", head: true }).not("telegram_chat_id", "is", null),
    supabase.from("members").select("id", { count: "exact", head: true }).not("viber_user_id", "is", null),
  ]);
  const chatUnread = chats?.filter((r) => !r.read_at).length ?? 0;
  const telegramBot = bots?.find((b) => b.channel === "telegram");
  const viberBot = bots?.find((b) => b.channel === "viber");
  const unread = replies?.filter((r) => !r.read_at).length ?? 0;

  return (
    <>
      <PageTitle action={isAdmin && <form action={runNow}><Button type="submit">{t("Έλεγχος τώρα")}</Button></form>}>{t("Αυτόματα μηνύματα")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof queued === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Μπήκαν {n} νέα μηνύματα στην ουρά.", { n: queued })}</p>
      )}

      {typeof bot === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Το bot ρυθμίστηκε. Τα μέλη βλέπουν τώρα το κουμπί σύνδεσης στην εφαρμογή (Λογαριασμός).")}</p>
      )}

      {!!chats?.length && (
        <div className="mb-4">
          <Card
            title={
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("Απαντήσεις στο Telegram / Viber")}{chatUnread > 0 && <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">{t("{n} νέες", { n: chatUnread })}</span>}</span>
                {chatUnread > 0 && <form action={markChatRead}><button className="text-xs font-normal underline">{t("Σήμανση ως διαβασμένες")}</button></form>}
              </span>
            }
          >
            <Table head={[t("Ώρα"), t("Από"), t("Κανάλι"), t("Μήνυμα")]} empty={false}>
              {chats.map((r) => {
                const member = r.members as unknown as { full_name: string } | null;
                return (
                  <tr key={r.id} className={r.read_at ? "" : "font-medium"}>
                    <Td className="text-xs whitespace-nowrap">{dateTime(r.received_at)}</Td>
                    <Td>{member ? <Link className="underline" href={`/members/${r.member_id}`}>{member.full_name}</Link> : (r.from_name ?? t("Άγνωστος"))}</Td>
                    <Td>{t(channels[r.channel as keyof typeof channels])}</Td>
                    <Td className="max-w-md whitespace-pre-line text-sm">{r.body}</Td>
                  </tr>
                );
              })}
            </Table>
          </Card>
        </div>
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
                <Td>{t(triggers[r.trigger as keyof typeof triggers]?.label ?? r.trigger)}</Td>
                <Td>
                  {t(channels[r.channel as keyof typeof channels])}
                  {r.use_member_channel && <span className="block text-xs text-zinc-500">{t("ή όπου προτιμά το μέλος")}</span>}
                </Td>
                <Td className="text-xs">
                  {r.trigger === "scheduled" ? r.send_on : r.trigger === "balance_due" ? t("≥ {min} €, κάθε {n} ημ.", { min: r.min_amount ?? 0.01, n: r.repeat_days }) : r.trigger === "class_reminder" ? t("{n} ώρες πριν", { n: r.offset_days }) : r.trigger === "review_request" ? t("{n} επισκέψεις", { n: r.offset_days }) : t("{n} ημ.", { n: r.offset_days })}{r.trigger === "class_reminder" || r.trigger === "trial_followup" ? "" : ` · ${String(r.send_time).slice(0, 5)}`}
                </Td>
                <Td className="max-w-xs truncate text-xs text-zinc-500">{r.template}</Td>
                <Td>
                  {isAdmin && (
                    <div className="flex gap-3 text-xs">
                      <form action={toggleRule.bind(null, r.id, !r.active)}><button className="underline">{r.active ? t("Παύση") : t("Ενεργοποίηση")}</button></form>
                      <form action={deleteRule.bind(null, r.id)}><TextButton confirm={t("Να διαγραφεί ο κανόνας; Τα μηνύματά του σταματούν.")} className="text-red-600 underline">{t("Διαγραφή")}</TextButton></form>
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
          <AddCard title={t("Νέος κανόνας")}>
            <form action={createRule} className="grid gap-3 sm:grid-cols-4">
              <Field label={t("Όνομα")} name="name" required placeholder={t("π.χ. Υπενθύμιση λήξης")} />
              <Select label={t("Αφορμή")} name="trigger">
                {Object.entries(triggers).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </Select>
              <Select label={t("Κανάλι")} name="channel">
                {Object.entries(channels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </Select>
              <Field label={t("Ώρα αποστολής")} name="send_time" type="time" defaultValue="10:00" />
              <label className="flex items-center gap-2 text-sm sm:col-span-4">
                <input type="checkbox" name="use_member_channel" defaultChecked />
                {t("Στείλε όπου προτιμά το μέλος (Telegram, Viber, WhatsApp, email), αν έχει συνδεθεί εκεί. Αλλιώς στο κανάλι του κανόνα.")}
              </label>
              <Field label={t("Ημέρες (πριν / χωρίς check-in) · ώρες για υπενθύμιση μαθήματος · επισκέψεις για κριτική")} name="offset_days" type="number" defaultValue={0} />
              <Field label={t("Ελάχιστη οφειλή (€)")} name="min_amount" inputMode="decimal" />
              <Field label={t("Επανάληψη οφειλής (ημέρες)")} name="repeat_days" type="number" min={1} defaultValue={7} />
              <Field label={t("Ημερομηνία (για «μία φορά»)")} name="send_on" type="date" />
              <div className="sm:col-span-4"><Field label={t("Θέμα (για email)")} name="subject" /></div>
              <div className="sm:col-span-4">
                <TextArea
                  label={t("Κείμενο. Μπορείτε να γράψετε {{first_name}}, {{name}}, {{end_date}}, {{package}}, {{balance}}, {{class}}, {{date}}, {{time}}, {{trainer}}, {{place}}, {{review_link}}")}
                  name="template"
                  rows={3}
                  required
                  placeholder={t("Γεια σου {{first_name}}! Η συνδρομή σου {{package}} λήγει στις {{end_date}}.")}
                />
              </div>
              <div><Button type="submit">{t("Αποθήκευση κανόνα")}</Button></div>
            </form>
          </AddCard>
        </div>
      )}

      {isAdmin && (
        <div className="mb-4">
          <Card title={t("Telegram και Viber")}>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="space-y-2">
                <p className="font-medium">Telegram <span className="font-normal text-emerald-700">· {t("δωρεάν")}</span></p>
                <p className="text-zinc-600 dark:text-zinc-400">
                  {telegramBot ? t("Bot: @{name} · {n} μέλη συνδεδεμένα", { name: telegramBot.username ?? "?", n: telegramCount ?? 0 }) : t("Δεν έχει ρυθμιστεί ακόμη.")}
                </p>
                <form action={setupBot.bind(null, "telegram")}><Button type="submit">{telegramBot ? t("Ρύθμιση ξανά") : t("Ρύθμιση Telegram")}</Button></form>
              </div>
              <div className="space-y-2">
                <p className="font-medium">Viber <span className="font-normal text-amber-700">· {t("100 €/μήνα + χρέωση ανά μήνυμα από τη Viber")}</span></p>
                <p className="text-zinc-600 dark:text-zinc-400">
                  {viberBot ? t("Bot: {name} · {n} μέλη συνδεδεμένα", { name: viberBot.username ?? "?", n: viberCount ?? 0 }) : t("Δεν έχει ρυθμιστεί ακόμη.")}
                </p>
                <form action={setupBot.bind(null, "viber")}><Button type="submit">{viberBot ? t("Ρύθμιση ξανά") : t("Ρύθμιση Viber")}</Button></form>
              </div>
            </div>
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
