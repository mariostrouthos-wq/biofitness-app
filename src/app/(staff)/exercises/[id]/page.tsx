import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Badge, levelLabel, youtubeSearchUrl } from "@/lib/library";
import { Button, Card, ErrorNote, PageTitle } from "@/components/ui";
import { YouTubeEmbed } from "@/components/youtube";
import { youtubeId } from "@/lib/youtube";
import { deleteExercise, updateExercise } from "../actions";
import { ExerciseForm } from "../exercise-form";

export default async function ExercisePage({ params, searchParams }: PageProps<"/exercises/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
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
      <PageTitle action={<form action={deleteExercise.bind(null, id)}><Button variant="ghost" type="submit">Διαγραφή</Button></form>}>
        {exercise.name}
      </PageTitle>
      {exercise.name_en && <p className="-mt-4 mb-3 text-sm text-zinc-500">{exercise.name_en}</p>}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {exercise.muscle_group && <Badge tone="emerald">{exercise.muscle_group}</Badge>}
        {(exercise.secondary_muscles as string[] | null)?.map((m) => <Badge key={m}>{m}</Badge>)}
        {exercise.equipment && <Badge>{exercise.equipment}</Badge>}
        {levelLabel(exercise.level) && <Badge tone="sky">{levelLabel(exercise.level)}</Badge>}
        {exercise.category && <Badge tone="amber">{exercise.category}</Badge>}
      </div>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <YouTubeEmbed url={exercise.youtube_url} title={exercise.name} />
          {!youtubeId(exercise.youtube_url) && (
            <p className="text-sm text-zinc-500">
              Δεν έχει μπει βίντεο ακόμα.{" "}
              <a className="text-red-600 underline" href={youtubeSearchUrl(exercise.name, exercise.name_en)} target="_blank" rel="noreferrer">▶ Βρες βίντεο στο YouTube</a>
              {" "}και επικόλλησε τον σύνδεσμο στη φόρμα.
            </p>
          )}
          {images.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {images.slice(0, 2).map((src, i) => (
                <figure key={src}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${exercise.name} ${i + 1}`} className="w-full rounded-lg border border-zinc-200 bg-white object-contain dark:border-zinc-800" loading="lazy" />
                  <figcaption className="mt-1 text-center text-xs text-zinc-500">{i === 0 ? "Αρχική θέση" : "Τελική θέση"}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {exercise.instructions && <p className="mt-3 whitespace-pre-line text-sm">{exercise.instructions}</p>}
          {exercise.instructions_en && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-emerald-700 dark:text-emerald-400">Οδηγίες (αγγλικά)</summary>
              <p className="mt-2 whitespace-pre-line text-zinc-700 dark:text-zinc-300">{exercise.instructions_en}</p>
            </details>
          )}
          {programs.size > 0 && (
            <div className="mt-4 text-sm">
              <p className="mb-1 text-zinc-500">Υπάρχει στα προγράμματα:</p>
              <ul className="list-inside list-disc">
                {[...programs].map(([pid, name]) => <li key={pid}><Link className="underline" href={`/programs/${pid}`}>{name}</Link></li>)}
              </ul>
            </div>
          )}
        </Card>
        <Card title="Επεξεργασία"><ExerciseForm action={updateExercise.bind(null, id)} exercise={exercise} /></Card>
      </div>
    </>
  );
}
