import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Badge, levelLabel, youtubeSearchUrl } from "@/lib/library";
import { Button, Card, ErrorNote, PageTitle } from "@/components/ui";
import { YouTubeEmbed } from "@/components/youtube";
import { youtubeId } from "@/lib/youtube";
import { deleteExercise, updateExercise } from "../actions";
import { ExerciseForm } from "../exercise-form";
import { getI18n } from "@/lib/i18n/server";
import { TrainingTabs } from "@/components/training-tabs";
import { addFromLibrary, libraryTarget } from "../../programs/actions";
import { exerciseName } from "@/lib/i18n/core";

export default async function ExercisePage({ params, searchParams }: PageProps<"/exercises/[id]">) {
  const { t, lang } = await getI18n();
  const { id } = await params;
  const { error, to } = await searchParams;
  const target = typeof to === "string" && to ? await libraryTarget(to) : null;
  const { supabase } = await requireStaff();
  const { data: exercise } = await supabase.from("exercises").select("*").eq("id", id).maybeSingle();
  if (!exercise) notFound();
  const { data: usedIn } = await supabase
    .from("program_exercises")
    .select("program_days!inner(programs!inner(id, name, is_template))")
    .eq("exercise_id", id)
    .limit(200);
  const images = (exercise.image_urls as string[] | null) ?? [];
  const programs = new Map<string, string>();
  for (const r of (usedIn ?? []) as unknown as { program_days: { programs: { id: string; name: string; is_template: boolean } } }[]) {
    const p = r.program_days.programs;
    if (p.is_template) programs.set(p.id, p.name);
  }

  return (
    <>
      <TrainingTabs active="exercises" />
      {target && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-800 dark:bg-emerald-950">
          <span>{t("Προσθέτεις ασκήσεις στο")} <b>{t(target.programName)}</b> · {t("Εβδομάδα {n}", { n: target.week })} · {target.title ? t(target.title) : t("Ημέρα {n}", { n: target.day })}</span>
          <form action={addFromLibrary.bind(null, target.dayId, id, `/exercises/${id}?to=${target.dayId}`)}>
            <button className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">{target.exerciseIds.has(id) ? t("✓ Μπήκε · + ξανά") : t("+ Προσθήκη")}</button>
          </form>
          <Link href={`/exercises?to=${target.dayId}`} className="underline">{t("← Πίσω στο ασκησιολόγιο")}</Link>
          <Link href={`/programs/${target.programId}`} className="ml-auto underline">{t("Τέλος, πίσω στο πρόγραμμα")}</Link>
        </div>
      )}
      <PageTitle action={<form action={deleteExercise.bind(null, id)}><Button variant="ghost" type="submit">{t("Διαγραφή")}</Button></form>}>
        {exerciseName(exercise, lang)}
      </PageTitle>
      {exercise.name_en && <p className="-mt-4 mb-3 text-sm text-zinc-500">{lang === "en" ? exercise.name : exercise.name_en}</p>}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {exercise.muscle_group && <Badge tone="emerald">{t(exercise.muscle_group)}</Badge>}
        {(exercise.secondary_muscles as string[] | null)?.map((m) => <Badge key={m}>{t(m)}</Badge>)}
        {exercise.equipment && <Badge>{t(exercise.equipment)}</Badge>}
        {levelLabel(exercise.level) && <Badge tone="sky">{t(levelLabel(exercise.level))}</Badge>}
        {exercise.category && <Badge tone="amber">{t(exercise.category)}</Badge>}
      </div>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <YouTubeEmbed url={exercise.youtube_url} title={exercise.name} />
          {!youtubeId(exercise.youtube_url) && (
            <p className="text-sm text-zinc-500">
              {t("Δεν έχει μπει βίντεο ακόμα.")}{" "}
              <a className="text-red-600 underline" href={youtubeSearchUrl(exercise.name, exercise.name_en)} target="_blank" rel="noreferrer">{t("▶ Βρες βίντεο στο YouTube")}</a>
              {" "}{t("και επικόλλησε τον σύνδεσμο στη φόρμα.")}
            </p>
          )}
          {images.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {images.slice(0, 2).map((src, i) => (
                <figure key={src}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${exercise.name} ${i + 1}`} className="w-full rounded-lg border border-zinc-200 bg-white object-contain dark:border-zinc-800" loading="lazy" />
                  <figcaption className="mt-1 text-center text-xs text-zinc-500">{t(i === 0 ? "Αρχική θέση" : "Τελική θέση")}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {lang === "en" && exercise.instructions_en ? (
            <p className="mt-3 whitespace-pre-line text-sm">{exercise.instructions_en}</p>
          ) : (
            exercise.instructions && <p className="mt-3 whitespace-pre-line text-sm">{exercise.instructions}</p>
          )}
          {lang !== "en" && exercise.instructions_en && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-emerald-700 dark:text-emerald-400">{t("Οδηγίες (αγγλικά)")}</summary>
              <p className="mt-2 whitespace-pre-line text-zinc-700 dark:text-zinc-300">{exercise.instructions_en}</p>
            </details>
          )}
          {programs.size > 0 && (
            <div className="mt-4 text-sm">
              <p className="mb-1 text-zinc-500">{t("Υπάρχει στα προγράμματα:")}</p>
              <ul className="list-inside list-disc">
                {[...programs].map(([pid, name]) => <li key={pid}><Link className="underline" href={`/programs/${pid}`}>{t(name)}</Link></li>)}
              </ul>
            </div>
          )}
        </Card>
        <Card title={t("Επεξεργασία")}><ExerciseForm action={updateExercise.bind(null, id)} exercise={exercise} /></Card>
      </div>
    </>
  );
}
