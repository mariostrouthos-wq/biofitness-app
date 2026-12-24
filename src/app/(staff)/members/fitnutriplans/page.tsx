import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { addDays, today } from "@/lib/format";
import { getMyGym } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { Card, ErrorNote, PageTitle } from "@/components/ui";
import { sendInvites, setTrial } from "./actions";

type Row = {
  member_id: string; full_name: string; starts_on: string | null; ends_on: string | null; linked: boolean;
  last_open: string | null; weeks: number[]; workouts: number;
};
type Candidate = { member_id: string; full_name: string; visits_28: number; workouts_28: number };

/** Trial of Fit&NutriPlans with a few members: who joined, and on how many days of each week they opened it. */
export default async function FnpTrialPage({ searchParams }: PageProps<"/members/fitnutriplans">) {
  const { error, sent } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const gym = await getMyGym();
  const [{ data, error: loadError }, { data: found }] = await Promise.all([supabase.rpc("fnp_trial_list"), supabase.rpc("fnp_trial_candidates")]);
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
  const candidates = (found ?? []) as Candidate[];
  const seats = gym.fnp_seats ?? 0;
  const admin = profile.role === "admin";
  const now = today();
  const linked = rows.filter((r) => r.linked).length;
  const lately = rows.filter((r) => r.last_open && r.last_open > addDays(now, -7)).length;
  const waiting = rows.length - linked;
  /** The number of the week since the member connected (0-3), to leave the weeks ahead empty. */
  const weekOf = (r: Row) => (r.starts_on ? Math.floor((Date.parse(now) - Date.parse(r.starts_on)) / (7 * 86400_000)) : -1);
  const text = t("Γεια σου {{first_name}}! Το {gym} σου κάνει δώρο το Fit&NutriPlans για 30 μέρες: το πρόγραμμά σου, διατροφή και πρόοδος. Σύνδεσέ το με ένα πάτημα: {link}", {
    gym: gym.name,
    link: `${await appUrl()}/me/account`,
  });

  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className="mb-4 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
        {t("Διάλεξε έως {n} μέλη. Το καθένα έχει ολόκληρο το Fit&NutriPlans δωρεάν για 30 μέρες από τη μέρα που θα το συνδέσει. Εδώ βλέπεις αν το ανοίγουν κάθε εβδομάδα.", { n: seats })}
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
                </div>
                <div className="flex items-center gap-3">
                  {r.starts_on && (
                    <ol className="flex gap-1" aria-label={t("Μέρες που το άνοιξε, ανά εβδομάδα")}>
                      {r.weeks.map((n, i) => (
                        <li key={i} title={t("Εβδομάδα {n}", { n: i + 1 })}
                          className={`w-9 rounded-md py-1 text-center text-xs font-semibold tabular-nums ${i > weekOf(r) ? "text-zinc-300 ring-1 ring-zinc-200 dark:text-zinc-600 dark:ring-zinc-800" : n ? "bg-emerald-600 text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"}`}>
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
          {rows.some((r) => r.starts_on) && <p className="mt-2 text-xs text-zinc-500">{t("Τα κουτάκια είναι οι εβδομάδες 1 έως 4 από τη σύνδεση: πόσες μέρες το άνοιξε.")}</p>}
        </Card>

        {waiting > 0 && (
          <Card title={t("Πρόσκληση")}>
            <form action={sendInvites}>
              <textarea name="text" aria-label={t("Πρόσκληση")} defaultValue={text} rows={4} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
              <p className="mt-1 text-xs text-zinc-500">{t("Το {{first_name}} γίνεται το μικρό όνομα του μέλους. Πηγαίνει από το κανάλι που προτιμά (email, Telegram, Viber). Το πολύ ένα την εβδομάδα στο ίδιο άτομο.")}</p>
              <button className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">{t("Στείλε σε όσους δεν συνδέθηκαν ({n})", { n: waiting })}</button>
            </form>
          </Card>
        )}

        {admin && rows.length < seats && (
          <Card title={t("Ποιους να καλέσεις")}>
            <p className="mb-2 text-xs text-zinc-500">{t("Ενεργή συνδρομή, πρόγραμμα από προπονητή και λογαριασμός στην εφαρμογή. Πρώτοι όσοι έρχονται πιο συχνά.")}</p>
            {!candidates.length && <p className="text-sm text-zinc-500">{t("Κανένα μέλος δεν τα έχει όλα αυτά ακόμα.")}</p>}
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {candidates.map((c) => (
                <li key={c.member_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <Link href={`/members/${c.member_id}`} className="underline">{c.full_name}</Link>
                    <p className="text-xs text-zinc-500">{t("4 εβδομάδες: {a} επισκέψεις, {b} προπονήσεις", { a: c.visits_28, b: c.workouts_28 })}</p>
                  </div>
                  <form action={setTrial.bind(null, c.member_id, true)}>
                    <button className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">{t("Βάλε στη δοκιμή")}</button>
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
