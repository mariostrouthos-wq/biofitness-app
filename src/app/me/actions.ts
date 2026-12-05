"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { requireMember } from "@/lib/member";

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
        ...(pain ? { pain: true } : {}),
      });
    }
  }
  if (rows.length) {
    let { error: logError } = await supabase.from("workout_logs").insert(rows);
    // Before migration 20261205000100 there is no pain column: save the sets without it.
    if (logError && (logError.code === "PGRST204" || logError.code === "42703")) {
      ({ error: logError } = await supabase.from("workout_logs").insert(rows.map((x) => { const y = { ...x }; delete y.pain; return y; })));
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
