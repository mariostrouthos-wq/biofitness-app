import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { requireMember } from "@/lib/member";
import { e1rm } from "@/lib/engine";
import { today } from "@/lib/format";
import { TextButton } from "@/components/button";
import { NextStep } from "@/components/member/next-step";
import { NotLinked } from "../not-linked";
import { deleteWorkout } from "../actions";
import { ProgressCharts } from "@/components/progress-charts";
import { Spark } from "@/components/spark";

type Log = { exercise_id: string; set_number: number; reps: number | null; weight_kg: number | null; duration_seconds: number | null; exercises: { name: string; name_en: string | null } };
type Session = { id: string; title: string | null; performed_on: string; note: string | null; workout_logs: Log[] };

export default async function HistoryPage() {
  const { t, lang, date } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const { data } = await supabase
    .from("workout_sessions")
    .select("id, title, performed_on, note, workout_logs(exercise_id, set_number, reps, weight_kg, duration_seconds, exercises(name, name_en))")
    .eq("member_id", member.id)
    .order("performed_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);
  const sessions = (data ?? []) as unknown as Session[];

  // Personal bests: heaviest weight per exercise.
  const best = new Map<string, { name: string; kg: number; reps: number | null; on: string }>();
  for (const s of sessions)
    for (const l of s.workout_logs)
      if (l.weight_kg != null && l.weight_kg > (best.get(l.exercise_id)?.kg ?? 0))
        best.set(l.exercise_id, { name: exerciseName(l.exercises, lang), kg: Number(l.weight_kg), reps: l.reps, on: s.performed_on });

  // Strength over time: best estimated max of each session, for the exercises logged with kg at least 3 times.
  const trend = new Map<string, { name: string; points: { on: string; v: number }[] }>();
  for (const s of [...sessions].reverse()) {
    const bestOf = new Map<string, number>();
    for (const l of s.workout_logs) {
      const v = e1rm(l.weight_kg != null ? Number(l.weight_kg) : null, l.reps);
      if (v != null && v > (bestOf.get(l.exercise_id) ?? 0)) bestOf.set(l.exercise_id, v);
    }
    for (const [id, v] of bestOf) {
      const name = exerciseName(s.workout_logs.find((l) => l.exercise_id === id)!.exercises, lang);
      const x = trend.get(id) ?? { name, points: [] };
      x.points.push({ on: s.performed_on, v });
      trend.set(id, x);
    }
  }
  const trends = [...trend.values()].filter((x) => x.points.length >= 3).sort((a, b) => b.points.length - a.points.length).slice(0, 6);

  // Workouts per week, the last 8 weeks.
  const monday = (d: string) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const thisWeek = monday(today());
  const weeks = Array.from({ length: 8 }, (_, i) => { const x = new Date(thisWeek + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() - 7 * (7 - i)); return x.toISOString().slice(0, 10); });
  const perWeek = weeks.map((w) => new Set(sessions.filter((s) => monday(s.performed_on) === w).map((s) => s.id)).size);
  const maxWeek = Math.max(...perWeek, 1);

  const setText = (l: Log) =>
    [l.weight_kg != null ? `${Number(l.weight_kg)} kg` : null, l.reps != null ? `× ${l.reps}` : null, l.duration_seconds != null ? `${l.duration_seconds}″` : null].filter(Boolean).join(" ");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Ιστορικό")}</h1>
      {sessions.length > 0 && (
        <section className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-2 font-semibold">📅 {t("Προπονήσεις ανά εβδομάδα")}</h2>
          <div className="flex h-20 items-end gap-1.5" role="img" aria-label={perWeek.join(", ")}>
            {perWeek.map((n, i) => (
              <div key={weeks[i]} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs text-zinc-500">{n || ""}</span>
                <div className={`w-full rounded-t ${i === 7 ? "bg-emerald-500" : "bg-emerald-300 dark:bg-emerald-800"}`} style={{ height: `${(n / maxWeek) * 48 + (n ? 4 : 1)}px` }} />
              </div>
            ))}
          </div>
          <p className="mt-1 flex justify-between text-[10px] text-zinc-400"><span>{date(weeks[0])}</span><span>{t("αυτή η εβδομάδα")}</span></p>
        </section>
      )}
      {trends.length > 0 && (
        <section className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
          <h2 className="font-semibold">📈 {t("Η δύναμή μου")}</h2>
          <p className="mb-3 text-xs text-zinc-500">{t("Εκτιμώμενο μέγιστο (1 επανάληψη) από τα κιλά και τις επαναλήψεις σας.")}</p>
          <ul className="space-y-3">
            {trends.map((x) => {
              const first = x.points[0].v, last = x.points[x.points.length - 1].v;
              const change = Math.round(((last - first) / first) * 100);
              return (
                <li key={x.name} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                  <Spark values={x.points.map((p) => p.v)} />
                  <span className="w-24 shrink-0 text-right">
                    <span className="font-medium">{last} kg</span>
                    <span className={`ml-1 text-xs ${change > 0 ? "text-emerald-600" : change < 0 ? "text-amber-600" : "text-zinc-500"}`}>{change > 0 ? "+" : ""}{change}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <ProgressCharts compact supabase={supabase} memberId={member.id} card="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900" />
      {best.size > 0 && (
        <section className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-2 font-semibold">🏆 {t("Τα ρεκόρ μου")}</h2>
          <ul className="space-y-1 text-sm">
            {[...best.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 12).map((b) => (
              <li key={b.name} className="flex justify-between gap-2">
                <span className="truncate">{b.name}</span>
                <span className="shrink-0 font-medium">{b.kg} kg{b.reps ? ` × ${b.reps}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sessions.map((s) => {
        const byExercise = new Map<string, Log[]>();
        for (const l of [...s.workout_logs].sort((a, b) => a.set_number - b.set_number)) byExercise.set(l.exercise_id, [...(byExercise.get(l.exercise_id) ?? []), l]);
        return (
          <details key={s.id} className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
            <summary className="cursor-pointer">
              <span className="font-semibold">{s.title ? t(s.title) : t("Προπόνηση")}</span>
              <span className="ml-2 text-sm text-zinc-500">{date(s.performed_on)}</span>
            </summary>
            <ul className="mt-3 space-y-1 text-sm">
              {[...byExercise.values()].map((logs) => (
                <li key={logs[0].exercise_id}>
                  <span className="font-medium">{exerciseName(logs[0].exercises, lang)}</span>
                  <span className="text-zinc-500">: {logs.map(setText).join(", ")}</span>
                </li>
              ))}
              {!byExercise.size && <li className="text-zinc-500">{t("Χωρίς καταγραφή κιλών.")}</li>}
            </ul>
            {s.note && <p className="mt-2 text-sm italic text-zinc-600 dark:text-zinc-400">“{s.note}”</p>}
            <form action={deleteWorkout.bind(null, s.id)} className="mt-2 text-right">
              <TextButton confirm={t("Να διαγραφεί η προπόνηση; Δεν γίνεται αναίρεση.")} className="text-xs text-red-600 underline">{t("Διαγραφή")}</TextButton>
            </form>
          </details>
        );
      })}
      {!sessions.length && (
        <NextStep
          title={t("Δεν έχετε καταγράψει προπόνηση ακόμα.")}
          text={t("Μετά την πρώτη σου προπόνηση θα βλέπεις εδώ τα κιλά, τα ρεκόρ και την πρόοδό σου.")}
          links={[{ href: "/me/program", label: t("Δες το πρόγραμμα") }, { href: "/me/classes", label: t("Κλείσε μάθημα") }]}
        />
      )}
    </div>
  );
}

