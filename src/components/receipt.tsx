import type { SupabaseClient } from "@supabase/supabase-js";
import { getI18n } from "@/lib/i18n/server";
import { PrintButton } from "@/components/print-button";

export const RECEIPT_SELECT = "id, receipt_no, amount, method, provider, paid_on, note, created_at, member_id, members(full_name, email, phone), memberships(starts_on, ends_on, packages(name))";

type Row = {
  id: string; receipt_no: number; amount: number; method: string; provider: string | null; paid_on: string; note: string | null; member_id: string;
  members: { full_name: string; email: string | null; phone: string | null } | null;
  memberships: { starts_on: string; ends_on: string | null; packages: { name: string } | null } | null;
};

/** Loads what a receipt shows: the payment, the gym details and the balance left (with the given client's permissions). */
export async function loadReceipt(db: SupabaseClient, id: string) {
  const { data } = await db.from("payments").select(RECEIPT_SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const row = data as unknown as Row;
  const [{ data: gym }, { data: dues }] = await Promise.all([
    db.from("gym_settings").select("name, address, phone, email, vat_no, receipt_footer").eq("id", 1).maybeSingle(),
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
  const method = t(methodLabel[row.method] ?? row.method) + (row.provider ? ` (${row.provider === "viva" ? "Viva Wallet" : "Revolut"})` : "");
  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm text-zinc-900 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        {back ?? <span />}
        <PrintButton label={t("🖨️ Εκτύπωση / Αποθήκευση PDF")} />
      </div>
      <div className="rounded-xl border border-zinc-300 p-5 print:border-0">
        <header className="mb-4 border-b-2 border-emerald-600 pb-3">
          <p className="text-lg font-bold text-emerald-700">{gym?.name ?? "BioFitness"}</p>
          {gym?.address && <p className="text-xs text-zinc-600">{gym.address}</p>}
          {(gym?.phone || gym?.email) && <p className="text-xs text-zinc-600">{[gym?.phone, gym?.email].filter(Boolean).join(" · ")}</p>}
          {gym?.vat_no && <p className="text-xs text-zinc-600">{t("ΑΦΜ / VAT")}: {gym.vat_no}</p>}
        </header>
        <div className="mb-4 flex items-baseline justify-between">
          <h1 className="text-base font-bold">{t("Απόδειξη είσπραξης")}</h1>
          <span className="font-mono text-zinc-600">{t("Νο")} {row.receipt_no}</span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-zinc-500">{t("Ημερομηνία")}</dt><dd>{date(row.paid_on)}</dd>
          <dt className="text-zinc-500">{t("Μέλος")}</dt><dd>{row.members?.full_name}</dd>
          {pkg && (<><dt className="text-zinc-500">{t("Για")}</dt><dd>{t(pkg)}{row.memberships?.starts_on && ` · ${date(row.memberships.starts_on)} – ${row.memberships.ends_on ? date(row.memberships.ends_on) : "…"}`}</dd></>)}
          <dt className="text-zinc-500">{t("Τρόπος")}</dt><dd>{method}</dd>
          {row.note && !row.note.startsWith("Online ·") && (<><dt className="text-zinc-500">{t("Σημείωση")}</dt><dd>{row.note}</dd></>)}
        </dl>
        <div className="mt-4 flex items-baseline justify-between border-t border-zinc-200 pt-3">
          <span className="font-semibold">{t("Ποσό")}</span>
          <span className="text-2xl font-bold">{euro(row.amount)}</span>
        </div>
        <p className="mt-1 text-right text-xs text-zinc-500">{balance > 0 ? t("Υπόλοιπο σήμερα: {amount}", { amount: euro(balance) }) : t("Δεν υπάρχει άλλο υπόλοιπο.")}</p>
        {gym?.receipt_footer && <p className="mt-5 text-center text-xs text-zinc-500">{gym.receipt_footer}</p>}
      </div>
    </div>
  );
}
