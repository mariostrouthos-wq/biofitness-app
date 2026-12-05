import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { requireMember } from "@/lib/member";
import { NotLinked } from "../not-linked";
import { deleteWorkout } from "../actions";
import { ProgressCharts } from "@/components/progress-charts";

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

  const setText = (l: Log) =>
    [l.weight_kg != null ? `${Number(l.weight_kg)} kg` : null, l.reps != null ? `× ${l.reps}` : null, l.duration_seconds != null ? `${l.duration_seconds}″` : null].filter(Boolean).join(" ");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Ιστορικό")}</h1>
      <ProgressCharts supabase={supabase} memberId={member.id} card="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900" />
      {best.size > 0 && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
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
          <details key={s.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <summary className="cursor-pointer">
              <span className="font-semibold">{s.title ?? t("Προπόνηση")}</span>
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
              <button className="text-xs text-red-600 underline">{t("Διαγραφή")}</button>
            </form>
          </details>
        );
      })}
      {!sessions.length && <p className="text-sm text-zinc-500">{t("Δεν έχετε καταγράψει προπόνηση ακόμα.")}</p>}
    </div>
  );
}
