"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage } from "@/lib/actions";
import { today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName, makeT } from "@/lib/i18n/core";
import {
  ENGINE_EXERCISES, ENGINE_VERSION, GOAL_LABEL, LEVEL_DB, LEVEL_LABEL, REGION_LABEL,
  expandWeeks, generate, hasHealthData, phaseSummary, render, sanitizeProfile, splitProfile, type Item, type LibraryEntry, type Result,
  citedSources, learnPrefs, loadFromTest, nextLoad, profileFromText, sourceLabel, sportOf, type Profile, type Source,
} from "@/lib/engine";
import { aiProfile, type ChatTurn } from "@/lib/ai-coach";
import LIBRARY from "@/lib/engine/library.json";
import { youtubeSearchUrl } from "@/lib/library";
import { prescriptionParts } from "../../../programs/[id]/prescription";
import { currentPlan } from "@/lib/member";
import { historyByExercise, type LogRow } from "@/lib/progress";

type Supabase = Awaited<ReturnType<typeof requireStaff>>["supabase"];
type Ex = { id: string; name: string; name_en: string; youtube_url: string | null };

/** The engine's exercises that exist in the database, by lower-case English name. */
async function catalog(supabase: Supabase) {
  const { data } = await supabase.from("exercises").select("id, name, name_en, youtube_url").in("name_en", ENGINE_EXERCISES);
  return new Map((data ?? []).map((e) => [e.name_en!.toLowerCase(), e as Ex]));
}

const dose = (x: Item) => ({
  sets: x.sets, reps: x.reps, duration: x.duration, distance: x.distance, load: x.load, tempo: x.tempo, rest_seconds: x.rest, superset: x.superset, note: x.note,
});

export type Preview = {
  name: string;
  meta: string;
  needsClearance: boolean;
  warnings: string[];
  reasons: string[];
  progression: string[];
  learned: string[];
  phases: string[];
  weeklySets: [string, number][];
  rehab: { region: string; programs: { id: string; name: string }[] }[];
  checks: { text: string; status: "ok" | "fixed" | "warn" }[];
  sources: Source[];
  days: { title: string; muscles: string[]; items: { name: string; video: string; dose: string; superset: string | null; why: string | null; warm: boolean }[] }[];
};

/**
 * Runs the engine with the whole tagged library. Library variants are looked up only once chosen
 * (the database may not hold all of them yet): any that is missing is left out and the engine runs again.
 */
async function run(supabase: Supabase, raw: unknown, variant: number, memberId?: string) {
  const base = sanitizeProfile(raw);
  const learnt = await learned(supabase, memberId, base.prefs);
  const profile = { ...base, prefs: learnt.prefs };
  const exercises = await catalog(supabase);
  const missing = new Set(ENGINE_EXERCISES.map((n) => n.toLowerCase()).filter((n) => !exercises.has(n)));
  const input = { profile, library: LIBRARY as LibraryEntry[], variant: Math.max(0, Math.floor(variant) || 0), today: today() };
  let result = generate({ ...input, missing });
  for (let tries = 0; tries < 4; tries++) {
    const unknown = [...new Set(result.days.flatMap((d) => d.items.flatMap((x) => [x.ex, ...(x.alt ?? [])])))].filter((n) => !exercises.has(n.toLowerCase()));
    if (!unknown.length) break;
    const { data } = await supabase.from("exercises").select("id, name, name_en, youtube_url").in("name_en", unknown);
    for (const e of data ?? []) exercises.set(e.name_en!.toLowerCase(), e as Ex);
    const notFound = unknown.filter((n) => !exercises.has(n.toLowerCase()));
    if (!notFound.length) break;
    notFound.forEach((n) => missing.add(n.toLowerCase()));
    result = generate({ ...input, missing });
  }
  return { profile, result, exercises, learnt: learnt.msgs };
}

/**
 * What the engine learns before it chooses: the member's swaps, pain reports and stalls, plus the gym's
 * exercise preferences (coach settings). Tables that do not exist yet give nothing.
 */
async function learned(supabase: Supabase, memberId: string | undefined, own: Record<string, number> | undefined) {
  const since = new Date(Date.parse(today()) - 120 * 86400000).toISOString().slice(0, 10);
  const nameOf = (e: unknown) => (e as { name_en: string | null } | null)?.name_en ?? null;
  const [settings, swaps, logs, plan] = await Promise.all([
    supabase.from("engine_settings").select("value").eq("key", "prefs").maybeSingle(),
    memberId ? supabase.from("exercise_swaps").select("reason, from:exercises!exercise_swaps_from_exercise_id_fkey(name_en), to:exercises!exercise_swaps_to_exercise_id_fkey(name_en)").eq("member_id", memberId).gte("created_at", since) : Promise.resolve({ data: [] }),
    // "*": the pain column may not exist yet.
    memberId ? supabase.from("workout_logs").select("*, exercises(name_en)").eq("member_id", memberId).gte("performed_on", since).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(3000) : Promise.resolve({ data: [] }),
    memberId ? currentPlan(supabase, memberId) : Promise.resolve(null),
  ]);
  const gym = (settings.data?.value ?? {}) as Record<string, number>;
  const swapRows = (swaps.data ?? []) as { reason: string; from: unknown; to: unknown }[];
  const logRows = (logs.data ?? []) as (LogRow & { exercises: unknown })[];
  const enOf = new Map(logRows.map((l) => [l.exercise_id, nameOf(l.exercises)]));
  const history = historyByExercise(logRows);
  const stalled: string[] = [];
  for (const d of plan?.days ?? []) {
    for (const r of d.program_exercises) {
      const tip = nextLoad(r, history.get(r.exercises.id) ?? []);
      if (tip?.action === "down" && r.exercises.name_en) stalled.push(r.exercises.name_en);
    }
  }
  return learnPrefs({
    gym,
    swappedFrom: swapRows.map((s) => ({ name: nameOf(s.from) ?? "", reason: s.reason })).filter((s) => s.name),
    swappedTo: swapRows.map((s) => nameOf(s.to)).filter((n): n is string => !!n),
    pain: logRows.filter((l) => l.pain).map((l) => enOf.get(l.exercise_id)).filter((n): n is string => !!n),
    stalled,
    own,
  });
}

/** Program preview in the visitor's language (nothing is saved). */
export async function previewProgram(memberId: string, raw: unknown, variant: number): Promise<Preview> {
  const { supabase } = await requireStaff();
  const { t, lang } = await getI18n();
  const { result, exercises, learnt } = await run(supabase, raw, variant, memberId);
  const nameOf = (n: string) => { const e = exercises.get(n.toLowerCase()); return e ? exerciseName(e, lang) : n; };
  const r = (msg: Parameters<typeof render>[0]) => render(msg, t, nameOf);
  // With its sources: "… [ACSM 2009, Schoenfeld 2017]".
  const rs = (msg: Parameters<typeof render>[0]) => (msg.src?.length ? `${r(msg)} [${t(sourceLabel(msg.src))}]` : r(msg));
  const checks = result.checks ?? [];

  const rehab: Preview["rehab"] = [];
  if (result.rehab.length) {
    const { data } = await supabase.from("programs").select("id, name, condition").eq("is_template", true).like("library_key", "rehab-%").in("condition", result.rehab.map((x) => REGION_LABEL[x]));
    for (const region of result.rehab) {
      rehab.push({ region: t(REGION_LABEL[region]), programs: (data ?? []).filter((p) => p.condition === REGION_LABEL[region]).map((p) => ({ id: p.id, name: t(p.name) })) });
    }
  }
  return {
    name: r(result.name),
    meta: t("{weeks} εβδομάδες · {days} ημέρες/εβδομάδα · επίπεδο: {level}", { weeks: result.weeks, days: result.days_per_week, level: t(LEVEL_LABEL[result.level]) }),
    needsClearance: result.needsClearance,
    warnings: result.warnings.map(rs),
    reasons: result.reasons.map(rs),
    progression: result.progression.map(rs),
    learned: learnt.map(r),
    checks: checks.map((c) => ({ text: rs(c.msg), status: c.status })),
    sources: citedSources([...result.warnings, ...result.reasons, ...result.progression, ...checks.map((c) => c.msg)]).map((x) => ({ ...x, short: t(x.short), cite: t(x.cite) })),
    phases: phaseSummary(result).map(r),
    weeklySets: Object.entries(result.weeklySets).sort((a, b) => b[1] - a[1]).map(([k, v]) => [t(k), v]),
    rehab,
    days: result.days.map((d) => ({
      title: t(d.title),
      muscles: d.muscles.map((x) => t(x)),
      items: d.items.map((x) => ({
        name: nameOf(x.ex),
        video: exercises.get(x.ex.toLowerCase())?.youtube_url || youtubeSearchUrl(x.ex, x.ex),
        dose: [...prescriptionParts(dose(x), t), x.note ? t(x.note) : null].filter(Boolean).join(" · "),
        superset: x.superset,
        why: x.why ? r(x.why) : null,
        warm: x.role === "warm" || x.role === "cool",
      })),
    })),
  };
}

/** Saves the profile. Health data only with consent. Returns an error message or null. */
async function store(supabase: Supabase, staffId: string, memberId: string, raw: unknown, consent: boolean) {
  const profile = sanitizeProfile(raw);
  if (hasHealthData(profile) && !consent) return "Για τα στοιχεία υγείας χρειάζεται η συγκατάθεση του μέλους.";
  const { general, health } = splitProfile(profile);
  const { error } = await supabase.from("member_profiles").upsert({
    member_id: memberId,
    profile: general,
    health,
    health_consent_at: Object.keys(health).length ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  });
  if (error) return error.code === "42P01" || error.code === "PGRST205" ? "Το προφίλ δεν αποθηκεύτηκε: λείπει ο πίνακας member_profiles (τρέξτε το νέο SQL στο Supabase)." : dbMessage(error);
  // The member's questionnaire is now reviewed (no table before the new SQL: nothing to do).
  await supabase.from("profile_requests").update({ status: "approved", reviewed_by: staffId, reviewed_at: new Date().toISOString() }).eq("member_id", memberId).eq("status", "pending");
  return null;
}

export async function saveProfile(memberId: string, raw: unknown, consent: boolean): Promise<{ error: string | null }> {
  const { supabase, profile } = await requireStaff();
  const error = await store(supabase, profile.id, memberId, raw, consent);
  if (!error) revalidatePath(`/members/${memberId}`);
  return { error };
}

/** Saves the profile and creates the member's program from the engine. Opens it in the program builder. */
export async function createFromProfile(memberId: string, raw: unknown, variant: number, consent: boolean): Promise<{ error: string | null }> {
  const { supabase, profile: staff } = await requireStaff();
  const profileError = await store(supabase, staff.id, memberId, raw, consent);
  // A missing profiles table must not stop the program: it is reported on the program page instead.
  if (profileError && !profileError.includes("member_profiles")) return { error: profileError };
  const { profile, result, exercises } = await run(supabase, raw, variant, memberId);
  const program = await insertProgram(supabase, memberId, result, exercises);
  if ("error" in program) return { error: program.error };
  await supabase.from("program_generations").insert({
    member_id: memberId, program_id: program.id, engine_version: ENGINE_VERSION, seed: result.seed, variant, profile, result,
  });
  revalidatePath(`/members/${memberId}`);
  redirect(`/programs/${program.id}${profileError ? `?error=${encodeURIComponent(profileError)}` : ""}`);
}

/**
 * A new ready-made program from the programs search: when no program fits the chosen goal, level, days and sport,
 * the engine builds one with those criteria and it is saved in the library (not tied to a member).
 */
export async function createTemplateFromFilters(fd: FormData) {
  const { supabase } = await requireStaff();
  const field = (k: string) => (typeof fd.get(k) === "string" ? String(fd.get(k)).trim() : "");
  const goal = (Object.keys(GOAL_LABEL) as (keyof typeof GOAL_LABEL)[]).find((g) => GOAL_LABEL[g] === field("goal")) ?? null;
  const level = (Object.keys(LEVEL_DB) as (keyof typeof LEVEL_DB)[]).find((l) => LEVEL_DB[l] === field("level")) ?? null;
  const days = Number(field("days")) || null;
  const sport = field("sport") || (sportOf(field("q")) ? field("q") : "");
  const raw = sanitizeProfile({ goal: goal ?? (sport ? "ath" : "fit"), level, days: days ? Math.min(days, 6) : 3, sport: sport || null, place: "gym" });
  // What the coach wrote («γυναίκα 45, πόνος στη μέση, απώλεια βάρους…») goes on top of the chosen filters.
  const wish = field("wish").slice(0, 1500);
  const read = wish ? profileFromText(wish, raw) : null;
  const { result, exercises } = await run(supabase, read?.profile ?? raw, 0);
  const request = read ? { text: wish, understood: read.understood } : undefined;
  const program = await insertProgram(supabase, null, result, exercises, request);
  if ("error" in program) redirect(`/programs?error=${encodeURIComponent(program.error)}`);
  // Kept with the program, so the same search finds it next time.
  const finalSport = read?.profile.sport ?? sport;
  if (finalSport) await supabase.from("programs").update({ sport: finalSport }).eq("id", program.id);
  revalidatePath("/programs");
  redirect(`/programs/${program.id}`);
}

async function insertProgram(supabase: Supabase, memberId: string | null, result: Result, exercises: Map<string, Ex>, request?: { text: string; understood: string[] }): Promise<{ id: string } | { error: string }> {
  // Stored in Greek like every other program; the app translates on display.
  const el = makeT("el");
  const nameOf = (n: string) => exercises.get(n.toLowerCase())?.name ?? n;
  const r = (msg: Parameters<typeof render>[0]) => (msg.src?.length ? `${render(msg, el, nameOf)} [${sourceLabel(msg.src)}]` : render(msg, el, nameOf));
  const description = [
    memberId ? el("Εξατομικευμένο πρόγραμμα από το προφίλ του μέλους.") : el("Πρόγραμμα που δημιουργήθηκε αυτόματα από τα κριτήρια αναζήτησης (στόχος, επίπεδο, ημέρες, άθλημα)."),
    ...(request ? ["", `${el("Ζητήθηκε:")} «${request.text}»`, ...(request.understood.length ? [el("Τι λήφθηκε υπόψη:"), ...request.understood.map((u) => "• " + u)] : [])] : []),
    ...(result.warnings.length ? ["", el("Προσοχή:"), ...result.warnings.map((w) => "• " + r(w))] : []),
    "", el("Γιατί έτσι:"), ...result.reasons.map((w) => "• " + r(w)),
    "", el("Πρόοδος ανά εβδομάδα:"), ...result.progression.map((w) => "• " + r(w)),
    ...((result.checks ?? []).length ? ["", el("Έλεγχος εβδομάδας:"), ...(result.checks ?? []).map((c) => (c.status === "warn" ? "⚠️ " : "✓ ") + r(c.msg))] : []),
    "", el("Πηγές:"), ...citedSources([...result.warnings, ...result.reasons, ...result.progression]).map((x) => `• ${x.cite}${x.url ? " " + x.url : ""}`),
  ].join("\n");
  const { data: program, error } = await supabase.from("programs").insert({
    name: r(result.name),
    description,
    is_template: !memberId,
    member_id: memberId,
    level: LEVEL_DB[result.level],
    goal: GOAL_LABEL[result.goal],
    days_per_week: result.days_per_week,
    duration_weeks: result.weeks,
  }).select("id").single();
  if (error) return { error: dbMessage(error) };
  // Every week of the program, with its progression and deloads. Two inserts in all, however many weeks.
  const weeks = expandWeeks(result);
  const { data: days, error: dayError } = await supabase
    .from("program_days")
    .insert(weeks.flatMap((w) => w.days.map((d, i) => ({ program_id: program.id, week: w.week, day: i + 1, title: d.title }))))
    .select("id, week, day");
  if (dayError || !days) return { error: dayError ? dbMessage(dayError) : el("Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.") };
  const dayId = new Map(days.map((d) => [`${d.week}:${d.day}`, d.id]));
  // Strength tests set the load: "≈ 60 kg · RIR 2" (latest test per exercise; none before the new SQL).
  const { data: testRows } = !memberId ? { data: [] as { exercise_id: string; weight_kg: number | null; reps: number | null }[] } : await supabase.from("fitness_tests").select("exercise_id, weight_kg, reps").eq("member_id", memberId).order("tested_on", { ascending: false }).order("created_at", { ascending: false });
  const test = new Map<string, { kg: number; reps: number }>();
  for (const x of testRows ?? []) if (!test.has(x.exercise_id) && x.weight_kg != null && x.reps != null) test.set(x.exercise_id, { kg: Number(x.weight_kg), reps: x.reps });
  const withTest = (exerciseId: string, x: Item) => {
    const t = test.get(exerciseId);
    const kg = t && x.reps && !x.duration ? loadFromTest(t, x.reps, x.load) : null;
    return kg != null ? `≈ ${kg} kg${x.load ? ` · ${x.load}` : ""}` : x.load;
  };
  const rows = weeks.flatMap((w) => w.days.flatMap((d, i) =>
    d.items.flatMap((x) => {
      const e = exercises.get(x.ex.toLowerCase());
      if (!e) return [];
      const note = [x.note, x.why ? r(x.why) : null].filter(Boolean).join(" · ") || null;
      return [{ program_day_id: dayId.get(`${w.week}:${i + 1}`)!, exercise_id: e.id, ...dose(x), load: withTest(e.id, x), note }];
    }).map((row, position) => ({ ...row, position })),
  ));
  for (let i = 0; i < rows.length; i += 1000) {
    const { error: exError } = await supabase.from("program_exercises").insert(rows.slice(i, i + 1000));
    if (exError) return { error: dbMessage(exError) };
  }
  return { id: program.id };
}

/** Saves the form as a ready-made profile (no health data: templates are shared by the whole staff). */
export async function saveTemplate(name: string, raw: unknown): Promise<{ error: string | null }> {
  const { supabase } = await requireStaff();
  const { t } = await getI18n();
  const clean = name.trim().slice(0, 120);
  if (!clean) return { error: t("Γράψτε όνομα για το πρότυπο.") };
  const { general } = splitProfile(sanitizeProfile(raw));
  const { error } = await supabase.from("profile_templates").insert({ name: clean, profile: general });
  if (error) return { error: error.code === "42P01" || error.code === "PGRST205" ? t("Τρέξτε το νέο SQL στο Supabase για να ενεργοποιηθούν.") : t(dbMessage(error)) };
  return { error: null };
}

/** The AI assistant: the coach's text becomes the profile (the engine still builds and checks the program). */
export async function aiPlan(current: unknown, turns: ChatTurn[]): Promise<{ profile: Profile; reply: string; question: string | null } | { error: string }> {
  await requireStaff();
  const { t, lang } = await getI18n();
  const clean = (Array.isArray(turns) ? turns : []).filter((x) => x && typeof x.text === "string" && x.text.trim()).map((x) => ({ role: x.role === "ai" ? "ai" as const : "coach" as const, text: x.text }));
  if (!clean.some((x) => x.role === "coach")) return { error: t("Γράψτε τι πρόγραμμα θέλετε.") };
  // Without an AI key the app's own word rules read the latest message (corrections build on the current profile).
  if (!process.env.ANTHROPIC_API_KEY) {
    const last = [...clean].reverse().find((x) => x.role === "coach")!;
    const { profile, understood } = profileFromText(last.text, sanitizeProfile(current));
    if (!understood.length) return { error: t("Δεν κατάλαβα κάτι από αυτό. Γράψτε π.χ. «γυναίκα 45, πόνος στη μέση, 3 μέρες, απώλεια βάρους, 45 λεπτά».") };
    return { profile: sanitizeProfile(profile), reply: `${t("Κατάλαβα:")}\n• ${understood.join("\n• ")}`, question: null };
  }
  const r = await aiProfile(sanitizeProfile(current), clean, lang);
  if ("error" in r) return { error: t(r.error) };
  const reply = r.unknown.length ? `${r.reply} ${t("Δεν βρέθηκαν στη βιβλιοθήκη: {names}.", { names: r.unknown.join(", ") })}` : r.reply;
  return { profile: r.profile, reply, question: r.question };
}

/**
 * The next block: the profile of the member's last generated program, one block on, with its difficulty step
 * (default +10%). The engine also reads the member's logs (swaps, pain, stalls) when it builds it.
 */
export async function nextBlock(memberId: string, pct: number): Promise<{ profile: Profile } | { error: string }> {
  const { supabase } = await requireStaff();
  const { t } = await getI18n();
  const { data } = await supabase.from("program_generations").select("profile").eq("member_id", memberId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return { error: t("Δεν υπάρχει προηγούμενο πρόγραμμα από τη μηχανή για αυτό το μέλος.") };
  const last = sanitizeProfile(data.profile);
  return { profile: { ...last, prefs: undefined, block: (last.block ?? 1) + 1, progress_pct: last.progress_pct || Math.min(Math.max(pct, 1), 30) } };
}
