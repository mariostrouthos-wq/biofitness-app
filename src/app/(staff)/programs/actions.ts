"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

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
  const { t } = await getI18n();
  await supabase.from("program_days").insert({ program_id: data.id, week: 1, day: 1, title: t("Ημέρα {n}", { n: 1 }) });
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
  const { t } = await getI18n();
  const { error } = await supabase
    .from("program_days")
    .insert({ program_id: programId, week, day, title: str(fd, "title") ?? t("Ημέρα {n}", { n: day }) });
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

export async function updateProgramInfo(programId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const name = str(fd, "name");
  if (!name) fail(back, "Δώστε όνομα στο πρόγραμμα.");
  const level = str(fd, "level");
  const { error } = await supabase
    .from("programs")
    .update({
      name,
      description: str(fd, "description"),
      level: level && ["beginner", "intermediate", "advanced"].includes(level) ? level : null,
      goal: str(fd, "goal"),
      sport: str(fd, "sport"),
      condition: str(fd, "condition"),
      days_per_week: num(fd, "days_per_week"),
      duration_weeks: num(fd, "duration_weeks"),
      notes: str(fd, "notes"),
    })
    .eq("id", programId);
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  revalidatePath("/programs");
  redirect(back);
}

/** Copies a program (e.g. a ready-made one) into a new template the staff can change freely. */
export async function duplicateProgram(programId: string) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const { data: src } = await supabase
    .from("programs")
    .select("name, description, level, goal, sport, condition, days_per_week, duration_weeks, notes, program_days(week, day, title, program_exercises(exercise_id, position, sets, reps, rest_seconds, note))")
    .eq("id", programId)
    .single();
  if (!src) fail(back, "Το πρόγραμμα δεν βρέθηκε.");
  const { program_days, ...info } = src as typeof src & {
    program_days: { week: number; day: number; title: string | null; program_exercises: Record<string, unknown>[] }[];
  };
  const { t } = await getI18n();
  const { data: copy, error } = await supabase
    .from("programs")
    .insert({ ...info, name: `${t(info.name)} ${t("(αντίγραφο)")}`, is_template: true })
    .select("id")
    .single();
  if (error || !copy) fail(back, error ? dbMessage(error) : "Αποτυχία αντιγραφής.");
  for (const d of program_days) {
    const { data: day, error: dayError } = await supabase
      .from("program_days")
      .insert({ program_id: copy.id, week: d.week, day: d.day, title: d.title })
      .select("id")
      .single();
    if (dayError || !day) fail(`/programs/${copy.id}`, dayError ? dbMessage(dayError) : "Αποτυχία αντιγραφής ημέρας.");
    if (d.program_exercises.length) {
      const { error: exError } = await supabase
        .from("program_exercises")
        .insert(d.program_exercises.map((r) => ({ ...r, program_day_id: day.id })));
      if (exError) fail(`/programs/${copy.id}`, dbMessage(exError));
    }
  }
  revalidatePath("/programs");
  redirect(`/programs/${copy.id}`);
}
