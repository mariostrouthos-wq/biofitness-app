"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { fold, programLevels, searchTerms } from "@/lib/library";

export async function createProgram(fd: FormData) {
  const { supabase } = await requireStaff();
  const memberId = str(fd, "member_id");
  const back = memberId ? `/members/${memberId}` : "/programs";
  const name = str(fd, "name");
  if (!name) fail(back, "Δώστε όνομα στο πρόγραμμα.");
  const perWeek = Math.min(Math.max(num(fd, "days_per_week") ?? 3, 1), 7);
  const level = str(fd, "level");
  const { data, error } = await supabase
    .from("programs")
    .insert({
      name,
      description: str(fd, "description"),
      level: level && level in programLevels ? level : null,
      goal: str(fd, "goal"),
      days_per_week: perWeek,
      duration_weeks: num(fd, "duration_weeks"),
      member_id: memberId,
      is_template: !memberId,
    })
    .select("id")
    .single();
  if (error) fail(back, dbMessage(error));
  const { t } = await getI18n();
  const titles = (str(fd, "day_titles") ?? "").split(",").map((x) => x.trim());
  const { error: daysError } = await supabase.from("program_days").insert(
    Array.from({ length: perWeek }, (_, i) => ({ program_id: data.id, week: 1, day: i + 1, title: titles[i] || t("Ημέρα {n}", { n: i + 1 }) })),
  );
  if (daysError) fail(`/programs/${data.id}`, dbMessage(daysError));
  if (memberId) revalidatePath(`/members/${memberId}`);
  redirect(`/programs/${data.id}`);
}

/** Adds the days still missing from week 1 when "days per week" goes up. */
async function fillWeekOne(supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"], programId: string, perWeek: number) {
  const { data: existing } = await supabase.from("program_days").select("day").eq("program_id", programId).eq("week", 1);
  const have = new Set((existing ?? []).map((d) => d.day));
  const { t } = await getI18n();
  const missing = Array.from({ length: perWeek }, (_, i) => i + 1).filter((n) => !have.has(n));
  if (missing.length) {
    await supabase.from("program_days").insert(missing.map((n) => ({ program_id: programId, week: 1, day: n, title: t("Ημέρα {n}", { n }) })));
  }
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

/** The prescription fields of one exercise in a program, as Trainerize offers them. */
function prescription(fd: FormData) {
  return {
    sets: num(fd, "sets"),
    reps: str(fd, "reps"),
    duration: str(fd, "duration"),
    distance: str(fd, "distance"),
    load: str(fd, "load"),
    tempo: str(fd, "tempo"),
    rest_seconds: num(fd, "rest_seconds"),
    superset: str(fd, "superset")?.toUpperCase() ?? null,
    note: str(fd, "note"),
  };
}

export async function addProgramExercise(programId: string, dayId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  // Αν γράφτηκε όνομα χωρίς να επιλεγεί από τη λίστα, παίρνουμε την καλύτερη αντιστοιχία.
  const typed = str(fd, "exercise_query");
  let exerciseId = str(fd, "exercise_id");
  if (!exerciseId && typed && str(fd, "create_new")) {
    // Ο γυμναστής έγραψε δική του άσκηση που δεν υπάρχει στο ασκησιολόγιο: τη δημιουργούμε.
    const { data: made, error: makeError } = await supabase.from("exercises").insert({ name: typed }).select("id").single();
    if (makeError) fail(back, dbMessage(makeError));
    exerciseId = made.id;
    revalidatePath("/exercises");
  }
  if (!exerciseId && typed) exerciseId = (await searchExercises(typed))[0]?.id ?? null;
  if (!exerciseId) fail(back, typed ? "Δεν βρέθηκε τέτοια άσκηση. Δοκιμάστε άλλη λέξη (π.χ. squat, πιέσεις, κωπηλατική)." : "Γράψτε το όνομα μιας άσκησης.");
  const { data: lastRow } = await supabase
    .from("program_exercises")
    .select("position")
    .eq("program_day_id", dayId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("program_exercises").insert({
    program_day_id: dayId,
    exercise_id: exerciseId,
    position: (lastRow?.position ?? -1) + 1,
    ...prescription(fd),
  });
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

export async function updateProgramExercise(programId: string, rowId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const { error } = await supabase.from("program_exercises").update(prescription(fd)).eq("id", rowId);
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

/** Swaps an exercise with its neighbour in the same day (dir -1 = up, 1 = down). */
export async function moveProgramExercise(programId: string, dayId: string, rowId: string, dir: number) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const { data: rows } = await supabase
    .from("program_exercises")
    .select("id, position")
    .eq("program_day_id", dayId)
    .order("position")
    .order("id");
  const list = rows ?? [];
  const i = list.findIndex((r) => r.id === rowId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  for (const [k, r] of list.entries()) {
    if (r.position !== k) {
      const { error } = await supabase.from("program_exercises").update({ position: k }).eq("id", r.id);
      if (error) fail(back, dbMessage(error));
    }
  }
  revalidatePath(back);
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
  const perWeek = num(fd, "days_per_week");
  const { data: before } = await supabase.from("programs").select("days_per_week").eq("id", programId).single();
  const { error } = await supabase
    .from("programs")
    .update({
      name,
      description: str(fd, "description"),
      level: level && ["beginner", "intermediate", "advanced", "elite"].includes(level) ? level : null,
      goal: str(fd, "goal"),
      sport: str(fd, "sport"),
      condition: str(fd, "condition"),
      days_per_week: perWeek,
      duration_weeks: num(fd, "duration_weeks"),
      notes: str(fd, "notes"),
    })
    .eq("id", programId);
  if (error) fail(back, dbMessage(error));
  // More days per week than before: add the empty days to week 1 so they are ready to fill.
  if (perWeek && perWeek <= 7 && perWeek > (before?.days_per_week ?? 0)) await fillWeekOne(supabase, programId, perWeek);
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
    .select("name, description, level, goal, sport, condition, days_per_week, duration_weeks, notes, program_days(week, day, title, program_exercises(exercise_id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset))")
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

const PRESCRIPTION_COLUMNS = "exercise_id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset";

/** Changes a day's week, number and title. */
export async function updateDay(programId: string, dayId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const week = num(fd, "week");
  const day = num(fd, "day");
  if (!week || !day || week < 1 || day < 1) fail(back, "Η εβδομάδα και η ημέρα πρέπει να είναι από 1 και πάνω.");
  const { data: taken } = await supabase
    .from("program_days")
    .select("id")
    .eq("program_id", programId)
    .eq("week", week)
    .eq("day", day)
    .neq("id", dayId)
    .maybeSingle();
  if (taken) fail(back, "Υπάρχει ήδη ημέρα με αυτή την εβδομάδα και αριθμό.");
  const { error } = await supabase.from("program_days").update({ week, day, title: str(fd, "title") }).eq("id", dayId);
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

/** Copies one day, with all its exercises and prescriptions, to another week/day of the same program. */
export async function copyDay(programId: string, dayId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const week = num(fd, "week");
  const day = num(fd, "day");
  if (!week || !day || week < 1 || day < 1) fail(back, "Η εβδομάδα και η ημέρα πρέπει να είναι από 1 και πάνω.");
  const { data: taken } = await supabase
    .from("program_days")
    .select("id")
    .eq("program_id", programId)
    .eq("week", week)
    .eq("day", day)
    .maybeSingle();
  if (taken) fail(back, "Υπάρχει ήδη ημέρα με αυτή την εβδομάδα και αριθμό.");
  const { data: src } = await supabase
    .from("program_days")
    .select(`title, program_exercises(${PRESCRIPTION_COLUMNS})`)
    .eq("id", dayId)
    .single();
  if (!src) fail(back, "Η ημέρα δεν βρέθηκε.");
  await insertDay(supabase, back, programId, week, day, str(fd, "title") ?? src.title, src.program_exercises as Record<string, unknown>[]);
  revalidatePath(back);
  redirect(back);
}

/** Copies every day of one week (exercises included) into another, empty week of the same program. */
export async function copyWeek(programId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${programId}`;
  const from = num(fd, "from_week");
  const to = num(fd, "to_week");
  if (!from || !to || to < 1) fail(back, "Διάλεξε από ποια σε ποια εβδομάδα.");
  if (from === to) fail(back, "Διάλεξε διαφορετική εβδομάδα προορισμού.");
  const { data: days } = await supabase
    .from("program_days")
    .select(`week, day, title, program_exercises(${PRESCRIPTION_COLUMNS})`)
    .eq("program_id", programId)
    .in("week", [from, to]);
  const source = (days ?? []).filter((d) => d.week === from);
  if (!source.length) fail(back, "Η εβδομάδα που διάλεξες δεν έχει ημέρες.");
  if ((days ?? []).some((d) => d.week === to)) fail(back, "Η εβδομάδα προορισμού έχει ήδη ημέρες. Διάλεξε κενή εβδομάδα.");
  for (const d of source.sort((a, b) => a.day - b.day)) {
    await insertDay(supabase, back, programId, to, d.day, d.title, d.program_exercises as Record<string, unknown>[]);
  }
  revalidatePath(back);
  redirect(back);
}

async function insertDay(
  supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"],
  back: string,
  programId: string,
  week: number,
  day: number,
  title: string | null,
  exercises: Record<string, unknown>[],
) {
  const { data: created, error } = await supabase
    .from("program_days")
    .insert({ program_id: programId, week, day, title })
    .select("id")
    .single();
  if (error || !created) fail(back, error ? dbMessage(error) : "Αποτυχία αντιγραφής ημέρας.");
  if (exercises.length) {
    const { error: exError } = await supabase
      .from("program_exercises")
      .insert(exercises.map((r) => ({ ...r, program_day_id: created.id })));
    if (exError) fail(back, dbMessage(exError));
  }
}

/** Gives a member their own copy of a ready-made program (from the program page). */
export async function assignTemplate(templateId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/programs/${templateId}`;
  const memberId = str(fd, "member_id");
  if (!memberId) fail(back, "Επιλέξτε μέλος.");
  const { data, error } = await supabase.rpc("assign_program", { template_id: templateId, target_member: memberId });
  if (error) fail(back, dbMessage(error));
  revalidatePath(`/members/${memberId}`);
  redirect(`/programs/${data}`);
}

export type ExerciseOption = { id: string; name: string; name_en: string | null; muscle_group: string | null; equipment: string | null };

/** A word cut back to its stem, so «πίεση» finds «πιέσεις», «κάθισμα» finds «καθίσματα» and «squats» finds «squat». */
function stem(term: string) {
  if (/[α-ω]/.test(term)) return term.length >= 5 ? term.slice(0, Math.max(4, term.length - 3)) : term;
  return term.length >= 5 ? term.replace(/(es|s)$/, "") : term;
}

type ExerciseRow = { id: string; name: string; name_en: string | null; muscle_group: string | null; equipment: string | null };

/**
 * Exercise search for the program editor's picker: the 30 best matches, in the visitor's language.
 * The library has thousands of variants, so the plain exercises (exact name, name that starts or ends with
 * the words typed, fewest words) are fetched separately and put first, instead of being lost among variants.
 */
export async function searchExercises(q: string): Promise<ExerciseOption[]> {
  const terms = searchTerms(String(q ?? ""));
  if (!terms.length) return [];
  const { supabase } = await requireStaff();
  const { t, lang } = await getI18n();
  const phrase = terms.join(" ");
  const stems = terms.map(stem);
  const stemmed = stems.join(" ");
  const cols = "id, name, name_en, muscle_group, equipment";
  const base = () => supabase.from("exercises").select(cols);
  let all = base().limit(400);
  for (const s of stems) all = all.like("search", `%${s}%`);
  const results = await Promise.all([
    base().ilike("name_en", phrase).limit(5),
    base().ilike("name_en", `${stemmed}%`).limit(60),
    base().ilike("name_en", `% ${stemmed}%`).limit(60),
    base().like("search", `${stemmed}%`).limit(60),
    all,
  ]);
  const rows = new Map<string, ExerciseRow>();
  for (const r of results) for (const e of (r.data ?? []) as ExerciseRow[]) rows.set(e.id, e);

  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const rank = (e: ExerciseRow) => {
    const gr = fold(e.name);
    const en = (e.name_en ?? "").toLowerCase();
    if (gr === phrase || en === phrase) return 0;
    if (gr.startsWith(stems[0]) || en.startsWith(stemmed) || en.includes(` ${stemmed}`)) return 1;
    if (stems.every((s) => gr.includes(s) || en.includes(s))) return 2;
    return 3;
  };
  return [...rows.values()]
    .map((e) => ({ e, name: exerciseName(e, lang), r: rank(e), w: Math.min(words(e.name), words(e.name_en ?? e.name)) }))
    .sort((a, b) => a.r - b.r || a.w - b.w || a.name.length - b.name.length)
    .slice(0, 30)
    .map(({ e, name }) => ({ id: e.id, name, name_en: lang === "en" ? e.name : e.name_en, muscle_group: e.muscle_group && t(e.muscle_group), equipment: e.equipment && t(e.equipment) }));
}

/** Which week of a long program the builder shows (kept for a day, so it stays after every save). */
export async function showWeek(programId: string, week: number | null) {
  await requireStaff();
  (await cookies()).set("pweek", `${programId}:${week ?? "all"}`, { path: "/programs", maxAge: 86400, sameSite: "lax" });
  revalidatePath(`/programs/${programId}`);
}

/** The library's «add to day» mode: which day it adds to, for the banner and the ✓ marks. */
export async function libraryTarget(dayId: string) {
  const { supabase } = await requireStaff();
  const { data } = await supabase
    .from("program_days")
    .select("id, week, day, title, programs(id, name), program_exercises(exercise_id)")
    .eq("id", dayId)
    .maybeSingle();
  if (!data) return null;
  const program = data.programs as unknown as { id: string; name: string };
  return {
    dayId: data.id,
    week: data.week,
    day: data.day,
    title: data.title,
    programId: program.id,
    programName: program.name,
    exerciseIds: new Set(((data.program_exercises ?? []) as { exercise_id: string }[]).map((r) => r.exercise_id)),
  };
}

/** One tap from the exercise library: adds the exercise to the day with the usual 3 × 10, rest 60″ (changed later in the program). */
export async function addFromLibrary(dayId: string, exerciseId: string, back: string) {
  const { supabase } = await requireStaff();
  const safeBack = back.startsWith("/exercises") ? back : "/exercises";
  const { data: day } = await supabase.from("program_days").select("program_id").eq("id", dayId).maybeSingle();
  if (!day) fail(safeBack, "Η ημέρα του προγράμματος δεν βρέθηκε.");
  const { data: lastRow } = await supabase
    .from("program_exercises")
    .select("position")
    .eq("program_day_id", dayId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("program_exercises").insert({
    program_day_id: dayId,
    exercise_id: exerciseId,
    position: (lastRow?.position ?? -1) + 1,
    sets: 3,
    reps: "10",
    rest_seconds: 60,
  });
  if (error) fail(safeBack, dbMessage(error));
  revalidatePath(`/programs/${day.program_id}`);
  revalidatePath(safeBack.split("?")[0]);
}
