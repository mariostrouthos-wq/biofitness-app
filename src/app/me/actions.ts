"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { currentPlan, requireMember } from "@/lib/member";
import { hasHealthData, sanitizeProfile, splitProfile } from "@/lib/engine";
import { swapChoices } from "@/lib/swap";
import { getI18n } from "@/lib/i18n/server";
import { FNP_CONSENT } from "@/lib/fnp";

const number = (v: FormDataEntryValue | null) => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** The coach sees a hard day (from the check before the workout) in the session's note. */
const withReadiness = (note: string | null, ready: FormDataEntryValue | null) =>
  ready === "low" ? ["🌙 Δύσκολη μέρα (ύπνος/πιάσιμο/ενέργεια): πιο ελαφριά προπόνηση.", note].filter(Boolean).join(" ") : note;

/** Saves a finished workout: one session plus one log row per set the member filled in. */
export async function finishWorkout(dayId: string, fd: FormData) {
  const { supabase, member } = await requireMember();
  const back = `/me/workout/${dayId}`;
  if (!member) redirect("/me");
  const { data: day } = await supabase
    .from("program_days")
    .select("id, day, title, programs!inner(member_id), program_exercises(id, exercise_id)")
    .eq("id", dayId)
    .maybeSingle();
  if (!day || (day.programs as unknown as { member_id: string }).member_id !== member.id) fail(back, "Η προπόνηση δεν βρέθηκε.");

  const { data: session, error } = await supabase
    .from("workout_sessions")
    .insert({ member_id: member.id, program_day_id: dayId, title: day.title ?? `Ημέρα ${day.day}`, note: withReadiness(str(fd, "note"), fd.get("ready")) })
    .select("id")
    .single();
  if (error || !session) fail(back, "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");

  const rows = [];
  for (const pe of day.program_exercises as { id: string; exercise_id: string }[]) {
    const pain = fd.get(`pain:${pe.id}`) === "on";
    for (let s = 1; s <= 10; s++) {
      const weight = number(fd.get(`kg:${pe.id}:${s}`));
      const reps = number(fd.get(`reps:${pe.id}:${s}`));
      const secs = number(fd.get(`sec:${pe.id}:${s}`));
      if (weight == null && reps == null && secs == null && !(s === 1 && pain)) continue;
      rows.push({
        member_id: member.id,
        session_id: session.id,
        program_exercise_id: pe.id,
        exercise_id: pe.exercise_id,
        set_number: s,
        weight_kg: weight != null ? Math.min(weight, 9999) : null,
        reps: reps != null ? Math.round(reps) : null,
        duration_seconds: secs != null ? Math.round(secs) : null,
        pain, // on every row: a key that only some rows have is sent as null for the others, and the save is refused
      });
    }
  }
  if (rows.length) {
    let { error: logError } = await supabase.from("workout_logs").insert(rows);
    // Before migration 20261205000100 there is no pain column: save the sets without it.
    if (logError && (logError.code === "PGRST204" || logError.code === "42703")) {
      ({ error: logError } = await supabase.from("workout_logs").insert(rows.map((x) => { const y: Partial<typeof x> = { ...x }; delete y.pain; return y; })));
    }
    if (logError) {
      await supabase.from("workout_sessions").delete().eq("id", session.id);
      fail(back, "Δεν αποθηκεύτηκε. Ελέγξτε τους αριθμούς και δοκιμάστε ξανά.");
    }
  }
  revalidatePath("/me");
  redirect(`/me?done=${session.id}`);
}

export async function deleteWorkout(sessionId: string) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  await supabase.from("workout_sessions").delete().eq("id", sessionId).eq("member_id", member.id);
  revalidatePath("/me/history");
}

export async function sendMessage(fd: FormData) {
  const { supabase, member, profile } = await requireMember();
  if (!member) redirect("/me");
  const body = str(fd, "body");
  if (!body) redirect("/me/messages");
  const { error } = await supabase.from("messages").insert({ member_id: member.id, sender_id: profile.id, body: body.slice(0, 4000) });
  if (error) fail("/me/messages", "Το μήνυμα δεν στάλθηκε. Δοκιμάστε ξανά.");
  revalidatePath("/me/messages");
  redirect("/me/messages");
}

export type TestInput = { exercise_id: string; kg: number | null; reps: number | null };

/**
 * The member's questionnaire (first time or reassessment): saved as a request the coach reviews before
 * it becomes the profile. Health data only with the member's own consent. Strength tests are saved too.
 */
export async function submitQuestionnaire(raw: unknown, consent: boolean, tests: TestInput[], note: string): Promise<{ error: string | null }> {
  const { supabase, member } = await requireMember();
  const { t } = await getI18n();
  if (!member) return { error: t("Ο λογαριασμός σας δεν έχει συνδεθεί ακόμα με μέλος.") };
  const profile = sanitizeProfile(raw);
  if (hasHealthData(profile) && !consent) return { error: t("Για τα στοιχεία υγείας χρειάζεται η συγκατάθεσή σας.") };
  const { general, health } = splitProfile(profile);
  const { error } = await supabase.from("profile_requests").insert({
    member_id: member.id,
    profile: general,
    health,
    health_consent_at: Object.keys(health).length ? new Date().toISOString() : null,
    note: note.trim().slice(0, 2000) || null,
  });
  if (error) return { error: error.code === "42P01" || error.code === "PGRST205" ? t("Το ερωτηματολόγιο δεν είναι διαθέσιμο ακόμα. Ενημερώστε τον προπονητή σας.") : t("Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.") };
  const rows = (Array.isArray(tests) ? tests : []).slice(0, 8)
    .filter((x) => typeof x?.exercise_id === "string" && Number(x.kg) > 0 && Number(x.reps) >= 1 && Number(x.reps) <= 30)
    .map((x) => ({ member_id: member.id, exercise_id: x.exercise_id, weight_kg: Math.min(Number(x.kg), 1000), reps: Math.round(Number(x.reps)) }));
  if (rows.length) await supabase.from("fitness_tests").insert(rows);
  revalidatePath("/me");
  return { error: null };
}

/** The member swaps an exercise of their program for one of the offered options (this day and later weeks). */
export async function swapExercise(dayId: string, programExerciseId: string, toExerciseId: string, fd: FormData) {
  const { supabase, member } = await requireMember();
  const back = `/me/workout/${dayId}`;
  if (!member) redirect("/me");
  const plan = await currentPlan(supabase, member.id);
  const row = plan?.days.find((d) => d.id === dayId)?.program_exercises.find((r) => r.id === programExerciseId);
  if (!row) fail(back, "Η άσκηση δεν βρέθηκε.");
  const reason = String(fd.get(`why:${programExerciseId}`) ?? "other");
  // Only an offered option: the same movement, same level or easier.
  const options = swapChoices(row.exercises.name_en ?? row.exercises.name);
  const { data: target } = await supabase.from("exercises").select("id, name_en").eq("id", toExerciseId).maybeSingle();
  if (!target?.name_en || !options.some((o) => o.toLowerCase() === target.name_en!.toLowerCase())) fail(back, "Διαλέξτε μία από τις προτεινόμενες ασκήσεις.");
  const { error } = await supabase.rpc("swap_my_exercise", { p_program_exercise: programExerciseId, p_exercise: toExerciseId, p_reason: reason });
  if (error) fail(back, "Η αλλαγή δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath(back);
  revalidatePath("/me/program");
  redirect(`${back}?swapped=1`);
}


const CHAT_CHANNELS = ["email", "whatsapp", "telegram", "viber", "push"] as const;

/** The member picks where reminders go (empty = wherever the gym's rule says). */
export async function setPreferredChannel(fd: FormData) {
  const { supabase } = await requireMember({ health: false });
  const v = str(fd, "channel");
  const ch = v && (CHAT_CHANNELS as readonly string[]).includes(v) ? v : null;
  const { error } = await supabase.rpc("set_my_preferred_channel", { ch });
  if (error) fail("/me/account", "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");
  revalidatePath("/me/account");
}

/** Disconnects Telegram or Viber; the old connect link stops working. */
export async function unlinkChat(ch: "telegram" | "viber") {
  const { supabase } = await requireMember({ health: false });
  if (ch !== "telegram" && ch !== "viber") return;
  const { error } = await supabase.rpc("unlink_my_chat", { ch });
  if (error) fail("/me/account", "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");
  revalidatePath("/me/account");
}

/**
 * The member agreed to connect Fit&NutriPlans: gives a one-time code (15 minutes) that the other app swaps for its own key.
 * `pain`: whether the coach may also see where an exercise hurt (health data, so a separate yes).
 */
export async function connectFitNutriPlans(pain: boolean): Promise<string | null> {
  const { supabase, member } = await requireMember({ health: false });
  if (!member) return null;
  const { data, error } = await supabase.rpc("fnp_link_code", { p_consent: FNP_CONSENT, p_pain: pain === true });
  return error || typeof data !== "string" ? null : data;
}

/** The member allows or stops sharing where an exercise hurt. */
export async function setFnpPain(on: boolean) {
  const { supabase } = await requireMember({ health: false });
  const { error } = await supabase.rpc("fnp_set_pain", { p_on: on === true });
  if (error) fail("/me/account", "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");
  revalidatePath("/me/account");
}

/** Disconnects Fit&NutriPlans: every key of this member stops working. */
export async function unlinkFitNutriPlans() {
  const { supabase } = await requireMember({ health: false });
  const { error } = await supabase.rpc("fnp_link_revoke");
  if (error) fail("/me/account", "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");
  revalidatePath("/me/account");
}
