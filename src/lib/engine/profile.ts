// Checking and storing a profile: whatever arrives from a form is clamped to valid values.
// Health data (injuries, conditions, PAR-Q+) is kept apart so it is stored only with consent.
import { CONDITIONS, EQUIPMENT, FOCUS, MOVES, REGIONS, type Condition, type EquipmentKey, type Region } from "./pools";
import type { Goal, Injury, Level, Move, Profile } from "./types";

export const GOALS: Goal[] = ["hyp", "str", "fat", "fit", "end", "pow", "ath", "mob", "health"];
export const LEVELS: Level[] = ["b", "i", "a", "e"];

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const numOr = (v: unknown, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : null;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(v as T) ? (v as T) : null);
const names = (v: unknown) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
    .map((x) => String(x).trim()).filter((x) => x && x.length <= 80).slice(0, 40);
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export const DEFAULT_PROFILE: Profile = { goal: "fit", days: 3, minutes: 60, place: "gym", equipment: [], injuries: [], conditions: [] };

export function sanitizeProfile(raw: unknown): Profile {
  const r = obj(raw);
  const injuries: Injury[] = [];
  for (const x of Array.isArray(r.injuries) ? r.injuries : []) {
    const i = obj(x);
    const region = oneOf(i.region, REGIONS);
    const status = oneOf(i.status, ["active", "chronic", "healed"] as const);
    if (region && status && !injuries.some((j) => j.region === region)) injuries.push({
      region, status, surgery: i.surgery === true, pain: numOr(i.pain, 0, 10), weeks: numOr(i.weeks, 0, 520),
      moves: (Array.isArray(i.moves) ? i.moves : []).filter((v): v is Move => (MOVES as string[]).includes(v as string)),
    });
  }
  const goal = oneOf(r.goal, GOALS) ?? "fit";
  const avoid = (Array.isArray(r.avoid_muscles) ? r.avoid_muscles : []).filter((f, i, a): f is string => FOCUS.includes(f as string) && a.indexOf(f) === i).slice(0, 4);
  return {
    sex: oneOf(r.sex, ["m", "f"] as const),
    age: numOr(r.age, 5, 110),
    height_cm: numOr(r.height_cm, 80, 250),
    weight_kg: numOr(r.weight_kg, 15, 300),
    years_training: numOr(r.years_training, 0, 60),
    level: oneOf(r.level, LEVELS),
    goal,
    goal2: oneOf(r.goal2, GOALS.filter((g) => g !== goal)),
    target_date: date(r.target_date),
    sport: typeof r.sport === "string" && r.sport.trim() ? r.sport.trim().slice(0, 60) : null,
    season: oneOf(r.season, ["off", "pre", "in"] as const),
    days: Math.round(numOr(r.days, 1, 6) ?? 3),
    minutes: Math.round(numOr(r.minutes, 20, 120) ?? 60),
    place: oneOf(r.place, ["gym", "home", "outdoor"] as const) ?? "gym",
    equipment: (Array.isArray(r.equipment) ? r.equipment : []).filter((e): e is EquipmentKey => typeof e === "string" && e in EQUIPMENT),
    injuries,
    conditions: (Array.isArray(r.conditions) ? r.conditions : []).filter((c): c is Condition => CONDITIONS.includes(c as Condition)),
    parq_yes: r.parq_yes === true,
    cleared: r.cleared === true,
    sleep_hours: numOr(r.sleep_hours, 2, 14),
    stress: numOr(r.stress, 1, 5),
    job: oneOf(r.job, ["sedentary", "active"] as const),
    never: names(r.never),
    favorites: names(r.favorites),
    style: oneOf(r.style, ["normal", "supersets", "circuit"] as const) ?? "normal",
    focus: (Array.isArray(r.focus) ? r.focus : []).filter((f): f is string => FOCUS.includes(f as string) && !avoid.includes(f as string)).slice(0, 4),
    // Only when set: the profile's text is the seed of "another suggestion", so an empty key would change saved programs.
    ...(avoid.length ? { avoid_muscles: avoid } : {}),
    weeks: r.weeks == null ? null : Math.round(numOr(r.weeks, 2, 16) ?? 0) || null,
    rehab_warmup: (Array.isArray(r.rehab_warmup) ? r.rehab_warmup : []).filter((x, i, a): x is Region => (REGIONS as readonly string[]).includes(x as string) && a.indexOf(x) === i).slice(0, 3),
    block: r.block == null ? null : Math.round(numOr(r.block, 1, 20) ?? 1),
    progress_pct: numOr(r.progress_pct, 0, 30),
    prefs: Object.fromEntries(Object.entries(obj(r.prefs)).map(([k, v]) => [String(k).slice(0, 80), numOr(v, -3, 3) ?? 0] as const).filter(([, v]) => v !== 0).slice(0, 200)),
  };
}

const HEALTH_KEYS = ["injuries", "conditions", "parq_yes", "cleared", "rehab_warmup"] as const;
export const hasHealthData = (p: Profile) => p.injuries.length > 0 || p.conditions.length > 0 || !!p.parq_yes || !!p.rehab_warmup?.length;

/** Splits a profile into the general part and the health part (stored separately). */
export function splitProfile(p: Profile) {
  const general: Record<string, unknown> = { ...p };
  const health: Record<string, unknown> = {};
  for (const k of HEALTH_KEYS) { health[k] = p[k]; delete general[k]; }
  return { general, health: hasHealthData(p) || p.cleared ? health : {} };
}

/** Joins the stored parts back together. */
export const joinProfile = (general: unknown, health: unknown) => sanitizeProfile({ ...obj(general), ...obj(health) });
