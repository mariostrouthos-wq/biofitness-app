import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { addDays, today } from "@/lib/format";
import { getMyGym } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { Card, ErrorNote, PageTitle } from "@/components/ui";
import { addAll, sendInvites, setTrial } from "./actions";
import { activeMembers, facts, type Facts } from "./members";

type Row = {
  member_id: string; full_name: string; starts_on: string | null; ends_on: string | null; linked: boolean;
  last_open: string | null; weeks: number[]; workouts: number;
};

/** What a member still needs before the trial makes sense for them. The BioZeus account is made by the invitation itself. */
function Needs({ id, f, t }: { id: string; f: Facts | undefined; t: (s: string) => string }) {
  if (!f) return null;
  const link = "rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 underline dark:bg-amber-950 dark:text-amber-200";
  const plain = "rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
  return (
    <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
      {f.program ? <span className={plain}>{t("✓ Πρόγραμμα")}</span> : <Link href={`/members/${id}/generate`} className={link}>{t("Θέλει πρόγραμμα")}</Link>}
      {f.account ? <span className={plain}>{t("✓ Λογαριασμός BioZeus")}</span>
        : f.email ? <span className={plain}>{t("Θα μπει στο BioZeus με την πρόσκληση")}</span>
        : <Link href={`/members/${id}`} className={link}>{t("Θέλει email")}</Link>}
    </p>
  );
}

/** Trial of Fit&NutriPlans with a few members: who joined, and on how many days of each week they opened it. */
export default async function FnpTrialPage({ searchParams }: PageProps<"/members/fitnutriplans">) {
  const { error, sent } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const gym = await getMyGym();
  const [{ data, error: loadError }, active] = await Promise.all([supabase.rpc("fnp_trial_list"), activeMembers(supabase)]);
  const title = t("Δοκιμή Fit&NutriPlans");
  if (loadError) {
    return (
      <>
        <PageTitle>{title}</PageTitle>
        <p className="text-sm text-zinc-500">{t("Χρειάζεται πρώτα να τρέξει το νέο SQL.")}</p>
      </>
    );
  }
  const rows = (data ?? []) as Row[];
  const inTrial = new Set(rows.map((r) => r.member_id));
  const candidates = active.filter((m) => !inTrial.has(m.id));
  const known = await facts(supabase, rows.map((r) => r.member_id));
  const seats = gym.fnp_seats ?? 0;
  const months = gym.fnp_months ?? 3;
  const admin = profile.role === "admin";
  const now = today();
  const linked = rows.filter((r) => r.linked).length;
  const lately = rows.filter((r) => r.last_open && r.last_open > addDays(now, -7)).length;
  const waiting = rows.filter((r) => !r.linked);
  const canInvite = waiting.filter((r) => known.get(r.member_id)?.ready).length;
  /** The number of the week since the member connected (from 0), to leave the weeks ahead empty. */
  const weekOf = (r: Row) => (r.starts_on ? Math.floor((Date.parse(now) - Date.parse(r.starts_on)) / (7 * 86400_000)) : -1);
  const text = t("Γεια σου {{first_name}}! Το {gym} σου κάνει δώρο το Fit&NutriPlans για {n} μήνες: προγράμματα προπόνησης, διατροφή και πρόοδος. Σύνδεσέ το με ένα πάτημα: {link}", {
    gym: gym.name,
    n: months,
    link: `${await appUrl()}/me/account`,
  });

  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className="mb-4 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
        {t("Τα μέλη εδώ έχουν ολόκληρο το Fit&NutriPlans δωρεάν για {m} μήνες, από τη μέρα που θα το συνδέσει το καθένα. Βλέπεις αν το ανοίγουν κάθε εβδομάδα.", { m: months })}
      </p>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof sent === "string" && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Μπήκαν στην ουρά {n} μηνύματα.", { n: sent })}</p>}

      <dl className="mb-6 grid grid-cols-3 gap-3">
        {[
          [t("Στη δοκιμή"), `${rows.length} / ${seats}`],
          [t("Συνδέθηκαν"), String(linked)],
          [t("Το άνοιξαν τις τελευταίες 7 μέρες"), String(lately)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
            <dt className="text-xs text-zinc-500">{k}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-6">
        <Card title={t("Μέλη της δοκιμής")}>
          {!rows.length && <p className="text-sm text-zinc-500">{t("Κανένα μέλος ακόμα. Διάλεξε από τη λίστα πιο κάτω.")}</p>}
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((r) => (
              <li key={r.member_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <Link href={`/members/${r.member_id}`} className="font-medium underline">{r.full_name}</Link>
                  <p className="text-xs text-zinc-500">
                    {r.linked
                      ? [r.last_open ? t("Τελευταία φορά: {date}", { date: date(r.last_open) }) : null, t("{n} προπονήσεις από εκεί", { n: r.workouts }), r.ends_on ? t("δωρεάν έως {date}", { date: date(r.ends_on) }) : null].filter(Boolean).join(" · ")
                      : r.starts_on ? t("Αποσυνδέθηκε") : t("Δεν έχει συνδεθεί ακόμα")}
                  </p>
                  {!r.linked && <Needs id={r.member_id} f={known.get(r.member_id)} t={t} />}
                </div>
                <div className="flex items-center gap-3">
                  {r.starts_on && (
                    <ol className="flex flex-wrap gap-1" aria-label={t("Μέρες που το άνοιξε, ανά εβδομάδα")}>
                      {r.weeks.map((n, i) => (
                        <li key={i} title={t("Εβδομάδα {n}", { n: i + 1 })}
                          className={`${r.weeks.length > 4 ? "w-6" : "w-9"} rounded-md py-1 text-center text-xs font-semibold tabular-nums ${i > weekOf(r) ? "text-zinc-300 ring-1 ring-zinc-200 dark:text-zinc-600 dark:ring-zinc-800" : n ? "bg-emerald-600 text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"}`}>
                          {i > weekOf(r) ? "·" : n}
                        </li>
                      ))}
                    </ol>
                  )}
                  {admin && (
                    <form action={setTrial.bind(null, r.member_id, false)}>
                      <button className="text-xs text-zinc-500 underline">{t("Αφαίρεση")}</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {rows.some((r) => r.starts_on) && <p className="mt-2 text-xs text-zinc-500">{t("Τα κουτάκια είναι οι εβδομάδες από τη σύνδεση: πόσες μέρες το άνοιξε.")}</p>}
        </Card>

        {waiting.length > 0 && (
          <Card title={t("Πρόσκληση")}>
            <form action={sendInvites}>
              <textarea name="text" aria-label={t("Πρόσκληση")} defaultValue={text} rows={4} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
              <p className="mt-1 text-xs text-zinc-500">{t("Το {{first_name}} γίνεται το μικρό όνομα του μέλους. Πηγαίνει από το κανάλι που προτιμά (email, Telegram, Viber). Το πολύ ένα την εβδομάδα στο ίδιο άτομο.")}</p>
              {canInvite < waiting.length && <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">{t("Δεν στέλνεται ακόμα σε {n} μέλη, γιατί τους λείπει email.", { n: waiting.length - canInvite })}</p>}
              <button disabled={!canInvite} className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{t("Στείλε σε όσους δεν συνδέθηκαν ({n})", { n: canInvite })}</button>
            </form>
          </Card>
        )}

        {admin && rows.length < seats && (
          <Card title={t("Ποιους να καλέσεις")}>
            <p className="mb-2 text-xs text-zinc-500">
              {t("Τα {n} μέλη με ενεργή συνδρομή. Πρώτοι όσοι έρχονται πιο συχνά. Σε όποιον λείπει κάτι, πάτα το για να το συμπληρώσεις.", { n: candidates.length })}
            </p>
            {!candidates.length && <p className="text-sm text-zinc-500">{t("Κανένα μέλος με ενεργή συνδρομή.")}</p>}
            {candidates.length > 1 && (
              <form action={addAll} className="mb-3">
                <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">{t("Βάλε και τα {n} μέλη", { n: candidates.length })}</button>
              </form>
            )}
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {candidates.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <Link href={`/members/${c.id}`} className="underline">{c.full_name}</Link>
                    <p className="text-xs text-zinc-500">{t("4 εβδομάδες: {a} επισκέψεις", { a: c.visits })}</p>
                    <Needs id={c.id} f={c} t={t} />
                  </div>
                  <form action={setTrial.bind(null, c.id, true)}>
                    <button className="shrink-0 rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">{t("Βάλε στη δοκιμή")}</button>
                  </form>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
