import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { today } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td, TextArea } from "@/components/ui";
import { MemberForm } from "../member-form";
import { NewProgramForm } from "../../programs/new-program-form";
import { WhatsAppComposer } from "../whatsapp-composer";
import { ProgressPanel } from "./progress-panel";
import { ClientPanel } from "./client-panel";
import { ProgressCharts } from "@/components/progress-charts";
import { BodyComposition } from "@/components/body-composition";
import { TanitaImport } from "@/components/tanita-import";
import { bodyFieldLabels, tanitaImportLabels } from "@/components/tanita-labels";
import { deleteMeasurement } from "@/lib/body-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { BODY_FIELDS } from "@/lib/tanita";
import { appUrl } from "@/lib/app-url";
import { firstName, waDate, waMessage, waNumber, WA_TEMPLATES, type WaLang, type WaTemplate } from "@/lib/whatsapp";
import { getI18n } from "@/lib/i18n/server";
import { HEALTH_FORM_VERSION } from "@/lib/health-form";
import { gymKeys, providers } from "@/lib/pay";
import { PayLink } from "./pay-link";
import { FamilyCard } from "./family-card";
import { getMyGym, nutritionOn } from "@/lib/gym";
import {
  addMeasurement,
  addMembership,
  addPayment,
  assignProgram,
  checkIn,
  deletePayment,
  inviteMember,
  sendPayLink,
  sendReceipt,
  sendStaffMessage,
  updateMember,
} from "../actions";

const methodLabel = { cash: "Μετρητά", card: "Κάρτα", bank: "Τράπεζα" } as const;

export default async function MemberPage({ params, searchParams }: PageProps<"/members/[id]">) {
  const { t, locale, date, dateTime, euro } = await getI18n();
  const { id } = await params;
  const { error, checkedin, saved, invited, receipt, paylink } = await searchParams;
  const { supabase, profile } = await requireStaff();

  const { data: member } = await supabase.from("members").select("*").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [health, trainers, packages, memberships, payments, balance, visits, measurements, programs, templates, locations, workouts, chat, waReplies] = await Promise.all([
    supabase.from("health_declarations").select("form_version, has_risk, signed_at").eq("member_id", id).order("signed_at", { ascending: false }).limit(1),
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]),
    supabase.from("packages").select("id, name, price").eq("active", true).order("name"),
    supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, price, packages(name)").eq("member_id", id).order("starts_on", { ascending: false }),
    supabase.from("payments").select("id, amount, method, provider, paid_on, note, receipt_no, membership_id").eq("member_id", id).order("paid_on", { ascending: false }).order("receipt_no", { ascending: false }),
    supabase.from("member_dues").select("balance, due_now").eq("member_id", id).maybeSingle(),
    supabase.from("attendance").select("id, checked_in_at").eq("member_id", id).order("checked_in_at", { ascending: false }).limit(10),
    supabase.from("measurements").select("*").eq("member_id", id).order("measured_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("programs").select("id, name, created_at").eq("member_id", id).order("created_at", { ascending: false }),
    supabase.from("programs").select("id, name, goal").eq("is_template", true).order("name").range(0, 4999),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
    supabase.from("workout_sessions").select("id, title, performed_on, note, workout_logs(id)").eq("member_id", id).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(8),
    supabase.from("messages").select("id, sender_id, body, created_at").eq("member_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("whatsapp_inbound").select("id, body, received_at").eq("member_id", id).order("received_at", { ascending: false }).limit(5),
  ]);
  const healthRow = health.data?.[0];
  const fieldNames = Object.fromEntries(Object.entries(bodyFieldLabels(t)).map(([k, v]) => [k, v.name])) as Record<(typeof BODY_FIELDS)[number], string>;
  const [installments, msDues] = await Promise.all([
    supabase.from("installments").select("id, membership_id, due_on, amount").eq("member_id", id).order("due_on"),
    supabase.from("membership_dues").select("membership_id, price, paid").eq("member_id", id),
  ]);
  const paidBy = new Map((msDues.data ?? []).map((d) => [d.membership_id as string, Number(d.paid)]));
  // Oldest membership that is not fully paid: new payments go there by default.
  const openMembership = [...(memberships.data ?? [])].reverse().find((m) => (paidBy.get(m.id) ?? 0) < Number(m.price));
  const dueNow = Number(balance.data?.due_now ?? 0);
  const channelLabel: Record<string, string> = { email: "email", telegram: "Telegram", viber: "Viber" };

  const owed = Number(balance.data?.balance ?? 0);
  const current = memberships.data?.find((m) => !m.ends_on || m.ends_on >= today());

  // WhatsApp: ready-made messages filled in with this member's details
  const waNum = waNumber(member.phone);
  const lastMembership = current ?? memberships.data?.[0];
  const lastPackage = (lastMembership?.packages as unknown as { name: string } | null)?.name;
  const baseUrl = await appUrl();
  const waVars = {
    name: firstName(member.full_name),
    payLink: `${baseUrl}/pay/${member.pay_token}`,
    package: lastPackage,
    endDate: waDate(lastMembership?.ends_on),
    balance: euro(owed),
    appUrl: baseUrl,
    email: member.email,
    gym: (await getMyGym()).name,
  };
  const waLabels: Record<WaTemplate, string> = {
    free: t("Ελεύθερο μήνυμα"),
    expiring: t("Λήξη συνδρομής"),
    expired: t("Η συνδρομή έληξε"),
    balance: t("Υπενθύμιση οφειλής"),
    program: t("Νέο πρόγραμμα έτοιμο"),
    invite: t("Πρόσκληση στην εφαρμογή"),
    missed: t("Μας έλειψες"),
    birthday: t("Χρόνια πολλά"),
  };
  const waMessages = Object.fromEntries(
    (["el", "en"] as WaLang[]).map((l) => [l, Object.fromEntries(WA_TEMPLATES.map((k) => [k, waMessage(k, l, waVars)]))]),
  ) as Record<WaLang, Record<WaTemplate, string>>;
  const waInitial: WaTemplate = owed > 0 ? "balance" : !current && lastMembership ? "expired" : "free";

  return (
    <>
      <PageTitle
        action={
          <form action={checkIn.bind(null, id)}>
            <Button type="submit">{t("✓ Check-in τώρα")}</Button>
          </form>
        }
      >
        {member.full_name}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {checkedin && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Καταγράφηκε η παρουσία.")}</p>}
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Αποθηκεύτηκε.")}</p>}
      {typeof receipt === "string" && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Η απόδειξη μπήκε για αποστολή ({channel}).", { channel: channelLabel[receipt] ?? receipt })}</p>}
      {typeof paylink === "string" && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Ο σύνδεσμος πληρωμής μπήκε για αποστολή ({channel}).", { channel: channelLabel[paylink] ?? paylink })}</p>}
      {invited && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Η πρόσκληση στάλθηκε στο {email}.", { email: member.email })}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
        <span>📱 {member.profile_id ? t("Έχει λογαριασμό στην εφαρμογή.") : t("Δεν έχει μπει ακόμα στην εφαρμογή.")}</span>
        {member.email ? (
          <form action={inviteMember.bind(null, id)}>
            <button className="font-medium text-emerald-700 underline dark:text-emerald-400">
              {member.profile_id ? t("Αποστολή νέου κωδικού εισόδου") : t("Αποστολή πρόσκλησης στο {email}", { email: member.email })}
            </button>
          </form>
        ) : (
          <span className="text-zinc-500">{t("Προσθέστε email για να του στείλετε πρόσκληση.")}</span>
        )}
      </div>

      {!health.error && (
        <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm ${healthRow?.form_version === HEALTH_FORM_VERSION ? (healthRow.has_risk ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900") : "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"}`}>
          <span>
            📋 {healthRow?.form_version === HEALTH_FORM_VERSION
              ? (healthRow.has_risk ? "⚠️ " : "") + t("Κάρτα υγείας υπογεγραμμένη στις {date}", { date: dateTime(healthRow.signed_at) })
              : healthRow ? t("Η κάρτα υγείας χρειάζεται νέα υπογραφή (άλλαξε η φόρμα).") : t("Δεν έχει υπογράψει ακόμα κάρτα υγείας.")}
          </span>
          {healthRow && <Link href={`/members/${id}/health`} className="font-medium underline">{t("Προβολή")}</Link>}
        </div>
      )}

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card title={t("Συνδρομή")}>
          {current ? (
            <p>
              {(current.packages as unknown as { name: string } | null)?.name}
              <br />
              <span className="text-sm text-zinc-500">
                {current.ends_on ? t("Λήγει {date}", { date: date(current.ends_on) }) : t("Χωρίς λήξη")}
                {current.sessions_left != null && " · " + t("{n} συνεδρίες", { n: current.sessions_left })}
              </span>
            </p>
          ) : (
            <p className="text-red-600">{t("Χωρίς ενεργή συνδρομή")}</p>
          )}
        </Card>
        <Card title={t("Υπόλοιπο")}>
          <p className={`text-2xl font-semibold ${owed > 0 ? "text-red-600" : "text-emerald-600"}`}>{euro(owed)}</p>
          {owed > 0 && dueNow < owed && <p className="text-xs text-zinc-500">{t("Ληξιπρόθεσμο τώρα: {amount}", { amount: euro(dueNow) })}</p>}
        </Card>
        <Card title={t("Τελευταία παρουσία")}>
          <p>{dateTime(visits.data?.[0]?.checked_in_at)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Συνδρομές")}>
          <form action={addMembership.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-5 sm:items-end">
            <Select label={t("Πακέτο")} name="package_id" required>
              {packages.data?.map((p) => <option key={p.id} value={p.id}>{p.name} · {euro(p.price)}</option>)}
            </Select>
            <Field label={t("Έναρξη")} name="starts_on" type="date" defaultValue={today()} />
            <Field label={t("Τιμή (κενό = του πακέτου)")} name="price" inputMode="decimal" />
            <Select label={t("Πληρωμή")} name="installments" defaultValue="1">
              <option value="1">{t("Εφάπαξ")}</option>
              {[2, 3, 4, 6, 12].map((n) => <option key={n} value={n}>{t("{n} μηνιαίες δόσεις", { n })}</option>)}
            </Select>
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
          {!packages.data?.length && <p className="mb-2 text-sm text-zinc-500">{t("Φτιάξτε πρώτα πακέτα στη σελίδα")} <Link className="underline" href="/packages">{t("Πακέτα")}</Link>.</p>}
          <Table head={[t("Πακέτο"), t("Από"), t("Έως"), t("Συνεδρίες"), t("Τιμή"), t("Πληρώθηκαν")]} empty={!memberships.data?.length}>
            {memberships.data?.map((m) => (
              <tr key={m.id}>
                <Td>{(m.packages as unknown as { name: string } | null)?.name}</Td>
                <Td>{date(m.starts_on)}</Td>
                <Td>{date(m.ends_on)}</Td>
                <Td>{m.sessions_left ?? "—"}</Td>
                <Td>{euro(m.price)}</Td>
                <Td>{euro(paidBy.get(m.id) ?? 0)}</Td>
              </tr>
            ))}
          </Table>
          {!!installments.data?.length && (
            <div className="mt-4">
              <p className="mb-1 text-sm font-medium">{t("Δόσεις")}</p>
              <ul className="space-y-1 text-sm">
                {(() => {
                  // An installment is paid once the membership's payments reach the sum up to it.
                  const running = new Map<string, number>();
                  return installments.data.map((i) => {
                    const upTo = (running.get(i.membership_id) ?? 0) + Number(i.amount);
                    running.set(i.membership_id, upTo);
                    const isPaid = (paidBy.get(i.membership_id) ?? 0) >= upTo - 0.005;
                    const late = !isPaid && i.due_on <= today();
                    return (
                      <li key={i.id} className="flex justify-between gap-2">
                        <span>{date(i.due_on)} · {euro(i.amount)}</span>
                        <span className={isPaid ? "text-emerald-600" : late ? "font-medium text-red-600" : "text-zinc-500"}>
                          {isPaid ? t("✓ Πληρώθηκε") : late ? t("Ληξιπρόθεσμη") : t("Επόμενη")}
                        </span>
                      </li>
                    );
                  });
                })()}
              </ul>
            </div>
          )}
        </Card>

        <Card title={t("Πληρωμές")}>
          <form action={addPayment.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-4 sm:items-end">
            <Field label={t("Ποσό (€)")} name="amount" inputMode="decimal" required defaultValue={dueNow > 0 ? dueNow.toFixed(2) : owed > 0 ? owed.toFixed(2) : ""} />
            <Select label={t("Τρόπος")} name="method">
              <option value="cash">{t("Μετρητά")}</option>
              <option value="card">{t("Κάρτα")}</option>
              <option value="bank">{t("Τράπεζα")}</option>
            </Select>
            <Field label={t("Ημερομηνία")} name="paid_on" type="date" defaultValue={today()} />
            <Button type="submit">{t("Καταχώριση")}</Button>
            {!!memberships.data?.length && (
              <div className="sm:col-span-2">
                <Select label={t("Για τη συνδρομή")} name="membership_id" defaultValue={openMembership?.id ?? ""}>
                  <option value="">—</option>
                  {memberships.data.map((m) => (
                    <option key={m.id} value={m.id}>{(m.packages as unknown as { name: string } | null)?.name} · {date(m.starts_on)}</option>
                  ))}
                </Select>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="send_receipt" defaultChecked={!!(member.email || member.telegram_chat_id || member.viber_user_id)} className="accent-emerald-600" />
              {t("Αποστολή απόδειξης στο μέλος")}
            </label>
          </form>
          <Table head={[t("Νο"), t("Ημερομηνία"), t("Ποσό"), t("Τρόπος"), ""]} empty={!payments.data?.length}>
            {payments.data?.map((p) => (
              <tr key={p.id}>
                <Td><Link href={`/print/receipt/${p.id}`} className="text-emerald-700 underline dark:text-emerald-400">🧾 {p.receipt_no}</Link></Td>
                <Td>{date(p.paid_on)}</Td>
                <Td>{euro(p.amount)}</Td>
                <Td>{t(methodLabel[p.method as keyof typeof methodLabel])}{p.provider && <span className="text-xs text-zinc-500"> · {t("online")}</span>}</Td>
                <Td className="whitespace-nowrap">
                  <form action={sendReceipt.bind(null, id, p.id)} className="inline">
                    <button className="mr-3 text-xs text-emerald-700 underline dark:text-emerald-400">{t("Αποστολή")}</button>
                  </form>
                  {profile.role === "admin" && (
                    <form action={deletePayment.bind(null, id, p.id)} className="inline">
                      <button className="text-xs text-red-600 underline">{t("Διαγραφή")}</button>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
          <PayLink
            url={waVars.payLink}
            owed={owed}
            dueNow={dueNow}
            phone={waNum}
            firstName={firstName(member.full_name)}
            online={providers(await gymKeys(profile.gym_id ?? null)).length > 0}
            send={sendPayLink.bind(null, id)}
          />
        </Card>

        <Card title={t("Προγράμματα προπόνησης")}>
          <Link
            href={`/members/${id}/generate`}
            className="mb-4 flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {t("⚡ Δημιουργία από το προφίλ")}
          </Link>
          {nutritionOn(await getMyGym()) && (
            <Link href={`/members/${id}/nutrition`} className="mb-4 block text-center text-sm font-medium text-emerald-700 underline dark:text-emerald-400">
              🥗 {t("Διατροφή")}
            </Link>
          )}
          <form action={assignProgram.bind(null, id)} className="mb-4 flex flex-wrap items-end gap-2">
            <div className="flex-1">
              <Select label={t("Ανάθεση από πρότυπο")} name="program_id" required>
                {/* 1,000+ ready-made programs: grouped by goal so the list stays usable. */}
                {Object.entries(Object.groupBy(templates.data ?? [], (p) => p.goal ?? ""))
                  .sort(([a], [b]) => (a ? t(a) : "~").localeCompare(b ? t(b) : "~"))
                  .map(([g, list]) => (
                    <optgroup key={g} label={g ? t(g) : t("Άλλα")}>
                      {list?.map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}
                    </optgroup>
                  ))}
              </Select>
            </div>
            <Button type="submit">{t("Ανάθεση")}</Button>
          </form>
          <details className="mb-4 rounded-lg border border-emerald-200 p-3 dark:border-emerald-900">
            <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("+ Νέο πρόγραμμα από την αρχή για αυτό το μέλος")}</summary>
            <div className="mt-3"><NewProgramForm memberId={id} /></div>
          </details>
          <ul className="space-y-1 text-sm">
            {programs.data?.map((p) => (
              <li key={p.id}><Link className="underline" href={`/programs/${p.id}`}>{t(p.name)}</Link> <span className="text-zinc-500">· {date(p.created_at)}</span></li>
            ))}
            {!programs.data?.length && <li className="text-zinc-500">{t("Δεν έχει ανατεθεί πρόγραμμα.")}</li>}
          </ul>
        </Card>

        <ProgressPanel supabase={supabase} memberId={id} />

        <ClientPanel supabase={supabase} memberId={id} />

        <ProgressCharts supabase={supabase} memberId={id} noWeight card="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900" />

        <BodyComposition supabase={supabase} memberId={id} card="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900" />

        <Card title={t("Μετρήσεις")}>
          <details className="mb-4 rounded-lg border border-sky-200 bg-sky-50/50 p-3 dark:border-sky-900 dark:bg-sky-950/30">
            <summary className="cursor-pointer text-sm font-medium">📲 {t("Εισαγωγή από Tanita (MyTANITA / ζυγαριά)")}</summary>
            <div className="mt-3">
              <TanitaImport mode={{ kind: "member", memberId: id }} labels={tanitaImportLabels(t)} fieldNames={fieldNames} locale={locale} />
            </div>
          </details>
          <form action={addMeasurement.bind(null, id)} className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:items-end">
            <Field label={t("Ημερομηνία")} name="measured_on" type="date" defaultValue={today()} />
            <Field label={t("Βάρος (kg)")} name="weight_kg" inputMode="decimal" />
            <Field label={t("Λίπος (%)")} name="body_fat_pct" inputMode="decimal" />
            <Field label={t("Μυϊκή μάζα (kg)")} name="muscle_mass_kg" inputMode="decimal" />
            <Field label={t("Σπλαχνικό λίπος")} name="visceral_fat" inputMode="decimal" />
            <Field label={t("Μεταβολική ηλικία")} name="metabolic_age" inputMode="numeric" />
            <Field label={t("Νερό σώματος (%)")} name="body_water_pct" inputMode="decimal" />
            <Field label={t("Μέση (cm)")} name="waist_cm" inputMode="decimal" />
            <Field label={t("Στήθος (cm)")} name="chest_cm" inputMode="decimal" />
            <Field label={t("Γοφοί (cm)")} name="hips_cm" inputMode="decimal" />
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
          <Table head={[t("Ημερομηνία"), t("Βάρος"), t("Λίπος"), t("Μυϊκή μάζα"), t("Σπλαχνικό"), t("Μέση"), t("Στήθος"), t("Γοφοί"), ""]} empty={!measurements.data?.length}>
            {measurements.data?.map((m) => (
              <tr key={m.id}>
                <Td>{date(m.measured_on)}{m.source === "tanita" && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800 dark:bg-sky-900 dark:text-sky-200">Tanita</span>}</Td>
                <Td>{m.weight_kg ?? "—"}</Td>
                <Td>{m.body_fat_pct ?? "—"}</Td>
                <Td>{m.muscle_mass_kg ?? "—"}</Td>
                <Td>{m.visceral_fat ?? "—"}</Td>
                <Td>{m.waist_cm ?? "—"}</Td>
                <Td>{m.chest_cm ?? "—"}</Td>
                <Td>{m.hips_cm ?? "—"}</Td>
                <Td>
                  <form action={deleteMeasurement.bind(null, m.id, `/members/${id}`)}>
                    <ConfirmButton message={t("Διαγραφή αυτής της μέτρησης;")} className="text-xs text-zinc-400 hover:text-red-600" aria-label={t("Διαγραφή")} title={t("Διαγραφή")}>✕</ConfirmButton>
                  </form>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card title={t("Προπονήσεις στην εφαρμογή")}>
          <ul className="space-y-1 text-sm">
            {workouts.data?.map((w) => (
              <li key={w.id}>
                <span className="font-medium">{w.title ?? t("Προπόνηση")}</span>{" "}
                <span className="text-zinc-500">· {date(w.performed_on)} · {t("{n} σετ", { n: (w.workout_logs as unknown[]).length })}</span>
                {w.note && <p className="text-zinc-600 italic dark:text-zinc-400">“{w.note}”</p>}
              </li>
            ))}
            {!workouts.data?.length && <li className="text-zinc-500">{t("Δεν έχει καταγράψει προπόνηση ακόμα.")}</li>}
          </ul>
        </Card>

        <Card title={<span className="flex items-center gap-2">WhatsApp {waNum && <span className="text-sm font-normal text-zinc-500">+{waNum}</span>}</span>}>
          {waNum ? (
            <WhatsAppComposer
              number={waNum}
              initial={waInitial}
              messages={waMessages}
              options={WA_TEMPLATES.map((k) => ({ value: k, label: waLabels[k] }))}
              labels={{
                template: t("Έτοιμο μήνυμα"),
                text: t("Κείμενο (μπορείτε να το αλλάξετε)"),
                open: t("Άνοιγμα στο WhatsApp"),
                hint: t("Ανοίγει το WhatsApp με το μήνυμα γραμμένο. Πατάτε Αποστολή εκεί."),
              }}
            />
          ) : (
            <p className="text-sm text-zinc-500">{t("Προσθέστε κινητό τηλέφωνο (με +357) για να του στείλετε WhatsApp.")}</p>
          )}
          {!!waReplies.data?.length && (
            <div className="mt-4 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
              <p className="mb-1 text-zinc-500">{t("Απαντήσεις του στα αυτόματα μηνύματα")}</p>
              <ul className="space-y-1">
                {waReplies.data.map((r) => (
                  <li key={r.id}><span className="text-xs text-zinc-500">{dateTime(r.received_at)}</span> · <span className="whitespace-pre-line">{r.body}</span></li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <div id="chat">
          <Card title={t("Μηνύματα με το μέλος")}>
            <ul className="mb-3 max-h-80 space-y-2 overflow-auto text-sm">
              {[...(chat.data ?? [])].reverse().map((m) => {
                const fromMember = m.sender_id === member.profile_id;
                return (
                  <li key={m.id} className={`flex ${fromMember ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[85%] rounded-xl px-3 py-1.5 ${fromMember ? "bg-zinc-100 dark:bg-zinc-800" : "bg-emerald-600 text-white"}`}>
                      <p className="whitespace-pre-line">{m.body}</p>
                      <p className={`text-[10px] ${fromMember ? "text-zinc-500" : "text-emerald-100"}`}>{dateTime(m.created_at)}</p>
                    </div>
                  </li>
                );
              })}
              {!chat.data?.length && <li className="text-zinc-500">{t("Δεν υπάρχουν μηνύματα ακόμα.")}</li>}
            </ul>
            <form action={sendStaffMessage.bind(null, id)} className="flex items-end gap-2">
              <div className="flex-1"><TextArea label={t("Νέο μήνυμα")} name="body" rows={2} required /></div>
              <Button type="submit">{t("Αποστολή")}</Button>
            </form>
          </Card>
        </div>

        {"referral_code" in member && (
          <div className="lg:col-span-2">
            <FamilyCard member={member as unknown as Parameters<typeof FamilyCard>[0]["member"]} />
          </div>
        )}

        <div className="lg:col-span-2">
          <Card title={t("Στοιχεία μέλους")}>
            <MemberForm action={updateMember.bind(null, id)} trainers={trainers.data ?? []} locations={locations.data ?? []} member={member} />
          </Card>
        </div>
      </div>
    </>
  );
}
