import { BarChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { e1rm } from "@/lib/engine";
import { addDays, today } from "@/lib/format";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = { exercise_id: string; performed_on: string; reps: number | null; weight_kg: number | null; exercises: { name: string; name_en: string | null } | null };

const mondayOf = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));

/**
 * Progress charts for a member (client app and coach): workouts and sets per week (12 weeks),
 * estimated 1RM per session for the most trained exercises, and body weight. Works for staff and for the member (RLS).
 */
/** compact: only sets per week and body weight (the member's history page shows workouts and strength itself). */
export async function ProgressCharts({ supabase, memberId, card, compact, noWeight }: { supabase: Supabase; memberId: string; card: string; compact?: boolean; noWeight?: boolean }) {
  const { t, lang, date } = await getI18n();
  const day = today();
  const from = addDays(mondayOf(day), -77);
  const [{ data: logs }, { data: weights }] = await Promise.all([
    supabase.from("workout_logs").select("exercise_id, performed_on, reps, weight_kg, exercises(name, name_en)").eq("member_id", memberId).gte("performed_on", addDays(day, -180)).order("performed_on").limit(5000),
    supabase.from("measurements").select("measured_on, weight_kg").eq("member_id", memberId).not("weight_kg", "is", null).order("measured_on").limit(24),
  ]);
  const rows = (logs ?? []) as unknown as Row[];
  if (!rows.length && (noWeight || (weights ?? []).length < 2)) return null;

  // Weeks: workouts (distinct days) and sets.
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(from, i * 7));
  const days = weeks.map(() => new Set<string>());
  const sets = weeks.map(() => 0);
  for (const r of rows) {
    const i = weeks.indexOf(mondayOf(r.performed_on));
    if (i < 0) continue;
    days[i].add(r.performed_on);
    sets[i]++;
  }
  const weekLabels = weeks.map((w) => date(w).replace(/\/?\d{4}$/, "").replace(/[./-]$/, ""));

  // Estimated 1RM per session for the 3 exercises with the most weighted sessions.
  const best = new Map<string, Map<string, number>>();
  const names = new Map<string, string>();
  for (const r of rows) {
    const m = r.weight_kg != null && r.reps ? e1rm(Number(r.weight_kg), r.reps) : null;
    if (!m) continue;
    if (r.exercises) names.set(r.exercise_id, exerciseName(r.exercises, lang));
    const per = best.get(r.exercise_id) ?? new Map<string, number>();
    per.set(r.performed_on, Math.max(per.get(r.performed_on) ?? 0, m));
    best.set(r.exercise_id, per);
  }
  const top = [...best.entries()].filter(([, s]) => s.size >= 2).sort((a, b) => b[1].size - a[1].size).slice(0, 3);
  const weightRows = noWeight ? [] : (weights ?? []).map((w) => ({ on: w.measured_on as string, kg: Number(w.weight_kg) }));
  const short = (d: string) => date(d).replace(/[./-]?\d{4}$/, "");

  return (
    <div className="space-y-4">
      {rows.length > 0 && (
        <section className={card}>
          {!compact && <>
            <h2 className="mb-2 font-semibold">📈 {t("Προπονήσεις ανά εβδομάδα")}</h2>
            <BarChart lang={lang} height={160} labels={weekLabels} bars={{ name: t("Προπονήσεις"), values: days.map((x) => x.size), color: "var(--viz-1)" }} />
          </>}
          <h2 className={`${compact ? "" : "mt-4 "}mb-2 font-semibold`}>{t("Σετ ανά εβδομάδα")}</h2>
          <BarChart lang={lang} height={160} labels={weekLabels} bars={{ name: t("Σετ"), values: sets, color: "var(--viz-2)" }} />
        </section>
      )}
      {!compact && top.map(([id, per]) => {
        const list = [...per.entries()].slice(-10);
        const first = list[0][1], last = list[list.length - 1][1];
        const change = Math.round(((last - first) / first) * 100);
        return (
          <section key={id} className={card}>
            <h2 className="mb-1 font-semibold">💪 {names.get(id) ?? "—"}</h2>
            <p className="mb-2 text-xs text-zinc-500">
              {t("Εκτιμώμενο 1RM (από βάρος × επαναλήψεις)")} · {change >= 0 ? "+" : ""}{change}%
            </p>
            <BarChart lang={lang} height={160} labels={list.map(([d]) => short(d))} bars={{ name: t("1RM (kg)"), values: list.map(([, v]) => Math.round(v)), color: "var(--viz-1)" }} />
          </section>
        );
      })}
      {weightRows.length >= 2 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">⚖️ {t("Βάρος σώματος")}</h2>
          <BarChart lang={lang} height={160} labels={weightRows.map((w) => short(w.on))} bars={{ name: t("Βάρος (kg)"), values: weightRows.map((w) => w.kg), color: "var(--viz-3)" }} />
        </section>
      )}
    </div>
  );
}
