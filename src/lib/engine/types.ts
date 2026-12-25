import type { Condition, EquipmentKey, Region } from "./pools";

export type Goal = "hyp" | "str" | "fat" | "fit" | "end" | "pow" | "ath" | "mob" | "health";
export type Level = "b" | "i" | "a" | "e";
export type InjuryStatus = "active" | "chronic" | "healed";
/** Movements that hurt (only these are left out when the pain is mild). */
export type Move = "overhead" | "press" | "pull" | "grip" | "squat" | "hinge" | "impact" | "flexion" | "rotation";
/** weeks = how long ago it started; moves = the movements that hurt (leave empty when everything hurts or nobody knows). */
export type Injury = { region: Region; status: InjuryStatus; surgery?: boolean; pain?: number | null; weeks?: number | null; moves?: Move[] };

/** Everything the engine reads about a person. Only goal, days and minutes are required. */
export type Profile = {
  sex?: "m" | "f" | null;
  age?: number | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  years_training?: number | null;
  level?: Level | null;
  goal: Goal;
  /** Second goal: gets about a third of the work (dose of the accessory lifts, aerobic part, explosive or mobility exercises). */
  goal2?: Goal | null;
  target_date?: string | null;
  sport?: string | null;
  season?: "off" | "pre" | "in" | null;
  days: number;
  minutes: number;
  place: "gym" | "home" | "outdoor";
  equipment: EquipmentKey[];
  injuries: Injury[];
  conditions: Condition[];
  parq_yes?: boolean;
  cleared?: boolean;
  sleep_hours?: number | null;
  stress?: number | null;
  job?: "sedentary" | "active" | null;
  never?: string[];
  favorites?: string[];
  style?: "normal" | "supersets" | "circuit";
  /** Muscle groups to bring up (weak points or body goals), as named in POOL_MUSCLES, e.g. "Γλουτοί". */
  focus?: string[];
  /** Muscle groups to leave out by choice (same names as focus): no direct exercise for them, offered as optional ones. */
  avoid_muscles?: string[];
  /** Learned preferences, -3…+3 by exercise name (name_en): + liked or doing well, − changed, painful or stalled. */
  prefs?: Record<string, number>;
  /** Program length in weeks, when the coach asks for one (else the engine picks it from the level). */
  weeks?: number | null;
  /** Regions whose gentle rehab exercises always go in the warm-up, every day. */
  rehab_warmup?: Region[];
  /** Which block of the member's plan this is (1 = first). From block 2 on, difficulty rises by progress_pct per block. */
  block?: number | null;
  /** Difficulty increase per block, in % (e.g. 10). */
  progress_pct?: number | null;
};

/**
 * One tagged exercise of the library (src/lib/engine/library.json, made by scripts/gen-engine-library.mjs).
 * n = name_en, p = engine groups, l = level 0-2, r = equipment tokens ("DB BN", "|" = any of), w = number of modifiers in the name,
 * m = model exercise whose joint stress and health rules apply, f = flags from the name (J impact, O overhead, S lying on the back,
 * F spinal flexion, N behind the neck, D deep range).
 */
export type LibraryEntry = { n: string; p: string[]; l: number; r: string; w: number; m?: string; f?: string };

/** A sentence in Greek with {placeholders}. ex = values that are exercise keys (name_en), tv = values that are Greek words to translate. */
export type Msg = { k: string; v?: Record<string, string | number>; tv?: Record<string, string>; ex?: Record<string, string>; exList?: Record<string, string[]>; src?: string[] };

export type Role = "warm" | "power" | "plyo" | "main" | "sec" | "acc" | "iso" | "core" | "bal" | "mob" | "cond" | "cool";

export type Item = {
  ex: string;
  role: Role;
  sets: number | null;
  reps: string | null;
  rest: number | null;
  load: string | null;
  tempo: string | null;
  duration: string | null;
  distance: string | null;
  superset: string | null;
  note: string | null;
  why: Msg | null;
  /** Accessory exercises: what replaces this one in the 2nd, 3rd… block of 4 weeks (same movement, also safe). */
  alt?: string[];
  /** Optional exercise: the muscle the person chose to leave out. */
  opt?: string;
  /** Rehab / prehab exercise: for which area, the pain the person gave (0-10), gentle (rehab) or strengthening (prehab), and the phase (1 protection, 2 strengthening, 3 return). */
  rh?: { region: Region; pain: number | null; kind: "rehab" | "prehab"; phase: 1 | 2 | 3 };
};

/** optional = exercises for the muscles left out by choice, to add with one tap (Item.opt = the muscle). */
export type Day = { title: string; items: Item[]; muscles: string[]; optional?: Item[] };

/** How the weeks progress: gentle (health), linear (beginners), dup (daily undulating, intermediates), block (advanced or with a target date). */
export type Model = "gentle" | "linear" | "dup" | "block";

export type Result = {
  version: string;
  seed: number;
  name: Msg;
  level: Level;
  goal: Goal;
  goal2?: Goal;
  days_per_week: number;
  weeks: number;
  /** Missing in results saved before engine 1.2. */
  model?: Model;
  days: Day[];
  reasons: Msg[];
  progression: Msg[];
  warnings: Msg[];
  needsClearance: boolean;
  weeklySets: Record<string, number>;
  rehab: Region[];
  /** Checks of the whole week against the rules (engine 2.0+): ok, fixed by the engine, or a warning for the coach. */
  checks?: Check[];
  /** Weekly minutes of aerobic exercise in the program, and the recommendation outside the gym. */
  aerobic?: { inProgram: number; target: number; extra: number; steps: number | null };
};

export type Check = { msg: Msg; status: "ok" | "fixed" | "warn" };
