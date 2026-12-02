import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { dateTime, num, str } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td, TextArea } from "@/components/ui";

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

  const [{ data: rules }, { data: outbox }] = await Promise.all([
    supabase.from("message_rules").select("*").order("created_at"),
    supabase
      .from("message_outbox")
      .select("id, channel, recipient, body, status, error, created_at, sent_at, members(full_name)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <>
      <PageTitle action={isAdmin && <form action={runNow}><Button type="submit">Έλεγχος τώρα</Button></form>}>Αυτόματα μηνύματα</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof queued === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Μπήκαν {queued} νέα μηνύματα στην ουρά.</p>
      )}

      <div className="mb-4">
        <Card title="Κανόνες">
          <Table head={["Όνομα", "Αφορμή", "Κανάλι", "Πότε", "Κείμενο", ""]} empty={!rules?.length}>
            {rules?.map((r) => (
              <tr key={r.id} className={r.active ? "" : "opacity-50"}>
                <Td className="font-medium">{r.name}</Td>
                <Td>{triggers[r.trigger as keyof typeof triggers].label}</Td>
                <Td>{channels[r.channel as keyof typeof channels]}</Td>
                <Td className="text-xs">
                  {r.trigger === "scheduled" ? r.send_on : r.trigger === "balance_due" ? `≥ ${r.min_amount ?? 0.01} €, κάθε ${r.repeat_days} ημ.` : `${r.offset_days} ημ.`} · {String(r.send_time).slice(0, 5)}
                </Td>
                <Td className="max-w-xs truncate text-xs text-zinc-500">{r.template}</Td>
                <Td>
                  {isAdmin && (
                    <div className="flex gap-3 text-xs">
                      <form action={toggleRule.bind(null, r.id, !r.active)}><button className="underline">{r.active ? "Παύση" : "Ενεργοποίηση"}</button></form>
                      <form action={deleteRule.bind(null, r.id)}><button className="text-red-600 underline">Διαγραφή</button></form>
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
          <Card title="Νέος κανόνας">
            <form action={createRule} className="grid gap-3 sm:grid-cols-4">
              <Field label="Όνομα" name="name" required placeholder="π.χ. Υπενθύμιση λήξης" />
              <Select label="Αφορμή" name="trigger">
                {Object.entries(triggers).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
              <Select label="Κανάλι" name="channel">
                {Object.entries(channels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Field label="Ώρα αποστολής" name="send_time" type="time" defaultValue="10:00" />
              <Field label="Ημέρες (πριν / χωρίς check-in)" name="offset_days" type="number" defaultValue={0} />
              <Field label="Ελάχιστη οφειλή (€)" name="min_amount" inputMode="decimal" />
              <Field label="Επανάληψη οφειλής (ημέρες)" name="repeat_days" type="number" min={1} defaultValue={7} />
              <Field label="Ημερομηνία (για «μία φορά»)" name="send_on" type="date" />
              <div className="sm:col-span-4"><Field label="Θέμα (για email)" name="subject" /></div>
              <div className="sm:col-span-4">
                <TextArea
                  label="Κείμενο. Μπορείτε να γράψετε {{first_name}}, {{name}}, {{end_date}}, {{package}}, {{balance}}"
                  name="template"
                  rows={3}
                  required
                  placeholder="Γεια σου {{first_name}}! Η συνδρομή σου {{package}} λήγει στις {{end_date}}."
                />
              </div>
              <div><Button type="submit">Αποθήκευση κανόνα</Button></div>
            </form>
          </Card>
        </div>
      )}

      <Card title="Τελευταία μηνύματα">
        <Table head={["Δημιουργία", "Μέλος", "Κανάλι", "Κατάσταση", "Κείμενο"]} empty={!outbox?.length}>
          {outbox?.map((m) => (
            <tr key={m.id}>
              <Td className="text-xs">{dateTime(m.created_at)}</Td>
              <Td>{(m.members as unknown as { full_name: string } | null)?.full_name ?? "—"}</Td>
              <Td>{channels[m.channel as keyof typeof channels]}</Td>
              <Td className={m.status === "failed" ? "text-red-600" : m.status === "sent" ? "text-emerald-700" : ""}>
                {statusLabel[m.status as keyof typeof statusLabel]}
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
