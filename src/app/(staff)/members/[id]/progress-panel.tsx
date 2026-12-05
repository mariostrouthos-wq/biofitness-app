import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { currentPlan, nextDay, planProgress } from "@/lib/member";
import { today } from "@/lib/format";
import { attendance, easierVariants, nextLoad, render, sessionE1rm, type LibraryEntry, type Suggestion } from "@/lib/engine";
import { Spark } from "@/components/spark";
import LIBRARY from "@/lib/engine/library.json";
import { historyByExercise, type LogRow } from "@/lib/progress";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const TONE: Record<Suggestion["action"], string> = {
  up: "text-emerald-700 dark:text-emerald-400",
  reps: "text-emerald-700 dark:text-emerald-400",
  hold: "text-zinc-600 dark:text-zinc-400",
  down: "text-amber-700 dark:text-amber-400",
  pain: "text-red-700 dark:text-red-400",
};

/** Automatic adjustment for the staff: next load per exercise of the current program, pain reports, attendance. */
export async function ProgressPanel({ supabase, memberId }: { supabase: Supabase; memberId: string }) {
  const { t, lang } = await getI18n();
  const plan = await currentPlan(supabase, memberId);
  if (!plan?.days.length) return null;
  const since = new Date(Date.parse(today()) - 90 * 86400000).toISOString().slice(0, 10);
  const [{ data: logs }, { data: sessions }] = await Promise.all([
    // "*": the pain column may not exist yet (migration 20261205000100).
    supabase.from("workout_logs").select("*").eq("member_id", memberId).gte("performed_on", since)
      .order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(3000),
    supabase.from("workout_sessions").select("program_day_id, performed_on").eq("member_id", memberId).gte("performed_on", since)
      .order("performed_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  const history = historyByExercise((logs ?? []) as LogRow[]);

  // Each exercise once, with its prescription from the member's next workout onwards.
  const next = nextDay(plan, sessions?.[0]?.program_day_id ?? null);
  const start = Math.max(plan.days.findIndex((d) => d.id === next?.id), 0);
  const ordered = [...plan.days.slice(start), ...plan.days.slice(0, start)];
  const seen = new Set<string>();
  const rows: { id: string; name: string; nameEn: string; tip: Suggestion }[] = [];
  for (const d of ordered) for (const r of d.program_exercises) {
    if (seen.has(r.exercises.id)) continue;
    seen.add(r.exercises.id);
    const tip = r.duration && !r.reps ? null : nextLoad(r, history.get(r.exercises.id) ?? []);
    if (tip) rows.push({ id: r.exercises.id, name: exerciseName(r.exercises, lang), nameEn: r.exercises.name_en ?? "", tip });
  }

  // Easier variants for the exercises that hurt, with their names in the visitor's language.
  const easier = new Map(rows.filter((x) => x.tip.action === "pain").map((x) => [x.id, easierVariants(x.nameEn, 3, LIBRARY as LibraryEntry[])]));
  const wanted = [...new Set([...easier.values()].flat())];
  const { data: found } = wanted.length ? await supabase.from("exercises").select("name, name_en").in("name_en", wanted) : { data: [] };
  const label = new Map((found ?? []).map((e) => [e.name_en!, exerciseName(e, lang)]));

  const days = plan.days_per_week ?? new Set(plan.days.map((d) => d.day)).size;
  const absent = attendance(days, (sessions ?? []).map((s) => s.performed_on), today());
  const progress = planProgress(plan, sessions ?? []);

  // Strength over time (estimated 1RM per session) for the program's exercises logged 3+ times with kg.
  const names = new Map(plan.days.flatMap((d) => d.program_exercises.map((r) => [r.exercises.id, exerciseName(r.exercises, lang)] as const)));
  const trends = [...history].flatMap(([id, list]) => {
    const v = [...list].reverse().map((x) => sessionE1rm(x.sets)).filter((n): n is number => n != null);
    return names.has(id) && v.length >= 3 ? [{ id, name: names.get(id)!, v }] : [];
  }).sort((a, b) => b.v.length - a.v.length).slice(0, 6);
  if (!rows.length && !absent && !progress.done.size && !trends.length) return null;
  const order: Suggestion["action"][] = ["pain", "down", "up", "reps", "hold"];
  rows.sort((a, b) => order.indexOf(a.tip.action) - order.indexOf(b.tip.action));

  return (
    <Card title={t("Πρόοδος και προτάσεις")}>
      <p className="mb-3 text-xs text-zinc-500">{t("Από όσα καταγράφει το μέλος στο {plan}. Το μέλος βλέπει την ίδια πρόταση στην προπόνησή του.", { plan: t(plan.name) })}</p>
      {progress.total > 0 && (
        <div className="mb-3">
          <p className="text-sm">
            {t("{done} από {total} προπονήσεις", { done: progress.done.size, total: progress.total })}
            {progress.next && progress.weeks.length > 1 && <span className="text-zinc-500"> · {t("Εβδομάδα {w} από {n}", { w: progress.next.week, n: progress.weeks.length })}</span>}
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round((progress.done.size / progress.total) * 100)}%` }} />
          </div>
        </div>
      )}
      {absent && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{render(absent, t)}</p>}
      {trends.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 text-xs font-medium text-zinc-500">{t("Δύναμη (εκτιμώμενο μέγιστο)")}</p>
          <ul className="space-y-1 text-sm">
            {trends.map((x) => {
              const a = x.v[0], b = x.v[x.v.length - 1], change = Math.round(((b - a) / a) * 100);
              return (
                <li key={x.id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                  <Spark values={x.v} />
                  <span className="shrink-0 whitespace-nowrap text-right">{a} → <b>{b} kg</b> <span className={change > 0 ? "text-emerald-600" : change < 0 ? "text-amber-600" : "text-zinc-500"}>{change > 0 ? "+" : ""}{change}%</span></span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ul className="space-y-2 text-sm">
        {rows.map((x) => (
          <li key={x.id}>
            <span className="font-medium">{x.name}</span>
            <span className={`block ${TONE[x.tip.action]}`}>{render(x.tip.msg, t)}</span>
            {!!easier.get(x.id)?.filter((n) => label.has(n)).length && (
              <span className="block text-xs text-zinc-500">
                {t("Ευκολότερες παραλλαγές")}: {easier.get(x.id)!.filter((n) => label.has(n)).map((n) => label.get(n)).join(", ")}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
