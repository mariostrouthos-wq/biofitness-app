import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { gymKeys, providers, settlePending } from "@/lib/pay";
import { Button, Card, ErrorNote, Field, PageTitle, Table, Td } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { today } from "@/lib/format";
import { StatusBoard, validMonth, validStatus } from "./status-board";

async function saveGym(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  if (!name) fail("/payments", "Το όνομα είναι υποχρεωτικό.");
  const { error } = await supabase.from("gym_settings").update({
    name, legal_name: str(fd, "legal_name"), address: str(fd, "address"), branch_address: str(fd, "branch_address"),
    phone: str(fd, "phone"), email: str(fd, "email"), vat_no: str(fd, "vat_no"), reg_no: str(fd, "reg_no"),
    vat_rate: Math.min(99, Math.max(0, Number(str(fd, "vat_rate")?.replace(",", ".") ?? 5) || 0)),
    receipt_footer: str(fd, "receipt_footer"), updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) fail("/payments", dbMessage(error));
  revalidatePath("/payments");
  redirect("/payments?saved=1");
}

const methodLabel: Record<string, string> = { cash: "Μετρητά", card: "Κάρτα", bank: "Τράπεζα" };

/** Payments overview: who owes now, the latest payments with receipts, online payments, receipt details. */
export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  const { t, date, dateTime, euro } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const { error, saved, pm, ps, pt, sent } = await searchParams;
  const now = today();
  const trainerFilter = typeof pt === "string" && /^[0-9a-f-]{36}$/.test(pt) ? pt : "all";
  await settlePending({ gymId: profile.gym_id ?? null, limit: 20 }).catch(() => 0);
  const [dues, recent, online, gym] = await Promise.all([
    supabase.from("member_dues").select("member_id, balance, due_now, members(full_name, status)").gt("due_now", 0).order("due_now", { ascending: false }).limit(100),
    supabase.from("payments").select("id, receipt_no, amount, method, provider, paid_on, members(id, full_name)").order("receipt_no", { ascending: false }).limit(30),
    supabase.from("online_payments").select("id, amount, provider, status, created_at, members(id, full_name)").order("created_at", { ascending: false }).limit(20),
    supabase.from("gym_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  const active = providers(await gymKeys(profile.gym_id ?? null));
  const totalDue = (dues.data ?? []).reduce((s, d) => s + Number(d.due_now), 0);
  type M = { id?: string; full_name: string; status?: string } | null;

  return (
    <>
      <PageTitle>{t("Πληρωμές")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Αποθηκεύτηκε.")}</p>}
      {typeof sent === "string" && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Ο σύνδεσμος πληρωμής στάλθηκε ({channel}).", { channel: sent })}</p>}

      <StatusBoard supabase={supabase} month={validMonth(pm, now)} status={validStatus(ps)} trainer={trainerFilter} meId={profile.id} today={now} />

      <div className="mb-4 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
        💳 {active.length
          ? t("Online πληρωμή ενεργή με: {list}", { list: active.map((p) => (p === "viva" ? "Viva Wallet" : "Revolut")).join(", ") })
          : t("Η online πληρωμή δεν είναι ακόμα ενεργή: λείπουν τα κλειδιά Viva / Revolut στο Vercel.")}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Ληξιπρόθεσμες οφειλές ({amount})", { amount: euro(totalDue) })}>
          <Table head={[t("Μέλος"), t("Ληξιπρόθεσμο"), t("Όλο το υπόλοιπο")]} empty={!dues.data?.length}>
            {dues.data?.map((d) => (
              <tr key={d.member_id}>
                <Td><Link href={`/members/${d.member_id}`} className="underline">{(d.members as unknown as M)?.full_name}</Link></Td>
                <Td><span className="font-medium text-red-600">{euro(d.due_now)}</span></Td>
                <Td>{euro(d.balance)}</Td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 text-xs text-zinc-500">{t("Για αυτόματες υπενθυμίσεις, φτιάξτε κανόνα «Οφειλή» στους Κανόνες μηνυμάτων. Στο κείμενο γράψτε {{due}} για το ποσό και {{pay_link}} για τον σύνδεσμο πληρωμής.")}</p>
        </Card>

        <Card title={t("Τελευταίες πληρωμές")}>
          <Table head={[t("Νο"), t("Ημερομηνία"), t("Μέλος"), t("Ποσό"), t("Τρόπος")]} empty={!recent.data?.length}>
            {recent.data?.map((p) => {
              const m = p.members as unknown as M;
              return (
                <tr key={p.id}>
                  <Td><Link href={`/print/receipt/${p.id}`} className="text-emerald-700 underline dark:text-emerald-400">🧾 {p.receipt_no}</Link></Td>
                  <Td>{date(p.paid_on)}</Td>
                  <Td>{m?.id ? <Link href={`/members/${m.id}`} className="underline">{m.full_name}</Link> : "—"}</Td>
                  <Td>{euro(p.amount)}</Td>
                  <Td>{t(methodLabel[p.method] ?? p.method)}{p.provider && <span className="text-xs text-zinc-500"> · {p.provider === "viva" ? "Viva" : "Revolut"}</span>}</Td>
                </tr>
              );
            })}
          </Table>
        </Card>

        <Card title={t("Online πληρωμές")}>
          <Table head={[t("Πότε"), t("Μέλος"), t("Ποσό"), t("Πάροχος"), t("Κατάσταση")]} empty={!online.data?.length}>
            {online.data?.map((o) => {
              const m = o.members as unknown as M;
              return (
                <tr key={o.id}>
                  <Td>{dateTime(o.created_at)}</Td>
                  <Td>{m?.id ? <Link href={`/members/${m.id}`} className="underline">{m.full_name}</Link> : "—"}</Td>
                  <Td>{euro(o.amount)}</Td>
                  <Td>{o.provider === "viva" ? "Viva Wallet" : "Revolut"}</Td>
                  <Td>{o.status === "paid" ? <span className="text-emerald-600">{t("✓ Πληρώθηκε")}</span> : o.status === "failed" ? t("Απέτυχε") : <span className="text-zinc-500">{t("Δεν ολοκληρώθηκε")}</span>}</Td>
                </tr>
              );
            })}
          </Table>
        </Card>

        <Card title={t("Στοιχεία στο τιμολόγιο")}>
          {profile.role === "admin" ? (
            <form action={saveGym} className="grid gap-2 sm:grid-cols-2">
              <Field label={t("Επωνυμία εταιρείας")} name="legal_name" defaultValue={gym.data?.legal_name ?? ""} />
              <Field label={t("Εμπορική ονομασία")} name="name" defaultValue={gym.data?.name ?? "BioFitness"} required />
              <Field label={t("Διεύθυνση έδρας")} name="address" defaultValue={gym.data?.address ?? ""} />
              <Field label={t("Διεύθυνση γυμναστηρίου")} name="branch_address" defaultValue={gym.data?.branch_address ?? ""} />
              <Field label={t("Τηλέφωνο")} name="phone" defaultValue={gym.data?.phone ?? ""} />
              <Field label="Email" name="email" type="email" defaultValue={gym.data?.email ?? ""} />
              <Field label={t("ΑΦΜ / VAT")} name="vat_no" defaultValue={gym.data?.vat_no ?? ""} />
              <Field label={t("Αριθμός εγγραφής (ΗΕ)")} name="reg_no" defaultValue={gym.data?.reg_no ?? ""} />
              <Field label={t("ΦΠΑ % (μέσα στις τιμές)")} name="vat_rate" inputMode="decimal" defaultValue={String(gym.data?.vat_rate ?? 5)} />
              <Field label={t("Κείμενο στο τέλος")} name="receipt_footer" defaultValue={gym.data?.receipt_footer ?? ""} />
              <div className="sm:col-span-2"><Button type="submit">{t("Αποθήκευση")}</Button></div>
            </form>
          ) : (
            <p className="text-sm text-zinc-500">{gym.data?.name} · {gym.data?.address}</p>
          )}
        </Card>
      </div>
    </>
  );
}
