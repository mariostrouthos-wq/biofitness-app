import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { currentPlan, dayLabel, requireMember } from "@/lib/member";
import { easierVariants, loadFromTest, nextLoad, readiness, render, sourceLabel, warmupSets, type LibraryEntry } from "@/lib/engine";
import LIBRARY from "@/lib/engine/library.json";
import { exerciseName } from "@/lib/i18n/core";
import { swapChoices } from "@/lib/swap";
import { historyByExercise, type LogRow } from "@/lib/progress";
import { ErrorNote } from "@/components/ui";
import { NotLinked } from "../../not-linked";
import { ExerciseInfo } from "../../exercise-info";
import { finishWorkout, swapExercise } from "../../actions";
import { WorkoutBar } from "./workout-bar";
import { RestTimer } from "./rest-timer";
import { FillTargets } from "./fill-targets";

const input = "w-full rounded-lg border border-zinc-300 bg-white px-2 py-2.5 text-center text-base dark:border-zinc-700 dark:bg-zinc-950";

export default async function WorkoutPage({ params, searchParams }: PageProps<"/me/workout/[dayId]">) {
  const { dayId } = await params;
  const { error, swapped, sl, so, en } = await searchParams;
  // The quick check before the workout (sleep, soreness, energy: 1-3), sent with the GET form below.
  const answer = (v: unknown) => (typeof v === "string" && /^[123]$/.test(v) ? Number(v) : null);
  const [a1, a2, a3] = [answer(sl), answer(so), answer(en)];
  const ready = a1 && a2 && a3 ? readiness({ sleep: a1, soreness: a2, energy: a3 }) : null;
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

  // After pain last time: easier exercises of the same movement, by name in the member's language.
  const easier = new Map<string, string[]>();
  for (const r of day.program_exercises) {
    if (nextLoad(r, history.get(r.exercises.id) ?? [])?.action === "pain" && r.exercises.name_en) easier.set(r.id, easierVariants(r.exercises.name_en, 3, LIBRARY as LibraryEntry[]));
  }
  // Every exercise: up to 3 others of the same movement, for when the machine is taken.
  const swaps = new Map<string, string[]>();
  for (const r of day.program_exercises) {
    if (r.exercises.name_en && !/^(ζέσταμα|αποθεραπεία)/.test(r.note ?? "")) swaps.set(r.id, easierVariants(r.exercises.name_en, 3, LIBRARY as LibraryEntry[]));
  }
  const wanted = [...new Set([...easier.values(), ...swaps.values()].flat())];
  const { data: found } = wanted.length ? await supabase.from("exercises").select("name, name_en").in("name_en", wanted) : { data: [] };
  const easyName = new Map((found ?? []).map((e) => [e.name_en!, exerciseName(e, lang)]));

  // Warm-up sets go before the first exercise done with real weight (20 kg and over).
  const firstHeavy = day.program_exercises.findIndex((r) => {
    const tip = r.duration && !r.reps ? null : nextLoad(r, history.get(r.exercises.id) ?? []);
    return tip?.action !== "pain" && (tip?.kg ?? 0) >= 20;
  });

  return (
    <div>
      <Link href="/me" className="text-sm text-zinc-500">← {t("Πίσω")}</Link>
      <h1 className="mt-1 text-2xl font-semibold">{dayLabel(day, t)}</h1>
      <p className="mb-4 text-sm text-zinc-500">{t(plan.name)}</p>
      {plan.notes && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">⚠️ {t(plan.notes)}</p>}
      <ErrorNote message={typeof error === "string" ? error : null} />
      {swapped && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">🔄 {t("Η άσκηση άλλαξε, σε αυτή και στις επόμενες εβδομάδες. Ο προπονητής σου ενημερώθηκε.")}</p>}

      {ready ? (
        <p className={`mb-4 rounded-xl px-3 py-2 text-sm ${ready.level === "low" ? "bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>
          {ready.level === "low" ? "🌙" : "✅"} {render(ready.msg, t)} <span className="text-xs opacity-70">[{sourceLabel(ready.msg.src ?? [])}]</span>{" "}
          <Link href={`/me/workout/${day.id}`} className="underline">{t("Αλλαγή")}</Link>
        </p>
      ) : (
        <form className="mb-4 space-y-2 rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 text-sm dark:ring-zinc-800 dark:bg-zinc-900">
          <p className="font-semibold">{t("Πώς νιώθετε σήμερα;")} <span className="font-normal text-zinc-500">{t("(προαιρετικό)")}</span></p>
          {([
            ["sl", t("😴 Ύπνος"), [t("Κακός"), t("Μέτριος"), t("Καλός")]],
            ["so", t("💪 Πιάσιμο μυών"), [t("Πολύ"), t("Λίγο"), t("Καθόλου")]],
            ["en", t("⚡ Ενέργεια"), [t("Χαμηλή"), t("Μέτρια"), t("Υψηλή")]],
          ] as const).map(([name, label, opts]) => (
            <fieldset key={name} className="flex items-center gap-2">
              <legend className="sr-only">{label}</legend>
              <span className="w-32 shrink-0 text-zinc-600 dark:text-zinc-400" aria-hidden>{label}</span>
              {opts.map((o, i) => (
                <label key={o} className="flex-1 cursor-pointer rounded-lg border border-zinc-300 px-1 py-1.5 text-center has-[:checked]:border-emerald-600 has-[:checked]:bg-emerald-600 has-[:checked]:text-white dark:border-zinc-700">
                  <input type="radio" name={name} value={i + 1} required defaultChecked={i === 1} className="sr-only" />
                  {o}
                </label>
              ))}
            </fieldset>
          ))}
          <button className="w-full rounded-xl border border-emerald-600 py-3 font-semibold text-emerald-700 dark:text-emerald-400">{t("Προσαρμογή της σημερινής προπόνησης")}</button>
        </form>
      )}

      <form action={finishWorkout.bind(null, day.id)} className="space-y-3">
        {day.program_exercises.map((r, i) => {
          // A hard day: one set less (exercises of 2+ sets).
          const planned = Math.min(Math.max(r.sets ?? 1, 1), 10);
          const sets = ready && planned > 1 ? Math.max(planned + ready.setsDelta, 1) : planned;
          const timed = !!r.duration && !r.reps;
          const next = timed ? null : nextLoad(r, history.get(r.exercises.id) ?? []);
          // On a hard day "go up" is not today's advice.
          const tip = ready?.level === "low" && (next?.action === "up" || next?.action === "reps") ? null : next;
          const tested = test.get(r.exercises.id);
          const fromTest = !timed && !history.get(r.exercises.id)?.length && tested ? loadFromTest(tested, r.reps, r.load) : null;
          const options = (choiceNames.get(r.id) ?? []).map((n) => optionOf.get(n.toLowerCase())).filter((e) => !!e);
          // The kg to aim for today: the suggestion, else last time's.
          const aim = next?.kg != null ? Math.round(next.kg * (ready?.kgFactor ?? 1) * 2) / 2 : null;
          const warmup = i === firstHeavy ? warmupSets(aim) : [];
          // Warm-up and cool-down of generated programs: nothing to log.
          if (/^(ζέσταμα|αποθεραπεία)/.test(r.note ?? "")) {
            return (
              <section key={r.id} className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <ExerciseInfo row={r} index={i + 1} />
              </section>
            );
          }
          return (
            <section key={r.id} className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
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
                          <input name={`kg:${r.id}:${s + 1}`} inputMode="decimal" aria-label={t("Κιλά σετ {n}", { n: s + 1 })} placeholder={aim != null && next?.action !== "pain" ? String(aim) : prev?.weight_kg != null ? String(prev.weight_kg) : fromTest != null ? String(fromTest) : (r.load?.match(/^(?:≈\s*)?(\d+(?:[.,]\d+)?)/)?.[1] ?? "")} className={input} />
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
              {!!easier.get(r.id)?.some((n) => easyName.has(n)) && (
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  {t("Ευκολότερες παραλλαγές")}: {easier.get(r.id)!.filter((n) => easyName.has(n)).map((n) => easyName.get(n)).join(", ")}
                </p>
              )}
              {!easier.has(r.id) && !options.length && !!swaps.get(r.id)?.some((n) => easyName.has(n)) && (
                <details className="mt-2 text-xs text-zinc-500">
                  <summary className="cursor-pointer">🔁 {t("Πιασμένο μηχάνημα; Εναλλακτικές")}</summary>
                  <p className="mt-1">{swaps.get(r.id)!.filter((n) => easyName.has(n)).map((n) => easyName.get(n)).join(" · ")}</p>
                </details>
              )}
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
        {ready && <input type="hidden" name="ready" value={ready.level} />}

        <label className="block text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">{t("Σχόλιο για τον προπονητή (προαιρετικό)")}</span>
          <textarea name="note" rows={2} maxLength={2000} className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
        </label>
        <WorkoutBar
          dayId={day.id}
          labels={{ count: t("{done} από {all} ασκήσεις", { done: "{done}", all: "{all}" }), finish: t("Ολοκλήρωση"), restored: t("Συνεχίζεις από εκεί που είχες μείνει."), offline: t("Δεν υπάρχει σύνδεση. Ό,τι έγραψες μένει στο κινητό. Πάτησε ξανά όταν συνδεθείς.") }}
        />
      </form>
    </div>
  );
}
