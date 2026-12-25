import QRCode from "qrcode";
import { requireStaff } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { getMyGym } from "@/lib/gym";
import { addDays, today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { AddCard, Button, Card, ErrorNote, Field, PageTitle } from "@/components/ui";
import { addLead, makeMember, saveNotes, setStage, setTrial } from "./actions";

type Lead = {
  id: string; full_name: string; phone: string | null; email: string | null; source: string | null; message: string | null;
  stage: "new" | "trial" | "member" | "lost"; trial_at: string | null; notes: string | null; member_id: string | null;
  created_at: string; referrer: { full_name: string } | null;
};

const COLS = [
  { stage: "new", title: "Νέα", tone: "bg-sky-500" },
  { stage: "trial", title: "Δοκιμή", tone: "bg-amber-500" },
  { stage: "member", title: "Έγιναν μέλη", tone: "bg-emerald-600" },
  { stage: "lost", title: "Χάθηκαν", tone: "bg-zinc-400" },
] as const;

/** Leads and free trials: the public form fills "New"; staff book the trial and turn the lead into a member. */
export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const { error, all } = await searchParams;
  const { t, dateTime } = await getI18n();
  const { supabase } = await requireStaff();
  const gym = await getMyGym();
  const since = all ? "2000-01-01" : addDays(today(), -60);
  const { data, error: loadError } = await supabase
    .from("leads")
    .select("id, full_name, phone, email, source, message, stage, trial_at, notes, member_id, created_at, referrer:members!leads_referred_by_fkey(full_name)")
    .gte("updated_at", since)
    .order("created_at", { ascending: false });
  if (loadError) {
    return (
      <>
        <PageTitle>Leads</PageTitle>
        <p className="text-sm text-zinc-500">{t("Χρειάζεται πρώτα να τρέξει το νέο SQL.")}</p>
      </>
    );
  }
  const leads = (data ?? []) as unknown as Lead[];
  const form = `${await appUrl()}/lead/${gym.code}`;
  const qr = await QRCode.toString(form, { type: "svg", margin: 1 });
  const src: Record<string, string> = { web: t("Site"), instagram: "Instagram", facebook: "Facebook", referral: t("Σύσταση φίλου"), "walk-in": t("Ήρθε στο γυμναστήριο") };

  return (
    <>
      <PageTitle>{t("Leads και δοκιμαστικό")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />

      <div className="mb-4">
        <AddCard title={t("Νέο lead")}>
          <form action={addLead} className="space-y-3">
            <Field label={t("Ονοματεπώνυμο")} name="full_name" required />
            <Field label={t("Τηλέφωνο")} name="phone" type="tel" />
            <Field label="Email" name="email" type="email" />
            <Field label={t("Σημείωση")} name="notes" />
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
        </AddCard>
      </div>
      {!leads.length && <p className="mb-4 text-sm text-zinc-500 lg:hidden">{t("Κανένα lead ακόμα.")}</p>}
      <div className="grid gap-4 lg:grid-cols-4">
        {COLS.map((col) => {
          const list = leads.filter((l) => l.stage === col.stage);
          return (
            <section key={col.stage} className={`rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-900/50 ${list.length ? "" : "max-lg:hidden"}`}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <span className={`h-2.5 w-2.5 rounded-full ${col.tone}`} /> {t(col.title)} <span className="text-zinc-400">{list.length}</span>
              </h2>
              <ul className="space-y-2">
                {list.map((l) => (
                  <li key={l.id} className="rounded-xl bg-white p-3 text-sm shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
                    <p className="font-medium">{l.full_name}</p>
                    <p className="text-xs text-zinc-500">
                      {l.phone && <a href={`tel:${l.phone}`} className="underline">{l.phone}</a>}
                      {l.phone && l.email && " · "}
                      {l.email && <a href={`mailto:${l.email}`} className="underline">{l.email}</a>}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {src[l.source ?? ""] ?? l.source} · {dateTime(l.created_at)}
                      {l.referrer && ` · ${t("από {name}", { name: l.referrer.full_name })}`}
                    </p>
                    {l.message && <p className="mt-1 rounded-lg bg-zinc-50 px-2 py-1 text-xs dark:bg-zinc-800">{l.message}</p>}
                    {l.trial_at && <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">{t("Δοκιμή: {date}", { date: dateTime(l.trial_at) })}</p>}
                    {l.phone && (
                      <a href={`https://wa.me/${l.phone.replace(/[^\d]/g, "").replace(/^(?!357)(\d{8})$/, "357$1")}`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-emerald-700 underline">WhatsApp</a>
                    )}
                    {(l.stage === "new" || l.stage === "trial") && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-zinc-600 dark:text-zinc-400">{l.stage === "new" ? t("Κλείσε δοκιμή") : t("Άλλαξε ώρα δοκιμής")}</summary>
                        <form action={setTrial.bind(null, l.id)} className="mt-2 flex flex-wrap gap-2">
                          <input type="date" name="day" required defaultValue={today()} className="rounded-lg border px-2 py-1 text-xs dark:bg-zinc-800" />
                          <input type="time" name="time" required defaultValue="18:00" className="rounded-lg border px-2 py-1 text-xs dark:bg-zinc-800" />
                          <button className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-white">{t("Αποθήκευση")}</button>
                        </form>
                      </details>
                    )}
                    <form action={saveNotes.bind(null, l.id)} className="mt-2">
                      <input name="notes" defaultValue={l.notes ?? ""} placeholder={t("Σημείωση")} className="w-full rounded-lg border px-2 py-1 text-xs dark:bg-zinc-800" />
                    </form>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      {l.stage !== "member" && (
                        <form action={makeMember.bind(null, l.id)}><button className="font-semibold text-emerald-700 underline">✓ {t("Έγινε μέλος")}</button></form>
                      )}
                      {l.stage === "member" && l.member_id && <a href={`/members/${l.member_id}`} className="underline">{t("Καρτέλα μέλους")}</a>}
                      {l.stage !== "lost" && l.stage !== "member" && (
                        <form action={setStage.bind(null, l.id, "lost")}><button className="text-zinc-500 underline">{t("Χάθηκε")}</button></form>
                      )}
                      {l.stage === "lost" && (
                        <form action={setStage.bind(null, l.id, "new")}><button className="text-zinc-500 underline">{t("Επαναφορά")}</button></form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {!all && <p className="mt-3 text-xs text-zinc-500"><a href="/leads?all=1" className="underline">{t("Δείξε και παλαιότερα (πάνω από 60 μέρες)")}</a></p>}

      <div className="mt-6 max-w-xl">
        <Card title={t("Φόρμα για site και Instagram")}>
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{t("Βάλε αυτόν τον σύνδεσμο στο bio του Instagram, στο site ή στο Facebook. Όποιος τη συμπληρώνει εμφανίζεται εδώ στα «Νέα».")}</p>
          <p className="mb-3 break-all rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs dark:bg-zinc-800">{form}?src=instagram</p>
          <div className="w-40 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-3 text-xs text-zinc-500">{t("Το μήνυμα μετά τη δοκιμή στέλνεται αυτόματα την επόμενη μέρα. Το κείμενό του αλλάζει στα Μηνύματα.")}</p>
        </Card>
      </div>
    </>
  );
}
