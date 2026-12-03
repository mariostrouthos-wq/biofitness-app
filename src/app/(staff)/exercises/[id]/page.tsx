import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, PageTitle } from "@/components/ui";
import { YouTubeEmbed } from "@/components/youtube";
import { deleteExercise, updateExercise } from "../actions";
import { ExerciseForm } from "../exercise-form";

export default async function ExercisePage({ params, searchParams }: PageProps<"/exercises/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();
  const { data: exercise } = await supabase.from("exercises").select("*").eq("id", id).maybeSingle();
  if (!exercise) notFound();

  return (
    <>
      <PageTitle action={<form action={deleteExercise.bind(null, id)}><Button variant="ghost" type="submit">Διαγραφή</Button></form>}>
        {exercise.name}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <YouTubeEmbed url={exercise.youtube_url} title={exercise.name} />
          {exercise.instructions && <p className="mt-3 whitespace-pre-line text-sm">{exercise.instructions}</p>}
        </Card>
        <Card title="Επεξεργασία"><ExerciseForm action={updateExercise.bind(null, id)} exercise={exercise} /></Card>
      </div>
    </>
  );
}
