"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";

export async function createProgram(fd: FormData) {
  const { supabase } = await requireStaff();
  const name = str(fd, "name");
  if (!name) fail("/programs", "Δώστε όνομα στο πρόγραμμα.");
  const { data, error } = await supabase
    .from("programs")
    .insert({ name, description: str(fd, "description"), is_template: true })
    .select("id")
    .single();
  if (error) fail("/programs", dbMessage(error));
  await supabase.from("program_days").insert({ program_id: data.id, week: 1, day: 1, title: "Ημέρα 1" });
  redirect(`/programs/${data.id}`);
}

export async function deleteProgram(id: string) {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("programs").select("member_id").eq("id", id).single();
  const { error } = await supabase.from("programs").delete().eq("id", id);
  if (error) fail(`/programs/${id}`, dbMessage(error));
  revalidatePath("/programs");
  redirect(data?.member_id ? `/members/${data.member_id}` : "/programs");
}

export async function addDay(programId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const week = num(fd, "week") ?? 1;
  const day = num(fd, "day") ?? 1;
  const { error } = await supabase
    .from("program_days")
    .insert({ program_id: programId, week, day, title: str(fd, "title") ?? `Ημέρα ${day}` });
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

export async function deleteDay(programId: string, dayId: string) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("program_days").delete().eq("id", dayId);
  if (error) fail(`/programs/${programId}`, dbMessage(error));
  revalidatePath(`/programs/${programId}`);
}

export async function addProgramExercise(programId: string, dayId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const exerciseId = str(fd, "exercise_id");
  if (!exerciseId) fail(back, "Επιλέξτε άσκηση.");
  const { count } = await supabase.from("program_exercises").select("id", { count: "exact", head: true }).eq("program_day_id", dayId);
  const { error } = await supabase.from("program_exercises").insert({
    program_day_id: dayId,
    exercise_id: exerciseId,
    position: count ?? 0,
    sets: num(fd, "sets"),
    reps: str(fd, "reps"),
    rest_seconds: num(fd, "rest_seconds"),
    note: str(fd, "note"),
  });
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

export async function removeProgramExercise(programId: string, rowId: string) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("program_exercises").delete().eq("id", rowId);
  if (error) fail(`/programs/${programId}`, dbMessage(error));
  revalidatePath(`/programs/${programId}`);
}
