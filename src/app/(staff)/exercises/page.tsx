import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Card, ErrorNote, PageTitle } from "@/components/ui";
import { YouTubeThumb } from "@/components/youtube";
import { createExercise } from "./actions";
import { ExerciseForm, muscleGroups } from "./exercise-form";

export default async function ExercisesPage({ searchParams }: PageProps<"/exercises">) {
  const { supabase } = await requireStaff();
  const { q, group, error } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  let query = supabase.from("exercises").select("id, name, muscle_group, youtube_url").order("name");
  if (search) query = query.ilike("name", `%${search.replace(/[%,()]/g, " ")}%`);
  if (typeof group === "string" && group) query = query.eq("muscle_group", group);
  const { data: exercises } = await query;

  return (
    <>
      <PageTitle>Ασκησιολόγιο</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <div className="mb-4"><Card title="Νέα άσκηση"><ExerciseForm action={createExercise} /></Card></div>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={search} placeholder="Αναζήτηση άσκησης" className="min-w-56 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
        <select name="group" defaultValue={typeof group === "string" ? group : ""} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
          <option value="">Όλες οι ομάδες</option>
          {muscleGroups.map((g) => <option key={g}>{g}</option>)}
        </select>
        <button className="rounded-lg border px-3 py-2 text-sm">Φίλτρο</button>
      </form>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {exercises?.map((e) => (
          <Link key={e.id} href={`/exercises/${e.id}`} className="rounded-xl border border-zinc-200 bg-white p-3 hover:shadow dark:border-zinc-800 dark:bg-zinc-900">
            <YouTubeThumb url={e.youtube_url} title={e.name} />
            <p className="mt-2 font-medium">{e.name}</p>
            <p className="text-xs text-zinc-500">{e.muscle_group ?? "—"}</p>
          </Link>
        ))}
        {!exercises?.length && <p className="text-sm text-zinc-500">Δεν βρέθηκαν ασκήσεις.</p>}
      </div>
    </>
  );
}
