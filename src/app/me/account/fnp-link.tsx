import type { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { openFitNutriPlans, unlinkFitNutriPlans } from "../actions";

type Db = Awaited<ReturnType<typeof createClient>>;
type Status = { linked: boolean; created_at: string | null; last_used_at: string | null };

const card = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";

/** Fit&NutriPlans: the member sees the coach's program there, and workouts logged there come back here. */
export async function FnpLink({ supabase }: { supabase: Db }) {
  const { t, date } = await getI18n();
  const { data, error } = await supabase.rpc("fnp_link_status");
  // Before the new SQL is run the function does not exist: show nothing.
  if (error || !data) return null;
  const s = data as Status;
  return (
    <section className={card} id="fitnutriplans">
      <h2 className="mb-1 font-semibold">📱 Fit&amp;NutriPlans</h2>
      <p className="mb-3 text-sm text-zinc-500">
        {t("Δείτε το πρόγραμμα του προπονητή σας στην εφαρμογή Fit&NutriPlans, μαζί με διατροφή και πρόοδο. Οι προπονήσεις που καταγράφετε εκεί έρχονται και εδώ.")}
      </p>
      {s.linked && (
        <p className="mb-2 text-sm">
          ✅ {t("Συνδεδεμένο")}
          {s.last_used_at && <span className="text-zinc-500"> · {t("τελευταία χρήση {d}", { d: date(s.last_used_at.slice(0, 10)) })}</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <form action={openFitNutriPlans}>
          <button className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white">
            {s.linked ? t("Άνοιγμα σε αυτή τη συσκευή") : t("Σύνδεση και άνοιγμα")} →
          </button>
        </form>
        {s.linked && (
          <form action={unlinkFitNutriPlans}>
            <button className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t("Αποσύνδεση")}</button>
          </form>
        )}
      </div>
    </section>
  );
}
