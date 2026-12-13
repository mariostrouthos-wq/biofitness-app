import type { SupabaseClient } from "@supabase/supabase-js";
import { getI18n } from "@/lib/i18n/server";
import { PrintButton } from "@/components/print-button";

export const RECEIPT_SELECT = "id, gym_id, receipt_no, amount, method, provider, paid_on, note, created_at, member_id, members(full_name, email, phone), memberships(starts_on, ends_on, packages(name))";

type Row = {
  id: string; gym_id: string; receipt_no: number; amount: number; method: string; provider: string | null; paid_on: string; note: string | null; member_id: string;
  members: { full_name: string; email: string | null; phone: string | null } | null;
  memberships: { starts_on: string; ends_on: string | null; packages: { name: string } | null } | null;
};

/** Loads what a receipt shows: the payment, the gym details and the balance left (with the given client's permissions). */
export async function loadReceipt(db: SupabaseClient, id: string) {
  const { data } = await db.from("payments").select(RECEIPT_SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const row = data as unknown as Row;
  const [{ data: gym }, { data: dues }] = await Promise.all([
    db.from("gym_settings").select("name, legal_name, address, branch_address, phone, email, vat_no, reg_no, vat_rate, receipt_footer").eq("gym_id", row.gym_id).maybeSingle(),
    db.from("member_dues").select("balance").eq("member_id", row.member_id).maybeSingle(),
  ]);
  return { row, gym, balance: Number(dues?.balance ?? 0) };
}

const methodLabel: Record<string, string> = { cash: "Μετρητά", card: "Κάρτα", bank: "Τράπεζα" };

/** A payment receipt laid out for screen, print and "Save as PDF". */
export async function Receipt({ data, back }: { data: NonNullable<Awaited<ReturnType<typeof loadReceipt>>>; back?: React.ReactNode }) {
  const { t, date, euro } = await getI18n();
  const { row, gym, balance } = data;
  const pkg = row.memberships?.packages?.name;
  // Prices include VAT: split the paid amount into net + VAT (rounded to cents).
  const vatRate = Number(gym?.vat_rate ?? 19);
  const net = Math.round((Number(row.amount) / (1 + vatRate / 100)) * 100) / 100;
  const vat = Math.round((Number(row.amount) - net) * 100) / 100;
  const method = t(methodLabel[row.method] ?? row.method) + (row.provider ? ` (${row.provider === "viva" ? "Viva Wallet" : "Revolut"})` : "");
  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm text-zinc-900 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        {back ?? <span />}
        <PrintButton label={t("🖨️ Εκτύπωση / Αποθήκευση PDF")} />
      </div>
      <div className="rounded-xl border border-zinc-300 p-5 print:border-0">
        <header className="mb-4 border-b-2 border-emerald-600 pb-3">
          <p className="text-lg font-bold text-emerald-700">{gym?.legal_name || gym?.name || "BioFitness"}</p>
          {gym?.legal_name && gym.name && <p className="text-xs font-medium text-zinc-700">{gym.name}</p>}
          {gym?.address && <p className="text-xs text-zinc-600">{gym.address}</p>}
          {gym?.branch_address && gym.branch_address !== gym.address && <p className="text-xs text-zinc-600">{t("Γυμναστήριο")}: {gym.branch_address}</p>}
          {(gym?.phone || gym?.email) && <p className="text-xs text-zinc-600">{[gym?.phone, gym?.email].filter(Boolean).join(" · ")}</p>}
          {(gym?.vat_no || gym?.reg_no) && (
            <p className="text-xs text-zinc-600">
              {[gym?.vat_no && `${t("ΑΦΜ / VAT")}: ${gym.vat_no}`, gym?.reg_no && `${t("ΗΕ")}: ${gym.reg_no}`].filter(Boolean).join(" · ")}
            </p>
          )}
        </header>
        <div className="mb-4 flex items-baseline justify-between">
          <h1 className="text-base font-bold">{t("Τιμολόγιο / Απόδειξη")}</h1>
          <span className="font-mono text-zinc-600">{t("Νο")} {row.receipt_no}</span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-zinc-500">{t("Ημερομηνία")}</dt><dd>{date(row.paid_on)}</dd>
          <dt className="text-zinc-500">{t("Πελάτης")}</dt><dd>{row.members?.full_name}</dd>
          <dt className="text-zinc-500">{t("Περιγραφή")}</dt>
          <dd>{pkg ? t(pkg) : t("Συνδρομή γυμναστηρίου")}{row.memberships?.starts_on && ` · ${date(row.memberships.starts_on)} – ${row.memberships.ends_on ? date(row.memberships.ends_on) : "…"}`}</dd>
          <dt className="text-zinc-500">{t("Τρόπος")}</dt><dd>{method}</dd>
          {row.note && !row.note.startsWith("Online ·") && !row.note.startsWith("GymMaster") && (<><dt className="text-zinc-500">{t("Σημείωση")}</dt><dd>{row.note}</dd></>)}
        </dl>
        <div className="mt-4 space-y-1 border-t border-zinc-200 pt-3">
          {vatRate > 0 && (
            <>
              <div className="flex justify-between text-zinc-600"><span>{t("Καθαρή αξία")}</span><span>{euro(net)}</span></div>
              <div className="flex justify-between text-zinc-600"><span>{t("ΦΠΑ {rate}%", { rate: vatRate })}</span><span>{euro(vat)}</span></div>
            </>
          )}
          <div className="flex items-baseline justify-between">
            <span className="font-semibold">{t("Σύνολο")}</span>
            <span className="text-2xl font-bold">{euro(row.amount)}</span>
          </div>
        </div>
        <p className="mt-1 text-right text-xs text-zinc-500">{balance > 0 ? t("Υπόλοιπο σήμερα: {amount}", { amount: euro(balance) }) : t("Δεν υπάρχει άλλο υπόλοιπο.")}</p>
        {gym?.receipt_footer && <p className="mt-5 text-center text-xs text-zinc-500">{gym.receipt_footer}</p>}
      </div>
    </div>
  );
}
