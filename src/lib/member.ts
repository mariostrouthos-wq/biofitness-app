import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { HEALTH_FORM_VERSION } from "@/lib/health-form";

export type MemberRow = { id: string; full_name: string; email: string | null; trainer_id: string | null };

/**
 * For the client app: the signed-in client and their member record (null if the account is not linked yet).
 * Until the member signs the current health declaration, every page sends them to /me/health
 * (pass `{ health: false }` on the pages that must stay open: the declaration itself and the account page).
 */
export async function requireMember({ health = true }: { health?: boolean } = {}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const supabase = await createClient();
  // Staff (owner, trainers) see the client app with their own test member ("try as a client").
  const test = profile.role !== "client";
  const { data: memberId, error } = await supabase.rpc(test ? "my_test_member" : "link_my_member");
  if (test && error) redirect("/");
  const { data: member } = memberId
    ? await supabase.from("members").select("id, full_name, email, trainer_id").eq("id", memberId).maybeSingle()
    : { data: null };
  if (health && member && !(await hasSignedHealth(supabase, member.id))) redirect("/me/health");
  return { profile, supabase, member: member as MemberRow | null, test };
}

/** Whether the member signed the current version of the health declaration. */
export async function hasSignedHealth(supabase: Awaited<ReturnType<typeof createClient>>, memberId: string) {
  const { data, error } = await supabase
    .from("health_declarations")
    .select("id")
    .eq("member_id", memberId)
    .eq("form_version", HEALTH_FORM_VERSION)
    .limit(1);
  // Before the new SQL is run the table does not exist: then nobody is asked yet.
  if (error) return true;
  return data.length > 0;
}

export type PlanExercise = {
  id: string;
  position: number;
  sets: number | null;
  reps: string | null;
  duration: string | null;
  distance: string | null;
  load: string | null;
  tempo: string | null;
  rest_seconds: number | null;
  superset: string | null;
  note: string | null;
  exercises: {
    id: string;
    name: string;
    name_en: string | null;
    youtube_url: string | null;
    image_urls: string[] | null;
    instructions: string | null;
    instructions_en: string | null;
    muscle_group: string | null;
    equipment: string | null;
  };
};
export type PlanDay = { id: string; week: number; day: number; title: string | null; program_exercises: PlanExercise[] };
export type Plan = { id: string; created_at: string; name: string; description: string | null; notes: string | null; days_per_week: number | null; duration_weeks: number | null; days: PlanDay[] };

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The member's current (most recently assigned) program, days in order. */
export async function currentPlan(supabase: Supabase, memberId: string): Promise<Plan | null> {
  const { data } = await supabase
    .from("programs")
    .select(
      "id, created_at, name, description, notes, days_per_week, duration_weeks, program_days(id, week, day, title, program_exercises(id, position, sets, reps, duration, distance, load, tempo, rest_seconds, superset, note, exercises(id, name, name_en, youtube_url, image_urls, instructions, instructions_en, muscle_group, equipment)))",
    )
    .eq("member_id", memberId)
    .eq("is_template", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const days = (data.program_days as unknown as PlanDay[]).sort((a, b) => a.week - b.week || a.day - b.day);
  for (const d of days) d.program_exercises.sort((a, b) => a.position - b.position);
  return { id: data.id, created_at: data.created_at, name: data.name, description: data.description, notes: data.notes, days_per_week: data.days_per_week, duration_weeks: data.duration_weeks, days };
}

/** The day after the last one the member completed (wraps around); the first day if none. */
export function nextDay(plan: Plan, lastDayId: string | null) {
  if (!plan.days.length) return null;
  const i = plan.days.findIndex((d) => d.id === lastDayId);
  return plan.days[(i + 1) % plan.days.length];
}

export const dayLabel = (d: { week: number; day: number; title: string | null }, t: (s: string, v?: Record<string, string | number>) => string) =>
  (d.title ? t(d.title) : t("Ημέρα {n}", { n: d.day }));

/** Days between two dates or timestamps (yyyy-mm-dd or ISO). */
export const daysBetween = (from: string, to: string) => Math.floor((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86400000);

/** Every 5 weeks (within the usual 4-6) the member answers the questionnaire again, and when the program ends. */
export const REASSESS_DAYS = 35;

/**
 * Where the member stands with the questionnaire: "pending" (the coach has not reviewed it yet),
 * "first" (no program and no questionnaire yet), "due" (time for a reassessment) or null.
 */
export function reassessment(
  plan: { created_at: string; duration_weeks: number | null } | null,
  last: { status: string; created_at: string } | null,
  today: string,
): "pending" | "first" | "due" | null {
  if (last?.status === "pending") return "pending";
  if (!plan) return last ? null : "first";
  const since = last && last.created_at > plan.created_at ? last.created_at : plan.created_at;
  if (daysBetween(since, today) >= REASSESS_DAYS) return "due";
  if (plan.duration_weeks && daysBetween(plan.created_at, today) >= plan.duration_weeks * 7 && daysBetween(since, today) >= 7) return "due";
  return null;
}

/** Deload weeks of a generated program: the engine notes the deload on their first exercise (see DELOAD_NOTE in weeks.ts). */
export const isDeload = (d: PlanDay) => d.program_exercises.some((r) => r.note?.startsWith("Εβδομάδα αποφόρτισης")); // i18n-ignore

/**
 * Where the member is in the program: the weeks, the days done (with the date of the last time),
 * and the week of the next workout.
 */
export function planProgress(plan: Plan, sessions: { program_day_id: string | null; performed_on: string }[]) {
  const ids = new Set(plan.days.map((d) => d.id));
  const done = new Map<string, string>();
  for (const s of sessions) if (s.program_day_id && ids.has(s.program_day_id) && !done.has(s.program_day_id)) done.set(s.program_day_id, s.performed_on);
  const last = sessions.find((s) => s.program_day_id && ids.has(s.program_day_id));
  const next = nextDay(plan, last?.program_day_id ?? null);
  const weeks = [...new Set(plan.days.map((d) => d.week))].map((w) => {
    const days = plan.days.filter((d) => d.week === w);
    return { week: w, days, deload: days.some(isDeload), done: days.every((d) => done.has(d.id)) };
  });
  return { weeks, done, next, total: plan.days.length, finished: plan.days.length > 0 && plan.days.every((d) => done.has(d.id)) };
}
