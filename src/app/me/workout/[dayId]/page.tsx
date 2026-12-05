import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { currentPlan, dayLabel, requireMember } from "@/lib/member";
import { loadFromTest, nextLoad, render, warmupSets } from "@/lib/engine";
import { exerciseName } from "@/lib/i18n/core";
import { swapChoices } from "@/lib/swap";
import { historyByExercise, type LogRow } from "@/lib/progress";
import { ErrorNote } from "@/components/ui";
import { NotLinked } from "../../not-linked";
import { ExerciseInfo } from "../../exercise-info";
import { finishWorkout, swapExercise } from "../../actions";
import { RestTimer } from "./rest-timer";
import { FillTargets } from "./fill-targets";

const input = "w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-center text-base dark:border-zinc-700 dark:bg-zinc-950";

export default async function WorkoutPage({ params, searchParams }: PageProps<"/me/workout/[dayId]">) {
  const { dayId } = await params;
  const { error, swapped } = await searchParams;
  const { t, lang } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const plan = await currentPlan(supabase, member.id);
  const day = plan?.days.find((d) => d.id === dayId);
  if (!plan || !day) notFound();

  // Last time's numbers for each exercise, shown as hints.
  const exerciseIds = [...new Set(day.program_exercises.map((r) => r.exercises.id))];
  const { data: logs } = exerciseIds.length
    ? await supabase
        .from("workout_logs")
        // "*": the pain column may not exist yet (migration 20261205000100).
        .select("*")
        .eq("member_id", member.id)
        .in("exercise_id", exerciseIds)
        .order("performed_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500)
    : { data: [] };
  const history = historyByExercise((logs ?? []) as LogRow[]);

  // Strength tests (latest per exercise): they set the first load when there is no log yet.
  const { data: testRows } = exerciseIds.length
    ? await supabase.from("fitness_tests").select("exercise_id, weight_kg, reps").eq("member_id", member.id).in("exercise_id", exerciseIds).order("tested_on", { ascending: false }).order("created_at", { ascending: false })
    : { data: [] };
  const test = new Map<string, { kg: number; reps: number }>();
  for (const x of testRows ?? []) if (!test.has(x.exercise_id) && x.weight_kg != null && x.reps != null) test.set(x.exercise_id, { kg: Number(x.weight_kg), reps: x.reps });

  // Swap options for each exercise: same movement, same level or easier, only those in the database.
  const choiceNames = new Map(day.program_exercises.map((r) => [r.id, swapChoices(r.exercises.name_en ?? r.exercises.name)]));
  const allNames = [...new Set([...choiceNames.values()].flat())];
  const { data: optionRows } = allNames.length ? await supabase.from("exercises").select("id, name, name_en").in("name_en", allNames) : { data: [] };
  const optionOf = new Map((optionRows ?? []).map((e) => [e.name_en!.toLowerCase(), e]));
  const lastDate = new Map<string, string>();
  const lastSet = new Map<string, { reps: number | null; weight_kg: number | null; duration_seconds: number | null }>();
  for (const l of logs ?? []) {
    if (!lastDate.has(l.exercise_id)) lastDate.set(l.exercise_id, l.performed_on);
    if (lastDate.get(l.exercise_id) === l.performed_on && !lastSet.has(`${l.exercise_id}:${l.set_number}`)) {
      lastSet.set(`${l.exercise_id}:${l.set_number}`, l);
    }
  }

  // Warm-up sets go before the first exercise done with real weight (20 kg and over).
  const firstHeavy = day.program_exercises.findIndex((r) => !(r.duration && !r.reps) && (nextLoad(r, history.get(r.exercises.id) ?? [])?.kg ?? 0) >= 20);

  return (
    <div>
      <Link href="/me" className="text-sm text-zinc-500">← {t("Πίσω")}</Link>
      <h1 className="mt-1 text-2xl font-semibold">{dayLabel(day, t)}</h1>
      <p className="mb-4 text-sm text-zinc-500">{plan.name}</p>
      {plan.notes && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">⚠️ {t(plan.notes)}</p>}
      <ErrorNote message={typeof error === "string" ? error : null} />
      {swapped && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">🔄 {t("Η άσκηση άλλαξε, σε αυτή και στις επόμενες εβδομάδες. Ο προπονητής σου ενημερώθηκε.")}</p>}

      <form action={finishWorkout.bind(null, day.id)} className="space-y-3">
        {day.program_exercises.map((r, i) => {
          const sets = Math.min(Math.max(r.sets ?? 1, 1), 10);
          const timed = !!r.duration && !r.reps;
          const tip = timed ? null : nextLoad(r, history.get(r.exercises.id) ?? []);
          const tested = test.get(r.exercises.id);
          const fromTest = !timed && !history.get(r.exercises.id)?.length && tested ? loadFromTest(tested, r.reps, r.load) : null;
          const options = (choiceNames.get(r.id) ?? []).map((n) => optionOf.get(n.toLowerCase())).filter((e) => !!e);
          // The kg to aim for today: the suggestion, else last time's.
          const aim = tip?.kg ?? null;
          const warmup = i === firstHeavy ? warmupSets(aim) : [];
          return (
            <section key={r.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <ExerciseInfo row={r} index={i + 1} />
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-xs text-zinc-500">
                    <th className="w-10 text-left font-normal">{t("Σετ")}</th>
                    <th className="font-normal">kg</th>
                    <th className="font-normal">{timed ? t("Δευτ.") : t("Επαν.")}</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: sets }, (_, s) => {
                    const prev = lastSet.get(`${r.exercises.id}:${s + 1}`);
                    return (
                      <tr key={s}>
                        <td className="py-1 text-zinc-500">{s + 1}</td>
                        <td className="px-1 py-1">
                          <input name={`kg:${r.id}:${s + 1}`} inputMode="decimal" aria-label={t("Κιλά σετ {n}", { n: s + 1 })} placeholder={aim != null && tip?.action !== "pain" ? String(aim) : prev?.weight_kg != null ? String(prev.weight_kg) : fromTest != null ? String(fromTest) : (r.load?.match(/^(?:≈\s*)?(\d+(?:[.,]\d+)?)/)?.[1] ?? "")} className={input} />
                        </td>
                        <td className="px-1 py-1">
                          {timed ? (
                            <input name={`sec:${r.id}:${s + 1}`} inputMode="numeric" aria-label={t("Δευτερόλεπτα σετ {n}", { n: s + 1 })} placeholder={prev?.duration_seconds != null ? String(prev.duration_seconds) : (r.duration?.match(/\d+/)?.[0] ?? "")} className={input} />
                          ) : (
                            <input name={`reps:${r.id}:${s + 1}`} inputMode="numeric" aria-label={t("Επαναλήψεις σετ {n}", { n: s + 1 })} placeholder={prev?.reps != null ? String(prev.reps) : (r.reps?.match(/\d+/)?.[0] ?? "")} className={input} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <FillTargets label={t("✓ Τα έκανα όπως ο στόχος")} />
              {lastDate.has(r.exercises.id) && <p className="mt-1 text-xs text-zinc-400">{t("Οι γκρι αριθμοί δείχνουν τον στόχο για σήμερα, από την προηγούμενη φορά.")}</p>}
              {warmup.length > 0 && (
                <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  🔥 {t("Ζέσταμα πριν τα σετ")}: {warmup.map((w) => `${w.kg} kg × ${w.reps}`).join(" → ")}
                </p>
              )}
              {tip && <p className={`mt-2 rounded-lg px-3 py-2 text-sm ${tip.action === "pain" || tip.action === "down" ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>💡 {render(tip.msg, t)}</p>}
              {fromTest != null && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">💡 {t("Από το τεστ δύναμής σου: ξεκίνα με περίπου {kg} kg.", { kg: fromTest })}</p>}
              <label className="mt-2 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                <input type="checkbox" name={`pain:${r.id}`} className="h-4 w-4" />
                {t("Ένιωσα πόνο σε αυτή την άσκηση")}
              </label>
              {!!r.rest_seconds && r.rest_seconds >= 15 && (
                <RestTimer seconds={r.rest_seconds} label={t("Διάλειμμα")} stopLabel={t("Σταμάτα")} doneLabel={t("Τέλος διαλείμματος: επόμενο σετ")} />
              )}
              {options.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">🔄 {t("Αλλαγή άσκησης")}</summary>
                  <div className="mt-2 space-y-2 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs text-zinc-500">{t("Γιατί;")}</span>
                      <select name={`why:${r.id}`} className="rounded-lg border border-zinc-300 bg-white px-2 py-2 dark:border-zinc-700 dark:bg-zinc-900">
                        <option value="pain">{t("Πονάω")}</option>
                        <option value="equipment">{t("Δεν υπάρχει ο εξοπλισμός")}</option>
                        <option value="hard">{t("Είναι πολύ δύσκολη")}</option>
                        <option value="dislike">{t("Δεν μου αρέσει")}</option>
                        <option value="other">{t("Άλλο")}</option>
                      </select>
                    </label>
                    <p className="text-xs text-zinc-500">{t("Διάλεξε άσκηση με την ίδια κίνηση (ίδια δυσκολία ή ευκολότερη):")}</p>
                    <div className="flex flex-wrap gap-2">
                      {options.map((e) => (
                        <button key={e!.id} formAction={swapExercise.bind(null, day.id, r.id, e!.id)} formNoValidate className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-left dark:border-zinc-700 dark:bg-zinc-900">
                          {exerciseName(e!, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                </details>
              )}
            </section>
          );
        })}
        {!day.program_exercises.length && <p className="text-sm text-zinc-500">{t("Καμία άσκηση ακόμα.")}</p>}

        <label className="block text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">{t("Σχόλιο για τον προπονητή (προαιρετικό)")}</span>
          <textarea name="note" rows={2} maxLength={2000} className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
        </label>
        <button type="submit" className="w-full rounded-xl bg-emerald-600 py-3 text-base font-semibold text-white hover:bg-emerald-700">
          ✓ {t("Ολοκλήρωση προπόνησης")}
        </button>
      </form>
    </div>
  );
}
