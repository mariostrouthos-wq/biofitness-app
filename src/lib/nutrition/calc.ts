// Energy and macronutrient targets. Pure functions: the same code runs in the browser (live preview)
// and on the server (what is saved and shown). Sources are in SOURCES (sources.ts).
import { ALLERGENS, type Flag } from "./foods";
import { SPORT, SPORT_FOR_TYPE, type SportKind } from "./sports";

export type Sex = "m" | "f";
export type Goal = "lose" | "maintain" | "gain" | "recomp";
export type Pace = "slow" | "normal" | "fast";
export type Diet = "omnivore" | "pescatarian" | "vegetarian" | "vegan";
export type TrainType = SportKind;
/** Another sport done in the same week (on top of the main training). */
export type Extra = { sport: string; sessions: number; minutes: number };
export type TrainTime = "morning" | "midday" | "evening" | "varies";

export type Settings = {
  sex: Sex | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  body_fat: number | null;
  activity: 1 | 2 | 3 | 4;
  sessions: number;
  minutes: number;
  /** Main sport / training (id from SPORTS). Its MET value sets the training energy. */
  sport: string;
  /** Derived from the sport (kept for older saved plans and for tips). */
  train_type: TrainType;
  /** Up to 3 other sports per week, e.g. weights 3× + football 1×. */
  extra: Extra[];
  train_days: number[]; // 0 = Monday … 6 = Sunday
  train_time: TrainTime;
  goal: Goal;
  pace: Pace;
  /** Client's own numbers: null = use the algorithm. */
  custom_kcal: number | null;
  protein_gkg: number | null;
  fat_pct: number | null;
  carb_cycling: boolean;
  meals: number;
  diet: Diet;
  fasting: boolean;
  allergies: Flag[];
  dislikes: string[];
  budget: 1 | 2 | 3;
  health: { pregnant?: boolean; breastfeeding?: boolean; diabetes?: boolean; hypertension?: boolean; kidney?: boolean; ed_history?: boolean; ed_control?: boolean };
  seed: number;
};

export const DEFAULT_SETTINGS: Settings = {
  sex: null, age: null, height_cm: null, weight_kg: null, body_fat: null,
  activity: 2, sessions: 3, minutes: 60, sport: "weights", train_type: "strength", extra: [], train_days: [0, 2, 4], train_time: "evening",
  goal: "maintain", pace: "normal", custom_kcal: null, protein_gkg: null, fat_pct: null, carb_cycling: true,
  meals: 4, diet: "omnivore", fasting: false, allergies: [], dislikes: [], budget: 2, health: {}, seed: 1,
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : null;
};
const one = <T,>(v: unknown, list: readonly T[], d: T) => (list.includes(v as T) ? (v as T) : d);

/** Whatever arrives (form, database) becomes valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = obj(raw);
  const h = obj(r.health);
  const days = [...new Set((Array.isArray(r.train_days) ? r.train_days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  const oldType = one(r.train_type, ["strength", "mixed", "endurance"] as const, "strength");
  const sport = typeof r.sport === "string" && SPORT[r.sport] ? r.sport : SPORT_FOR_TYPE[oldType];
  const extra = (Array.isArray(r.extra) ? r.extra : []).map(obj)
    .filter((x) => typeof x.sport === "string" && SPORT[x.sport])
    .map((x) => ({ sport: x.sport as string, sessions: Math.round(num(x.sessions, 1, 14) ?? 1), minutes: Math.round(num(x.minutes, 10, 300) ?? 60) }))
    .slice(0, 3);
  return {
    sex: one(r.sex, ["m", "f", null] as const, null),
    age: num(r.age, 14, 100),
    height_cm: num(r.height_cm, 120, 230),
    weight_kg: num(r.weight_kg, 35, 250),
    body_fat: num(r.body_fat, 4, 60),
    activity: one(Number(r.activity), [1, 2, 3, 4] as const, 2),
    // The training days are the sessions; a separate number only when no days were picked.
    sessions: days.length ? days.length : Math.round(num(r.sessions, 0, 14) ?? 3),
    minutes: Math.round(num(r.minutes, 0, 240) ?? 60),
    sport,
    train_type: SPORT[sport].kind,
    extra,
    train_days: days,
    train_time: one(r.train_time, ["morning", "midday", "evening", "varies"] as const, "evening"),
    goal: one(r.goal, ["lose", "maintain", "gain", "recomp"] as const, "maintain"),
    pace: one(r.pace, ["slow", "normal", "fast"] as const, "normal"),
    custom_kcal: r.custom_kcal == null || r.custom_kcal === "" ? null : num(r.custom_kcal, 800, 6000),
    protein_gkg: r.protein_gkg == null || r.protein_gkg === "" ? null : num(r.protein_gkg, 0.8, 3.1),
    fat_pct: r.fat_pct == null || r.fat_pct === "" ? null : num(r.fat_pct, 15, 45),
    carb_cycling: r.carb_cycling !== false,
    meals: Math.round(num(r.meals, 3, 6) ?? 4),
    diet: one(r.diet, ["omnivore", "pescatarian", "vegetarian", "vegan"] as const, "omnivore"),
    fasting: r.fasting === true,
    allergies: (Array.isArray(r.allergies) ? r.allergies : []).filter((a): a is Flag => ALLERGENS.includes(a as Flag)),
    dislikes: (Array.isArray(r.dislikes) ? r.dislikes : typeof r.dislikes === "string" ? r.dislikes.split(",") : [])
      .map((s) => String(s).trim().toLowerCase()).filter((s) => s && s.length <= 40).slice(0, 30),
    budget: one(Number(r.budget), [1, 2, 3] as const, 2),
    health: Object.fromEntries(["pregnant", "breastfeeding", "diabetes", "hypertension", "kidney", "ed_history", "ed_control"].filter((k) => h[k] === true).map((k) => [k, true])),
    seed: Math.round(num(r.seed, 1, 1e6) ?? 1),
  };
}

export type Macro = { kcal: number; p: number; c: number; f: number };
export type Note = { level: "info" | "warn" | "stop"; text: string; vars?: Record<string, number> };

export type Targets = Macro & {
  bmr: number; bmrFormula: "Mifflin-St Jeor" | "Katch-McArdle";
  tdee: number; neat: number; exercise: number;
  /** MET of the main sport and kcal of one session (net, above rest). */
  met: number; sessionKcal: number;
  goalKcal: number; adjust: number; floor: number;
  fib: number; water: number; waterTrain: number;
  pPerKg: number; fatPct: number;
  train: Macro; rest: Macro;
  notes: Note[];
  /** Plan cannot be used until a professional is involved. */
  blocked: boolean;
  needsReferral: boolean;
};

export const ACTIVITY = { 1: 1.2, 2: 1.3, 3: 1.4, 4: 1.55 } as const; // daily life without training (PAL)
/** Gain pace in % of body weight per week (Iraki et al. 2019; Helms et al. 2014: 0.25–0.5 %/week). */
export const GAIN_RATE = { slow: 0.0025, normal: 0.0035, fast: 0.005 } as const;
/** Loss pace in % of body weight per week (Helms et al. 2014: 0.5–1 %/week). */
export const LOSS_RATE = { slow: 0.005, normal: 0.0075, fast: 0.01 } as const;
const r5 = (n: number) => Math.round(n / 5) * 5;

export const missingInputs = (s: Settings) =>
  (["sex", "age", "height_cm", "weight_kg"] as const).filter((k) => s[k] == null);

/** The whole calculation. `adjust` = kcal/day added by the 2-week check (+/-). */
export function calcTargets(s: Settings, adjust = 0): Targets | null {
  if (missingInputs(s).length) return null;
  const w = s.weight_kg!, h = s.height_cm!, a = s.age!, sex = s.sex!;
  const notes: Note[] = [];
  let blocked = false, needsReferral = false;
  const hl = s.health;

  // 1. Resting energy
  const lbm = s.body_fat != null ? w * (1 - s.body_fat / 100) : null;
  const bmr = lbm != null ? 370 + 21.6 * lbm : 10 * w + 6.25 * h - 5 * a + (sex === "m" ? 5 : -161);
  // 2. Daily energy: life (PAL) + training, averaged over the week.
  // Training = (MET − 1) × hours × the person's own resting kcal per hour (BMR / 24). The "− 1" leaves out
  // the resting part already counted in BMR × PAL. Using BMR / 24 instead of 1 kcal/kg/h is the 2024
  // Compendium correction: 1 kcal/kg/h overestimates for heavier, older and female clients.
  const neat = bmr * ACTIVITY[s.activity];
  const perHour = bmr / 24;
  const sp = SPORT[s.sport];
  const sessionKcal = (s.minutes / 60) * (sp.met - 1) * perHour;
  const extraKcal = s.extra.reduce((a, x) => a + x.sessions * (x.minutes / 60) * (SPORT[x.sport].met - 1) * perHour, 0);
  const exercise = (s.sessions * sessionKcal + extraKcal) / 7;
  const tdee = neat + exercise;

  // 3. Goal (with safety rules)
  let goal = s.goal;
  const bmi = w / (h / 100) ** 2;
  if (hl.ed_history || hl.ed_control) {
    blocked = needsReferral = true;
    notes.push({ level: "stop", text: "Your answers suggest that counting calories may not be right for you now. Please talk to your coach and a registered dietitian or doctor before following a calorie target." });
  }
  if ((hl.pregnant || hl.breastfeeding) && goal !== "maintain") {
    goal = "maintain"; needsReferral = true;
    notes.push({ level: "warn", text: "During pregnancy or breastfeeding we do not set a calorie deficit or surplus. Energy needs change by trimester: follow your doctor or dietitian." });
  } else if (hl.pregnant || hl.breastfeeding) needsReferral = true;
  if (a < 18 && (goal === "lose" || goal === "recomp")) {
    goal = "maintain"; needsReferral = true;
    notes.push({ level: "warn", text: "Under 18: no calorie deficit. Growing bodies need enough energy; ask a dietitian for weight goals." });
  }
  if (bmi < 18.5 && (goal === "lose" || goal === "recomp")) {
    goal = "maintain";
    notes.push({ level: "warn", text: "Your BMI is under 18.5, so we do not set a deficit. Talk to your coach." });
  }
  let goalKcal = tdee;
  if (goal === "lose") {
    goalKcal = tdee - Math.min((LOSS_RATE[s.pace] * w * 7700) / 7, tdee * 0.25);
  } else if (goal === "gain") {
    // Same pace as the 2-week check expects (it used to be +5/10/15 % of TDEE, which did not match).
    goalKcal = tdee + Math.min((GAIN_RATE[s.pace] * w * 7700) / 7, tdee * 0.2);
  }
  else if (goal === "recomp") goalKcal = tdee * 0.95;

  const floor = Math.max(sex === "f" ? 1200 : 1500, Math.round(bmr));
  let kcal = (s.custom_kcal ?? goalKcal) + adjust;
  if (kcal < floor) {
    notes.push({ level: "warn", text: "Calories raised to {n} kcal: going lower is not safe without medical supervision.", vars: { n: r5(floor) } });
    kcal = floor;
  }
  if (s.custom_kcal != null && Math.abs(s.custom_kcal - goalKcal) > tdee * 0.25)
    notes.push({ level: "info", text: "Your own calorie number is far from what the algorithm suggests for your goal." });

  // 4. Protein (ISSN: 1.4–2.0 g/kg, up to 2.3–3.1 g/kg lean mass when dieting)
  let pPerKg = s.protein_gkg ?? { lose: 2.0, maintain: 1.6, gain: 1.8, recomp: 2.2 }[goal];
  if (a >= 65) pPerKg = Math.max(pPerKg, 1.2);
  if (hl.kidney) {
    pPerKg = Math.min(pPerKg, 0.8); needsReferral = blocked = true;
    notes.push({ level: "stop", text: "Kidney disease: protein, salt, potassium and phosphorus must be set by your nephrologist or a renal dietitian, so we do not make a meal plan." });
  }
  // With obesity, protein is set on a reference weight (BMI 27), not total weight.
  const refW = bmi >= 30 ? 27 * (h / 100) ** 2 : w;
  let p = pPerKg * refW;

  // 5. Fat (20–35% of energy, at least 0.6 g/kg)
  let fatPct = s.fat_pct ?? 30;
  let f = Math.max((kcal * fatPct) / 100 / 9, 0.6 * w);
  if ((f * 9) / kcal > 0.35 && s.fat_pct == null) f = (kcal * 0.35) / 9;
  // 6. Carbs: the rest
  let c = (kcal - p * 4 - f * 9) / 4;
  if (c < 50) {
    // Keep at least 50 g carbs: lower fat to 20%, then protein to 1.6 g/kg.
    f = Math.max((kcal * 0.2) / 9, 0.5 * w);
    c = (kcal - p * 4 - f * 9) / 4;
    if (c < 50) { p = Math.max(1.6 * refW, (kcal - f * 9 - 200) / 4); c = (kcal - p * 4 - f * 9) / 4; }
    notes.push({ level: "info", text: "Carbs were very low, so fat or protein was lowered a little to keep at least 50 g of carbs." });
  }
  // 6b. Athletes who train long and often need enough carbs (ACSM 2016: 5–7 g/kg at ~1 h/day,
  // 6–10 g/kg at 1–3 h/day of endurance). Energy is moved from fat (down to 20%) and protein (down to
  // 1.6 g/kg), never added, so the calorie goal stays as it is.
  const weeklyH = (s.sessions * s.minutes + s.extra.reduce((a, x) => a + x.sessions * x.minutes, 0)) / 60;
  const hard = sp.kind !== "strength" && sp.met >= 6;
  const cMinKg = !hard || hl.diabetes ? 0 : sp.kind === "endurance" && weeklyH >= 10 ? 6 : weeklyH >= 5 ? 5 : weeklyH >= 3 ? 3 : 0;
  if (cMinKg && c < cMinKg * w) {
    const fMin = Math.max((kcal * 0.2) / 9, 0.6 * w);
    const fromFat = Math.min(Math.max(f - fMin, 0) * 9, (cMinKg * w - c) * 4);
    f -= fromFat / 9; c += fromFat / 4;
    if (c < cMinKg * w && s.protein_gkg == null) {
      const fromP = Math.min(Math.max(p - 1.6 * refW, 0), cMinKg * w - c);
      p -= fromP; c += fromP;
    }
    notes.push({ level: "info", text: "You train a lot: carbs were raised towards {n} g per kg body weight (ACSM), with a little less fat or protein.", vars: { n: cMinKg } });
  }
  if (hl.diabetes) {
    needsReferral = true;
    const maxC = (kcal * 0.45) / 4;
    if (c > maxC) { f += ((c - maxC) * 4) / 9; c = maxC; }
    notes.push({ level: "warn", text: "Diabetes: carbs kept at or under 45% and spread evenly across meals. If you use insulin or tablets, your doctor or dietitian must approve this plan." });
  }
  if (hl.hypertension) notes.push({ level: "warn", text: "High blood pressure: keep salt under 5 g a day (WHO), choose fresh foods over processed ones, and plenty of vegetables and fruit (DASH)." });
  if (needsReferral && !blocked) notes.push({ level: "info", text: "Because of your health answers, please show this plan to a registered dietitian or your doctor." });
  fatPct = Math.round(((f * 9) / kcal) * 100);

  // 7. Training days get more carbs, rest days fewer; the weekly total stays the same.
  // Shift: training days +up·(7−T)/7, rest days −up·T/7, so the weekly average is unchanged.
  const T = s.train_days.length;
  const up = s.carb_cycling && T > 0 && T < 7 && !hl.diabetes ? 0.3 : 0;
  const cTrain = c * (1 + (up * (7 - T)) / 7);
  const cRest = c * (1 - (up * T) / 7);
  const day = (cc: number): Macro => ({ kcal: Math.round(p * 4 + cc * 4 + f * 9), p: Math.round(p), c: Math.round(cc), f: Math.round(f) });

  return {
    kcal: Math.round(p * 4 + c * 4 + f * 9), p: Math.round(p), c: Math.round(c), f: Math.round(f),
    bmr: Math.round(bmr), bmrFormula: lbm != null ? "Katch-McArdle" : "Mifflin-St Jeor",
    tdee: Math.round(tdee), neat: Math.round(neat), exercise: Math.round(exercise),
    met: sp.met, sessionKcal: Math.round(sessionKcal),
    goalKcal: Math.round(goalKcal), adjust, floor,
    fib: Math.round((kcal / 1000) * 14),
    water: Math.round((w * 0.035) * 10) / 10,
    // Sweat losses grow with intensity: ~0.3 L/h light, 0.5 moderate, 0.75 hard (ACSM fluid replacement).
    waterTrain: Math.round((s.minutes / 60) * (sp.met >= 8 ? 0.75 : sp.met >= 5 ? 0.5 : 0.3) * 10) / 10,
    pPerKg: Math.round((p / w) * 10) / 10, fatPct,
    train: day(cTrain), rest: day(cRest),
    notes, blocked, needsReferral,
  };
}
