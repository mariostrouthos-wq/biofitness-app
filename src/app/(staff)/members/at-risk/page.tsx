import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { getMyGym } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { ErrorNote, PageTitle } from "@/components/ui";
import { sendWinBack } from "./actions";

type Row = {
  member_id: string; full_name: string; phone: string | null; email: string | null; last_visit: string | null;
  days_away: number | null; visits_28: number; visits_prev_28: number; ends_on: string | null; reason: "never" | "away" | "dropping";
};

/** Members with a valid membership who stopped coming (12+ days) or come half as often as before. */
export default async function AtRiskPage({ searchParams }: PageProps<"/members/at-risk">) {
  const { error, sent } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase } = await requireStaff();
  const gym = await getMyGym();
  const { data, error: loadError } = await supabase.rpc("members_at_risk", { p_days: 12 });
  if (loadError) {
    return (
      <>
        <PageTitle>{t("Μέλη σε κίνδυνο")}</PageTitle>
        <p className="text-sm text-zinc-500">{t("Χρειάζεται πρώτα να τρέξει το νέο SQL.")}</p>
      </>
    );
  }
  const rows = (data ?? []) as Row[];
  const text = t("Γεια σου {{first_name}}! Σου έχουμε λείψει στο {gym}. Έλα αυτή την εβδομάδα, σε περιμένουμε! Αν θέλεις αλλαγή στο πρόγραμμα, πες μας.", { gym: gym.name });
  const why = (r: Row) =>
    r.reason === "never" ? t("Δεν έχει έρθει ποτέ")
    : r.reason === "away" ? t("{n} μέρες χωρίς επίσκεψη", { n: r.days_away ?? 0 })
    : t("{a} επισκέψεις τον τελευταίο μήνα (πριν: {b})", { a: r.visits_28, b: r.visits_prev_28 });

  return (
    <>
      <PageTitle>{t("Μέλη σε κίνδυνο")}</PageTitle>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">{t("Έχουν ενεργή συνδρομή αλλά δεν έρχονται 12+ μέρες, ή έρχονται στο μισό από πριν. Ένα μήνυμα τώρα φέρνει πίσω πολλούς.")}</p>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof sent === "string" && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Μπήκαν στην ουρά {n} μηνύματα.", { n: sent })}</p>}

      {rows.length > 0 && (
        <form action={sendWinBack.bind(null, rows.map((r) => r.member_id))} className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <label className="mb-1 block text-sm font-medium">{t("Μήνυμα επιστροφής")}</label>
          <textarea name="text" defaultValue={text} rows={3} className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-zinc-800" />
          <p className="mt-1 text-xs text-zinc-500">{t("Το {{first_name}} γίνεται το μικρό όνομα του μέλους. Πηγαίνει από το κανάλι που προτιμά (email, Telegram, Viber). Το πολύ ένα την εβδομάδα στο ίδιο άτομο.")}</p>
          <button className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">{t("Στείλε σε όλους ({n})", { n: rows.length })}</button>
        </form>
      )}

      {!rows.length && <p className="rounded-2xl bg-white p-4 text-sm text-zinc-500 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">{t("Κανένα μέλος σε κίνδυνο. Μπράβο!")}</p>}
      <ul className="divide-y divide-zinc-200 rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/70 dark:divide-zinc-800 dark:bg-zinc-900 dark:ring-zinc-800">
        {rows.map((r) => (
          <li key={r.member_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div>
              <Link href={`/members/${r.member_id}`} className="font-medium underline">{r.full_name}</Link>
              <p className={`text-xs ${r.reason === "dropping" ? "text-amber-700 dark:text-amber-400" : "text-red-600"}`}>{why(r)}</p>
              <p className="text-xs text-zinc-500">
                {[r.last_visit ? t("Τελευταία φορά: {date}", { date: date(r.last_visit) }) : null, r.ends_on ? t("Συνδρομή έως {date}", { date: date(r.ends_on) }) : null].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              {r.phone && <a href={`tel:${r.phone}`} className="underline">📞 {r.phone}</a>}
              <form action={sendWinBack.bind(null, [r.member_id])}>
                <input type="hidden" name="text" value={text} />
                <button className="rounded-lg border border-emerald-600 px-3 py-1.5 font-medium text-emerald-700">{t("Στείλε μήνυμα")}</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
