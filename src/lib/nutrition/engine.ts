// Nutrition engine: energy and macro targets from a person's details, then a meal plan built from FOODS.
// Pure TypeScript with no app imports: Biofitness runs it on the server and in the browser, and the same
// code can be bundled for Anatomy 3D Ultimate. Every text it writes is bilingual ({ el, en }).
import { FOOD, FOODS, type Food, type L, type Role, type Slot, type Tag } from "./foods";

export const NUTRITION_VERSION = "1.0.0";

export type Sex = "m" | "f";
export type Goal = "lose" | "recomp" | "maintain" | "gain" | "perform" | "health";
export type Pace = "slow" | "normal" | "fast";
export type Diet = "omni" | "med" | "pesc" | "veg" | "vegan" | "fast" | "lowcarb";
export type Job = "sedentary" | "light" | "active" | "heavy";
export type TrainType = "strength" | "mixed" | "endurance";
export type Condition = "diabetes" | "hypertension" | "cholesterol" | "kidney" | "pregnant" | "breastfeeding";
/** Allergies and intolerances the coach can tick. */
export type Avoid = "gluten" | "lactose" | "dairy" | "egg" | "nuts" | "peanut" | "soy" | "sesame" | "fish" | "shellfish" | "pork";

export type Input = {
  sex: Sex;
  age: number;
  height_cm: number;
  weight_kg: number;
  /** Body fat %, when measured: then the Katch-McArdle equation is used. */
  body_fat?: number | null;
  job: Job;
  train_days: number;
  train_minutes: number;
  train_type: TrainType;
  goal: Goal;
  pace: Pace;
  diet: Diet;
  meals: number;
  /** Days in the plan (1-7); the shopping list always covers a week. */
  days: number;
  avoid: Avoid[];
  /** Food ids the person does not eat. */
  dislikes: string[];
  conditions: Condition[];
  /** Coach overrides. */
  kcal?: number | null;
  protein_gkg?: number | null;
  seed: number;
  /** "day.meal" → how many times the coach asked for another option for that meal. */
  swaps: Record<string, number>;
};

export type Msg = L & { src?: string[] };

export type Targets = {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  water_l: number;
  protein_gkg: number;
  method: "mifflin" | "katch";
  /** kcal per day versus maintenance (negative = deficit). */
  delta: number;
  /** Expected change of body weight per week, kg (rough). */
  weekly_kg: number;
  bmi: number;
  reasons: Msg[];
  warnings: Msg[];
};

export type Totals = { kcal: number; p: number; c: number; f: number; fb: number };
export type PlanItem = { food: string; name: L; g: number; unit?: L; count?: number } & Totals;
export type Meal = { slot: Slot; name: L; items: PlanItem[]; totals: Totals };
export type PlanDay = { meals: Meal[]; totals: Totals };
export type Plan = { version: string; days: PlanDay[]; avg: Totals; tips: Msg[] };
export type ShopItem = { food: string; name: L; g: number; unit?: L; count?: number; group: Food["shop"] };

export const DEFAULT_INPUT: Input = {
  sex: "m", age: 35, height_cm: 175, weight_kg: 80, body_fat: null, job: "sedentary", train_days: 3, train_minutes: 60,
  train_type: "strength", goal: "maintain", pace: "normal", diet: "med", meals: 4, days: 7, avoid: [], dislikes: [], conditions: [],
  kcal: null, protein_gkg: null, seed: 1, swaps: {},
};

// ── Labels ───────────────────────────────────────────────────
export const GOAL_LABEL: Record<Goal, L> = {
  lose: { el: "Απώλεια λίπους", en: "Fat loss" },
  recomp: { el: "Ανασύσταση σώματος (λιγότερο λίπος, περισσότερος μυς)", en: "Body recomposition" },
  maintain: { el: "Διατήρηση βάρους", en: "Maintain weight" },
  gain: { el: "Αύξηση μυϊκής μάζας", en: "Muscle gain" },
  perform: { el: "Αθλητική απόδοση", en: "Sports performance" },
  health: { el: "Υγεία και ευεξία", en: "Health and wellbeing" },
};
export const PACE_LABEL: Record<Pace, L> = {
  slow: { el: "Ήπια", en: "Gentle" }, normal: { el: "Κανονική", en: "Moderate" }, fast: { el: "Γρήγορη", en: "Fast" },
};
export const DIET_LABEL: Record<Diet, L> = {
  med: { el: "Μεσογειακή", en: "Mediterranean" },
  omni: { el: "Όλα τα τρόφιμα", en: "No restrictions" },
  pesc: { el: "Χωρίς κρέας (με ψάρι)", en: "Pescatarian" },
  veg: { el: "Χορτοφαγική (με αυγά και γαλακτοκομικά)", en: "Vegetarian" },
  vegan: { el: "Vegan (φυτική)", en: "Vegan" },
  fast: { el: "Νηστεία (Ορθόδοξη)", en: "Orthodox fasting" },
  lowcarb: { el: "Χαμηλή σε υδατάνθρακες", en: "Lower carb" },
};
export const JOB_LABEL: Record<Job, L> = {
  sedentary: { el: "Καθιστική (γραφείο)", en: "Sedentary (desk)" },
  light: { el: "Ελαφριά (όρθιος, περπάτημα)", en: "Light (on feet, walking)" },
  active: { el: "Κινητική (σερβιτόρος, νοσηλευτής)", en: "Active (waiter, nurse)" },
  heavy: { el: "Βαριά χειρωνακτική", en: "Heavy manual work" },
};
export const TRAIN_LABEL: Record<TrainType, L> = {
  strength: { el: "Βάρη / δύναμη", en: "Weights / strength" },
  mixed: { el: "Μικτή / HIIT / μαθήματα", en: "Mixed / HIIT / classes" },
  endurance: { el: "Αντοχή (τρέξιμο, ποδήλατο)", en: "Endurance (running, cycling)" },
};
export const CONDITION_LABEL: Record<Condition, L> = {
  diabetes: { el: "Διαβήτης / προδιαβήτης", en: "Diabetes / prediabetes" },
  hypertension: { el: "Υπέρταση", en: "High blood pressure" },
  cholesterol: { el: "Υψηλή χοληστερίνη", en: "High cholesterol" },
  kidney: { el: "Νεφρική νόσος", en: "Kidney disease" },
  pregnant: { el: "Εγκυμοσύνη", en: "Pregnancy" },
  breastfeeding: { el: "Θηλασμός", en: "Breastfeeding" },
};
export const AVOID_LABEL: Record<Avoid, L> = {
  gluten: { el: "Γλουτένη", en: "Gluten" },
  lactose: { el: "Λακτόζη", en: "Lactose" },
  dairy: { el: "Γαλακτοκομικά", en: "Dairy" },
  egg: { el: "Αυγά", en: "Eggs" },
  nuts: { el: "Ξηροί καρποί", en: "Tree nuts" },
  peanut: { el: "Φιστίκια", en: "Peanuts" },
  soy: { el: "Σόγια", en: "Soya" },
  sesame: { el: "Σουσάμι", en: "Sesame" },
  fish: { el: "Ψάρι", en: "Fish" },
  shellfish: { el: "Θαλασσινά", en: "Shellfish" },
  pork: { el: "Χοιρινό", en: "Pork" },
};
export const SLOT_NAMES: Record<number, L[]> = {
  3: [{ el: "Πρωινό", en: "Breakfast" }, { el: "Μεσημεριανό", en: "Lunch" }, { el: "Βραδινό", en: "Dinner" }],
  4: [{ el: "Πρωινό", en: "Breakfast" }, { el: "Μεσημεριανό", en: "Lunch" }, { el: "Απογευματινό σνακ", en: "Afternoon snack" }, { el: "Βραδινό", en: "Dinner" }],
  5: [{ el: "Πρωινό", en: "Breakfast" }, { el: "Δεκατιανό", en: "Mid-morning snack" }, { el: "Μεσημεριανό", en: "Lunch" }, { el: "Απογευματινό σνακ", en: "Afternoon snack" }, { el: "Βραδινό", en: "Dinner" }],
  6: [{ el: "Πρωινό", en: "Breakfast" }, { el: "Δεκατιανό", en: "Mid-morning snack" }, { el: "Μεσημεριανό", en: "Lunch" }, { el: "Απογευματινό σνακ", en: "Afternoon snack" }, { el: "Βραδινό", en: "Dinner" }, { el: "Σνακ πριν τον ύπνο", en: "Evening snack" }],
};
const SLOTS: Record<number, { slot: Slot; share: number }[]> = {
  3: [{ slot: "b", share: 0.3 }, { slot: "m", share: 0.4 }, { slot: "m", share: 0.3 }],
  4: [{ slot: "b", share: 0.25 }, { slot: "m", share: 0.35 }, { slot: "s", share: 0.12 }, { slot: "m", share: 0.28 }],
  5: [{ slot: "b", share: 0.22 }, { slot: "s", share: 0.1 }, { slot: "m", share: 0.3 }, { slot: "s", share: 0.1 }, { slot: "m", share: 0.28 }],
  6: [{ slot: "b", share: 0.2 }, { slot: "s", share: 0.1 }, { slot: "m", share: 0.25 }, { slot: "s", share: 0.1 }, { slot: "m", share: 0.25 }, { slot: "s", share: 0.1 }],
};

// ── References ───────────────────────────────────────────────
/**
 * Sources behind the numbers. `lang` limits a source to one language: Greek pages cite the Greek national
 * guidelines, English pages the US and UK ones (as Mario asked). The research papers are cited in both.
 */
export const SOURCES: Record<string, { cite: string; url?: string; lang?: "el" | "en" }> = {
  fdc: { cite: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. 2019–2025.", url: "https://fdc.nal.usda.gov/" },
  cofid: { cite: "Public Health England / Food Standards Agency. McCance and Widdowson's Composition of Foods Integrated Dataset (CoFID). 2021.", url: "https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid", lang: "en" },
  mifflin: { cite: "Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241-247." },
  katch: { cite: "McArdle WD, Katch FI, Katch VL. Exercise Physiology: Nutrition, Energy, and Human Performance. 8th ed. Wolters Kluwer; 2015." },
  ainsworth: { cite: "Ainsworth BE, et al. 2011 Compendium of Physical Activities: a second update of codes and MET values. Med Sci Sports Exerc. 2011;43(8):1575-1581." },
  issnProtein: { cite: "Jäger R, et al. International Society of Sports Nutrition position stand: protein and exercise. J Int Soc Sports Nutr. 2017;14:20." },
  morton: { cite: "Morton RW, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384." },
  issnDiets: { cite: "Aragon AA, et al. International Society of Sports Nutrition position stand: diets and body composition. J Int Soc Sports Nutr. 2017;14:16." },
  helms: { cite: "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20." },
  acsm: { cite: "Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement: Nutrition and Athletic Performance. Med Sci Sports Exerc. 2016;48(3):543-568." },
  iom: { cite: "Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids. National Academies Press; 2005.", lang: "en" },
  efsaWater: { cite: "EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific Opinion on Dietary Reference Values for water. EFSA Journal. 2010;8(3):1459." },
  efsaDrv: { cite: "EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific Opinion on Dietary Reference Values for carbohydrates and dietary fibre. EFSA Journal. 2010;8(3):1462.", lang: "el" },
  dga: { cite: "U.S. Department of Agriculture and U.S. Department of Health and Human Services. Dietary Guidelines for Americans, 2020–2025. 9th ed. 2020.", url: "https://www.dietaryguidelines.gov/", lang: "en" },
  eatwell: { cite: "Public Health England. The Eatwell Guide. 2016 (updated 2018); SACN. Carbohydrates and Health. 2015.", url: "https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/", lang: "en" },
  greekGuide: { cite: "Ινστιτούτο Προληπτικής, Περιβαλλοντικής και Εργασιακής Ιατρικής – Prolepsis. Εθνικός Διατροφικός Οδηγός για Ενήλικες. Υπουργείο Υγείας, Αθήνα 2014.", url: "https://www.diatrofikoiodigoi.gr/", lang: "el" },
  predimed: { cite: "Estruch R, et al. Primary prevention of cardiovascular disease with a Mediterranean diet supplemented with extra-virgin olive oil or nuts. N Engl J Med. 2018;378(25):e34." },
  ada: { cite: "American Diabetes Association Professional Practice Committee. 5. Facilitating Positive Health Behaviors and Well-being to Improve Health Outcomes: Standards of Care in Diabetes—2025. Diabetes Care. 2025;48(Suppl 1):S86-S127." },
  whoSodium: { cite: "World Health Organization. Guideline: Sodium intake for adults and children. Geneva: WHO; 2012." },
  dash: { cite: "Sacks FM, et al. Effects on blood pressure of reduced dietary sodium and the Dietary Approaches to Stop Hypertension (DASH) diet. N Engl J Med. 2001;344(1):3-10." },
  kdigo: { cite: "Kidney Disease: Improving Global Outcomes (KDIGO) CKD Work Group. KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024;105(4S):S117-S314." },
  pregnancy: { cite: "Institute of Medicine and National Research Council. Weight Gain During Pregnancy: Reexamining the Guidelines. National Academies Press; 2009." },
  hall: { cite: "Hall KD, et al. Quantification of the effect of energy imbalance on bodyweight. Lancet. 2011;378(9793):826-837." },
  areta: { cite: "Areta JL, et al. Timing and distribution of protein ingestion during prolonged recovery from resistance exercise alters myofibrillar protein synthesis. J Physiol. 2013;591(9):2319-2331." },
  esc: { cite: "Mach F, et al. 2019 ESC/EAS Guidelines for the management of dyslipidaemias. Eur Heart J. 2020;41(1):111-188." },
};

/** Sources cited by these messages, in the order first used, for the given language. */
export function citedSources(msgs: Msg[], lang: "el" | "en") {
  const keys = new Set<string>(["fdc", lang === "en" ? "cofid" : "greekGuide", lang === "en" ? "dga" : "efsaDrv"]);
  if (lang === "en") keys.add("eatwell");
  for (const m of msgs) for (const s of m.src ?? []) keys.add(s);
  return [...keys].map((k) => ({ key: k, ...SOURCES[k] })).filter((s) => s.cite && (!s.lang || s.lang === lang));
}

const r0 = (n: number) => Math.round(n);
const r5 = (n: number) => Math.round(n / 5) * 5;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

// ── Input cleaning ───────────────────────────────────────────
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const num = (v: unknown, a: number, b: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== "" ? clamp(n, a, b) : d;
};
const GOALS = ["lose", "recomp", "maintain", "gain", "perform", "health"] as const;
const AVOIDS = Object.keys(AVOID_LABEL) as Avoid[];
const CONDITIONS = Object.keys(CONDITION_LABEL) as Condition[];

/** Turns anything (form data, saved JSON) into a valid Input. */
export function sanitizeInput(raw: unknown): Input {
  const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_INPUT;
  const arr = <T extends string>(v: unknown, list: readonly T[]) => (Array.isArray(v) ? [...new Set(v.filter((s) => list.includes(s as T)))] as T[] : []);
  const swaps: Record<string, number> = {};
  if (x.swaps && typeof x.swaps === "object") for (const [k, v] of Object.entries(x.swaps)) if (/^\d+\.\d+$/.test(k) && Number.isInteger(v)) swaps[k] = clamp(v as number, 0, 99);
  const bf = x.body_fat == null || x.body_fat === "" ? null : num(x.body_fat, 3, 60, 0) || null;
  const opt = (v: unknown, a: number, b: number) => (v == null || v === "" ? null : num(v, a, b, a));
  return {
    sex: pick(x.sex, ["m", "f"] as const, d.sex),
    age: r0(num(x.age, 14, 95, d.age)),
    height_cm: num(x.height_cm, 120, 230, d.height_cm),
    weight_kg: num(x.weight_kg, 30, 300, d.weight_kg),
    body_fat: bf,
    job: pick(x.job, ["sedentary", "light", "active", "heavy"] as const, d.job),
    train_days: r0(num(x.train_days, 0, 7, d.train_days)),
    train_minutes: r0(num(x.train_minutes, 0, 240, d.train_minutes)),
    train_type: pick(x.train_type, ["strength", "mixed", "endurance"] as const, d.train_type),
    goal: pick(x.goal, GOALS, d.goal),
    pace: pick(x.pace, ["slow", "normal", "fast"] as const, d.pace),
    diet: pick(x.diet, ["omni", "med", "pesc", "veg", "vegan", "fast", "lowcarb"] as const, d.diet),
    meals: r0(num(x.meals, 3, 6, d.meals)),
    days: r0(num(x.days, 1, 7, d.days)),
    avoid: arr(x.avoid, AVOIDS),
    dislikes: arr(x.dislikes, FOODS.map((f) => f.id)),
    conditions: arr(x.conditions, CONDITIONS),
    kcal: opt(x.kcal, 1000, 6000),
    protein_gkg: opt(x.protein_gkg, 0.6, 3.3),
    seed: r0(num(x.seed, 1, 2 ** 31 - 1, d.seed)),
    swaps,
  };
}

// ── Targets ──────────────────────────────────────────────────
const JOB_PAL: Record<Job, number> = { sedentary: 1.2, light: 1.375, active: 1.5, heavy: 1.7 };
/** Net METs (above rest) of a training session, from the Compendium of Physical Activities. */
const TRAIN_MET: Record<TrainType, number> = { strength: 4, mixed: 5.5, endurance: 6.5 };

export function calcTargets(input: Input): Targets {
  const i = input;
  const reasons: Msg[] = [];
  const warnings: Msg[] = [];
  const h = i.height_cm / 100;
  const bmi = i.weight_kg / (h * h);
  const pregnant = i.conditions.includes("pregnant");
  const breastfeeding = i.conditions.includes("breastfeeding");

  // Resting energy
  let bmr: number;
  let method: Targets["method"];
  if (i.body_fat) {
    const lbm = i.weight_kg * (1 - i.body_fat / 100);
    bmr = 370 + 21.6 * lbm;
    method = "katch";
    reasons.push({ el: `Μεταβολισμός ηρεμίας ${r0(bmr)} kcal με την εξίσωση Katch-McArdle, γιατί είναι γνωστό το ποσοστό λίπους (${i.body_fat}%, άλιπη μάζα ${r0(lbm)} kg).`, en: `Resting metabolic rate ${r0(bmr)} kcal from the Katch-McArdle equation, because body fat is known (${i.body_fat}%, lean mass ${r0(lbm)} kg).`, src: ["katch"] });
  } else {
    bmr = 10 * i.weight_kg + 6.25 * i.height_cm - 5 * i.age + (i.sex === "m" ? 5 : -161);
    method = "mifflin";
    reasons.push({ el: `Μεταβολισμός ηρεμίας ${r0(bmr)} kcal με την εξίσωση Mifflin-St Jeor, την πιο ακριβή για ενήλικες χωρίς μέτρηση λίπους.`, en: `Resting metabolic rate ${r0(bmr)} kcal from the Mifflin-St Jeor equation, the most accurate for adults without a body-fat measurement.`, src: ["mifflin"] });
  }

  // Daily energy: daily life plus training
  const train = (TRAIN_MET[i.train_type] * 3.5 * i.weight_kg / 200) * i.train_minutes * i.train_days / 7;
  const tdee = bmr * JOB_PAL[i.job] + train;
  reasons.push({
    el: `Συνολική ημερήσια κατανάλωση ≈ ${r0(tdee)} kcal: καθημερινότητα (×${JOB_PAL[i.job]}) και προπόνηση ${i.train_days}×${i.train_minutes}′ την εβδομάδα (≈ ${r0(train)} kcal/ημέρα).`,
    en: `Total daily energy expenditure ≈ ${r0(tdee)} kcal: daily life (×${JOB_PAL[i.job]}) plus training ${i.train_days}×${i.train_minutes} min a week (≈ ${r0(train)} kcal/day).`,
    src: ["ainsworth"],
  });

  // Goal
  let goal = i.goal;
  if (pregnant || breastfeeding) {
    if (goal === "lose" || goal === "recomp") warnings.push({ el: "Σε εγκυμοσύνη ή θηλασμό δεν μπαίνει θερμιδικό έλλειμμα. Το πλάνο είναι για διατήρηση, με την παρακολούθηση του γιατρού.", en: "No calorie deficit during pregnancy or breastfeeding. The plan is set to maintenance, under the doctor's supervision.", src: ["pregnancy"] });
    goal = "maintain";
  }
  if (i.age < 18 && (goal === "lose" || goal === "recomp")) {
    warnings.push({ el: "Για άτομα κάτω των 18 δεν μπαίνει θερμιδικό έλλειμμα: το σώμα ακόμα αναπτύσσεται. Το πλάνο είναι για διατήρηση.", en: "No calorie deficit under 18: the body is still growing. The plan is set to maintenance.", src: ["acsm"] });
    goal = "maintain";
  }
  if (bmi < 18.5 && (goal === "lose" || goal === "recomp")) {
    warnings.push({ el: `Ο δείκτης μάζας σώματος είναι ${bmi.toFixed(1)} (λιποβαρές). Δεν μπαίνει έλλειμμα: το πλάνο είναι για διατήρηση.`, en: `BMI is ${bmi.toFixed(1)} (underweight). No deficit: the plan is set to maintenance.` });
    goal = "maintain";
  }
  const deltaPct: Record<Goal, Record<Pace, number>> = {
    lose: { slow: -0.1, normal: -0.2, fast: -0.25 },
    recomp: { slow: -0.05, normal: -0.1, fast: -0.12 },
    maintain: { slow: 0, normal: 0, fast: 0 },
    health: { slow: 0, normal: 0, fast: 0 },
    gain: { slow: 0.05, normal: 0.1, fast: 0.15 },
    perform: { slow: 0, normal: 0.05, fast: 0.1 },
  };
  let kcal = tdee * (1 + deltaPct[goal][i.pace]);
  if (goal === "lose" && tdee - kcal > 1000) kcal = tdee - 1000;
  if (pregnant) { kcal += 300; reasons.push({ el: "+300 kcal για την εγκυμοσύνη (2ο–3ο τρίμηνο).", en: "+300 kcal for pregnancy (2nd–3rd trimester).", src: ["pregnancy"] }); }
  if (breastfeeding) { kcal += 400; reasons.push({ el: "+400 kcal για τον θηλασμό.", en: "+400 kcal for breastfeeding.", src: ["iom"] }); }
  const floor = Math.max(i.sex === "f" ? 1200 : 1500, bmr);
  if (kcal < floor - 30) {
    kcal = floor;
    warnings.push({ el: `Οι θερμίδες κρατήθηκαν στις ${r0(floor)} kcal, το κατώτερο ασφαλές όριο για αυτό το άτομο.`, en: `Calories were kept at ${r0(floor)} kcal, the lowest safe level for this person.`, src: ["issnDiets"] });
  } else if (kcal < floor) kcal = floor;
  if (i.kcal) {
    kcal = i.kcal;
    reasons.push({ el: `Ο προπονητής όρισε τις θερμίδες στις ${r0(kcal)} kcal.`, en: `The coach set calories to ${r0(kcal)} kcal.` });
  }
  kcal = Math.round(kcal / 10) * 10;
  const delta = r0(kcal - tdee);
  const weekly_kg = Math.round((delta * 7 / 7700) * 100) / 100;
  if (delta < -50) reasons.push({ el: `Έλλειμμα ${-delta} kcal την ημέρα: αναμενόμενη απώλεια περίπου ${(-weekly_kg).toFixed(2).replace(".", ",")} kg την εβδομάδα (τις πρώτες εβδομάδες χάνεται και νερό).`, en: `A deficit of ${-delta} kcal a day: expected loss of about ${(-weekly_kg).toFixed(2)} kg a week (some water is lost in the first weeks too).`, src: ["hall", "helms"] });
  else if (delta > 50) reasons.push({ el: `Πλεόνασμα ${delta} kcal την ημέρα: αργή αύξηση βάρους (≈ ${weekly_kg.toFixed(2).replace(".", ",")} kg/εβδομάδα) ώστε να είναι κυρίως μυς.`, en: `A surplus of ${delta} kcal a day: slow gain (≈ ${weekly_kg.toFixed(2)} kg/week) so that it is mostly muscle.`, src: ["issnDiets"] });

  // Protein: per kg of a reference weight (for BMI > 30, weight at BMI 25 plus a quarter of the excess).
  const atBmi25 = 25 * h * h;
  const ref = i.weight_kg > atBmi25 * 1.2 ? atBmi25 + 0.25 * (i.weight_kg - atBmi25) : i.weight_kg;
  const trains = i.train_days > 0;
  const gkgByGoal: Record<Goal, number> = { lose: i.pace === "fast" ? 2.2 : 2.0, recomp: 2.0, gain: 1.8, maintain: trains ? 1.6 : 1.2, perform: i.train_type === "endurance" ? 1.5 : 1.7, health: trains ? 1.4 : 1.2 };
  let gkg = gkgByGoal[goal];
  if (i.age >= 65) gkg = Math.max(gkg, 1.3);
  if (i.diet === "vegan" || i.diet === "fast") gkg = Math.min(2.4, gkg + 0.1);
  if (i.protein_gkg) gkg = i.protein_gkg;
  if (i.conditions.includes("kidney")) {
    gkg = Math.min(gkg, 0.8);
    warnings.push({ el: "Νεφρική νόσος: η πρωτεΐνη περιορίστηκε στα 0,8 g/kg. Το πλάνο πρέπει να το εγκρίνει ο νεφρολόγος ή κλινικός διαιτολόγος.", en: "Kidney disease: protein was limited to 0.8 g/kg. The plan must be approved by the nephrologist or a clinical dietitian.", src: ["kdigo"] });
  }
  const protein = r0(gkg * ref);
  reasons.push({
    el: `Πρωτεΐνη ${gkg.toString().replace(".", ",")} g/kg${ref !== i.weight_kg ? ` (υπολογισμένη σε ${r0(ref)} kg, όχι στο συνολικό βάρος)` : ""} = ${protein} g την ημέρα, μοιρασμένη σε ${i.meals} γεύματα.`,
    en: `Protein ${gkg} g/kg${ref !== i.weight_kg ? ` (based on ${r0(ref)} kg, not total body weight)` : ""} = ${protein} g a day, spread over ${i.meals} meals.`,
    src: goal === "lose" || goal === "recomp" ? ["issnProtein", "helms"] : ["issnProtein", "morton"],
  });

  // Fat and carbohydrate
  const diabetes = i.conditions.includes("diabetes");
  let fatPct = i.diet === "lowcarb" ? 0.4 : goal === "perform" ? 0.25 : i.diet === "med" ? 0.33 : 0.3;
  let fat = Math.max((kcal * fatPct) / 9, 0.6 * ref);
  let carbs = (kcal - protein * 4 - fat * 9) / 4;
  const carbCap = i.diet === "lowcarb" ? Math.max(100, kcal * 0.25 / 4) : diabetes ? kcal * 0.4 / 4 : Infinity;
  if (carbs > carbCap) {
    carbs = carbCap;
    fat = (kcal - protein * 4 - carbs * 4) / 9;
    fatPct = (fat * 9) / kcal;
  }
  if (carbs < 0) { carbs = 0; fat = (kcal - protein * 4) / 9; }
  carbs = r0(carbs); fat = r0(fat);
  reasons.push({
    el: `Λίπος ${fat} g (${r0((fat * 9 / kcal) * 100)}% των θερμίδων)${i.diet === "med" ? ", κυρίως από ελαιόλαδο, ξηρούς καρπούς και ψάρι" : ""}. Υδατάνθρακες ${carbs} g (${r0((carbs * 4 / kcal) * 100)}%)${goal === "perform" ? " για καύσιμο στην προπόνηση" : ""}.`,
    en: `Fat ${fat} g (${r0((fat * 9 / kcal) * 100)}% of calories)${i.diet === "med" ? ", mostly from olive oil, nuts and fish" : ""}. Carbohydrate ${carbs} g (${r0((carbs * 4 / kcal) * 100)}%)${goal === "perform" ? " to fuel training" : ""}.`,
    src: i.diet === "med" ? ["acsm", "predimed"] : ["acsm"],
  });
  if (goal === "perform" && carbs / ref < 5 && i.train_type === "endurance") warnings.push({ el: `Οι υδατάνθρακες είναι ${(carbs / ref).toFixed(1)} g/kg. Για αθλητές αντοχής με πολλή προπόνηση προτείνονται 5–7 g/kg: σκεφτείτε να αυξήσετε τις θερμίδες.`, en: `Carbohydrate is ${(carbs / ref).toFixed(1)} g/kg. Endurance athletes with high training loads are advised 5–7 g/kg: consider raising calories.`, src: ["acsm"] });

  const fiber = Math.max(25, r0((kcal / 1000) * 14));
  const water_l = Math.round((i.weight_kg * 0.035 + (i.train_minutes * i.train_days / 7 / 60) * 0.6) * 10) / 10;
  reasons.push({ el: `Φυτικές ίνες τουλάχιστον ${fiber} g και νερό περίπου ${String(water_l).replace(".", ",")} λίτρα την ημέρα (περισσότερο σε ζέστη και προπόνηση).`, en: `Fibre at least ${fiber} g and about ${water_l} litres of water a day (more in hot weather and on training days).`, src: ["iom", "efsaWater"] });

  if (diabetes) warnings.push({ el: "Διαβήτης: υδατάνθρακες έως 40% των θερμίδων, από τρόφιμα χαμηλού γλυκαιμικού δείκτη, μοιρασμένοι σε όλη τη μέρα. Χρειάζεται συνεννόηση με τον γιατρό για τα φάρμακα (κίνδυνος υπογλυκαιμίας).", en: "Diabetes: carbohydrate up to 40% of calories, from low-glycaemic foods, spread through the day. Coordinate with the doctor about medication (risk of hypoglycaemia).", src: ["ada"] });
  if (i.conditions.includes("hypertension")) warnings.push({ el: "Υπέρταση: λιγότερο από 2 g νάτριο (5 g αλάτι) την ημέρα, χωρίς προσθήκη αλατιού στο τραπέζι. Προσοχή σε χαλλούμι, φέτα, ελιές, αλλαντικά.", en: "High blood pressure: under 2 g sodium (5 g salt) a day, no added table salt. Watch halloumi, feta, olives and cured meats.", src: ["whoSodium", "dash"] });
  if (i.conditions.includes("cholesterol")) warnings.push({ el: "Υψηλή χοληστερίνη: κορεσμένα λιπαρά κάτω από 10% των θερμίδων. Προτιμήστε ψάρι, όσπρια, ελαιόλαδο και βρώμη.", en: "High cholesterol: saturated fat under 10% of calories. Prefer fish, legumes, olive oil and oats.", src: ["esc"] });
  if (bmi >= 35 || i.conditions.length) warnings.push({ el: "Το πλάνο είναι εκπαιδευτικό και δεν αντικαθιστά ιατρική ή διαιτολογική συμβουλή. Σε παθήσεις συνεργαστείτε με εγγεγραμμένο διαιτολόγο.", en: "This plan is educational and does not replace medical or dietetic advice. With medical conditions, work with a registered dietitian." });

  return { bmr: r0(bmr), tdee: r0(tdee), kcal, protein, carbs, fat, fiber, water_l, protein_gkg: gkg, method, delta, weekly_kg, bmi: Math.round(bmi * 10) / 10, reasons, warnings };
}

// ── Meal plan ────────────────────────────────────────────────
type Comp = { role: Role; options: string[]; fixed?: number; optional?: boolean };
type Template = { id: string; slot: Slot; weight: number; comps: Comp[] };

const PROTEIN_MAIN = ["chicken", "turkey", "beef", "mince", "pork", "salmon", "whitefish", "tuna", "shrimp", "octopus", "tofu", "eggs", "halloumi"];
const STARCH_MAIN = ["rice", "brownrice", "pasta", "bulgur", "potato", "sweetpotato", "quinoa"];
const VEG = ["salad", "broccoli", "greenbeans", "greens", "zucchini", "roastveg"];
const FRUIT = ["berries", "apple", "banana", "orange", "pear"];
const LEGUMES = ["lentils", "chickpeas", "beans"];
const MILK = ["milk", "lfmilk", "soymilk", "oatmilk"];

const TEMPLATES: Template[] = [
  { id: "yogbowl", slot: "b", weight: 3, comps: [{ role: "P", options: ["yogurt", "yogurt0", "soyyog"] }, { role: "C", options: ["oats"] }, { role: "F", options: ["walnuts", "almonds", "pb", "tahini"], optional: true }, { role: "R", options: ["berries", "banana", "apple"], fixed: 100 }] },
  { id: "eggtoast", slot: "b", weight: 3, comps: [{ role: "P", options: ["eggs", "whites"] }, { role: "C", options: ["bread"] }, { role: "F", options: ["avocado", "feta", "oil"], optional: true }, { role: "V", options: ["salad"], fixed: 100 }] },
  { id: "porridge", slot: "b", weight: 2, comps: [{ role: "M", options: MILK, fixed: 200, optional: true }, { role: "P", options: ["whey", "pea"] }, { role: "C", options: ["oats"] }, { role: "F", options: ["pb", "almonds", "tahini"], optional: true }, { role: "R", options: ["banana", "berries"], fixed: 100 }] },
  { id: "cottage", slot: "b", weight: 1, comps: [{ role: "P", options: ["cottage", "halloumi"] }, { role: "C", options: ["bread", "ricecakes"] }, { role: "F", options: ["walnuts", "almonds", "avocado"], optional: true }, { role: "R", options: ["apple", "pear", "orange"], fixed: 150 }] },
  { id: "tofuscramble", slot: "b", weight: 2, comps: [{ role: "P", options: ["tofu"] }, { role: "C", options: ["bread"] }, { role: "F", options: ["avocado", "oil", "tahini"], optional: true }, { role: "V", options: ["salad"], fixed: 100 }] },
  { id: "plate", slot: "m", weight: 4, comps: [{ role: "P", options: PROTEIN_MAIN }, { role: "C", options: STARCH_MAIN }, { role: "F", options: ["oil", "avocado", "olives", "feta", "tahini"], optional: true }, { role: "V", options: VEG, fixed: 200 }] },
  { id: "legumes", slot: "m", weight: 1, comps: [{ role: "P", options: ["lentils", "chickpeas", "beans"] }, { role: "P", options: ["tofu", "eggs", "tuna", "halloumi"], optional: true }, { role: "C", options: ["bread", "bulgur", "rice", "brownrice"], optional: true }, { role: "F", options: ["oil", "olives", "feta", "tahini"], optional: true }, { role: "V", options: ["salad", "greens", "roastveg"], fixed: 150 }] },
  { id: "yogsnack", slot: "s", weight: 3, comps: [{ role: "P", options: ["yogurt", "yogurt0", "cottage", "soyyog"] }, { role: "R", options: FRUIT, fixed: 120 }, { role: "F", options: ["almonds", "walnuts", "pb"], optional: true }] },
  { id: "shake", slot: "s", weight: 2, comps: [{ role: "P", options: ["whey", "pea"] }, { role: "M", options: MILK, fixed: 250, optional: true }, { role: "R", options: ["banana", "apple", "orange"], fixed: 120 }, { role: "F", options: ["almonds", "pb"], optional: true }] },
  { id: "savoury", slot: "s", weight: 1, comps: [{ role: "P", options: ["eggs", "tuna", "tofu"] }, { role: "C", options: ["ricecakes", "bread"] }, { role: "V", options: ["salad"], fixed: 100, optional: true }] },
];

/** Tags each diet leaves out. */
const DIET_TAGS: Record<Diet, Tag[]> = {
  omni: [], med: [], lowcarb: [],
  pesc: ["meat"],
  veg: ["meat", "fish", "shellfish"],
  vegan: ["meat", "fish", "shellfish", "egg", "dairy", "honey"],
  // Orthodox fasting: no meat, fish with a backbone, eggs or dairy; shellfish, octopus and oil are fine.
  fast: ["meat", "fish", "egg", "dairy"],
};

export function allowedFoods(i: Input) {
  const bad = new Set<Tag>([...DIET_TAGS[i.diet], ...(i.avoid as Tag[])]);
  const plantDiet = i.diet === "vegan" || i.diet === "fast" || i.diet === "veg";
  if (!plantDiet && !i.avoid.includes("dairy") && !i.avoid.includes("lactose")) bad.add("plant");
  if (i.conditions.includes("diabetes")) { bad.add("highgi"); bad.add("honey"); }
  const dislikes = new Set(i.dislikes);
  return new Set(FOODS.filter((f) => !dislikes.has(f.id) && !f.tags.some((t) => bad.has(t))).map((f) => f.id));
}

/** Small seeded random generator (mulberry32), so the same input always gives the same plan. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (...n: number[]) => n.reduce((h, x) => Math.imul(h ^ (x + 0x9e3779b9), 2654435761) >>> 0, 2166136261);

const itemTotals = (f: Food, g: number): Totals => ({ kcal: (f.k * g) / 100, p: (f.p * g) / 100, c: (f.c * g) / 100, f: (f.f * g) / 100, fb: (f.fb * g) / 100 });
const sum = (xs: Totals[]): Totals => xs.reduce((a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f, fb: a.fb + b.fb }), { kcal: 0, p: 0, c: 0, f: 0, fb: 0 });
const roundT = (t: Totals): Totals => ({ kcal: r0(t.kcal), p: r0(t.p), c: r0(t.c), f: r0(t.f), fb: r0(t.fb) });
const MAIN: Record<string, keyof Totals> = { P: "p", C: "c", F: "f" };

/** Rounds grams to what people actually serve: whole eggs and slices, half scoops, 5 g steps. */
function serve(f: Food, g: number) {
  if (g <= 0) return 0;
  if (f.unit?.whole) return Math.max(1, Math.round(g / f.unit.g)) * f.unit.g;
  if (f.unit) return Math.max(0.5, Math.round((g / f.unit.g) * 2) / 2) * f.unit.g;
  return Math.max(5, r5(g));
}

type Pick = { food: Food; role: Role; g: number; fixed: boolean; optional?: boolean };

/** Grams of the P, C and F foods that best hit the meal's macros (Gauss-Seidel on the 3 main nutrients, within portion limits). */
function solve(picks: Pick[], target: { p: number; c: number; f: number }) {
  const free = picks.filter((x) => !x.fixed && MAIN[x.role]);
  const low = (x: Pick) => (x.role === "F" || x.optional ? 0 : x.food.min ?? 0);
  for (const x of free) x.g = x.food.min ?? 30;
  for (let it = 0; it < 40; it++) {
    for (const x of free) {
      const m = MAIN[x.role] as "p" | "c" | "f";
      const others = picks.filter((y) => y !== x).reduce((s, y) => s + (y.food[m] * y.g) / 100, 0);
      const need = target[m] - others;
      const g = x.food[m] > 0 ? (need / x.food[m]) * 100 : 0;
      x.g = clamp(g, low(x), x.food.max ?? 400);
    }
  }
}

function chooseTemplate(slot: Slot, allowed: Set<string>, rand: () => number, diet: Diet) {
  const ok = TEMPLATES.filter((t) => t.slot === slot && t.comps.every((c) => c.optional || c.options.some((o) => allowed.has(o))));
  if (!ok.length) return null;
  const w = (t: Template) => t.weight * (t.id === "legumes" && ["veg", "vegan", "fast"].includes(diet) ? 3 : 1);
  let r = rand() * ok.reduce((s, t) => s + w(t), 0);
  for (const t of ok) { r -= w(t); if (r <= 0) return t; }
  return ok[ok.length - 1];
}

function buildMeal(i: Input, slot: Slot, name: L, target: { p: number; c: number; f: number }, allowed: Set<string>, rand: () => number, avoidP: Set<string>): Meal {
  const tpl = chooseTemplate(slot, allowed, rand, i.diet);
  const picks: Pick[] = [];
  if (tpl) {
    for (const c of tpl.comps) {
      let opts = c.options.filter((o) => allowed.has(o));
      if (!opts.length) continue;
      if (c.role === "P") { const fresh = opts.filter((o) => !avoidP.has(o)); if (fresh.length) opts = fresh; }
      // Lower carb: the starch is optional and smaller; prefer vegetables-heavy plates.
      if (c.role === "C" && i.diet === "lowcarb" && slot !== "b" && rand() < 0.5) continue;
      const food = FOOD[opts[Math.floor(rand() * opts.length)]];
      picks.push({ food, role: c.role, g: c.fixed ?? 0, fixed: c.fixed != null, optional: c.optional });
    }
  }
  if (!picks.some((x) => x.role === "P")) {
    // Fallback when nothing in the templates fits the restrictions: any allowed protein for this meal.
    const any = FOODS.find((f) => f.role === "P" && allowed.has(f.id) && f.slots.includes(slot)) ?? FOODS.find((f) => f.role === "P" && allowed.has(f.id));
    if (any) picks.unshift({ food: any, role: "P", g: 0, fixed: false });
  }
  solve(picks, target);
  const items: PlanItem[] = picks
    .map((x) => ({ x, g: x.fixed ? x.g : serve(x.food, x.g) }))
    .filter(({ x, g }) => g > 0 && !(x.optional && x.role === "C" && g < 25))
    .map(({ x, g }) => item(x.food, g));
  const p = picks.find((x) => x.role === "P");
  if (p) avoidP.add(p.food.id);
  return { slot, name, items, totals: roundT(sum(items)) };
}

function item(f: Food, g: number): PlanItem {
  const t = roundT(itemTotals(f, g));
  const count = f.unit ? Math.round((g / f.unit.g) * 2) / 2 : undefined;
  return { food: f.id, name: f.name, g: r0(g), ...(f.unit ? { unit: count === 1 ? f.unit.one : f.unit.many, count } : {}), ...t };
}

/**
 * Brings the day close to the targets: starch portions move toward the carbohydrate target and fat portions
 * toward the fat target (protein portions stay). When the day is still over the calories, milk drinks and legumes shrink too.
 */
function tuneDay(day: PlanDay, t: Targets) {
  for (let pass = 0; pass < 3; pass++) {
    const tot = sum(day.meals.map((m) => m.totals));
    const items = day.meals.flatMap((m) => m.items);
    const kcalOf = (role: Role) => items.filter((x) => FOOD[x.food]?.role === role).reduce((s, x) => s + x.kcal, 0);
    const cK = kcalOf("C"), fK = kcalOf("F");
    const k: Partial<Record<Role, number>> = {
      C: cK ? clamp(1 + ((t.carbs - tot.c) * 4) / cK, 0.4, 1.8) : 1,
      F: fK ? clamp(1 + ((t.fat - tot.f) * 9) / fK, 0.4, 1.8) : 1,
    };
    const extraKcal = tot.kcal + (cK * ((k.C ?? 1) - 1)) + (fK * ((k.F ?? 1) - 1)) - t.kcal;
    const shrink = extraKcal > t.kcal * 0.05 ? clamp(1 - extraKcal / (kcalOf("M") + items.filter((x) => LEGUMES.includes(x.food)).reduce((s, x) => s + x.kcal, 0) || 1), 0.6, 1) : 1;
    if (Math.abs((k.C ?? 1) - 1) < 0.04 && Math.abs((k.F ?? 1) - 1) < 0.04 && shrink === 1) break;
    for (const m of day.meals) {
      m.items = m.items.map((x) => {
        const f = FOOD[x.food];
        if (!f) return x;
        const factor = f.role === "C" || f.role === "F" ? k[f.role]! : f.role === "M" || LEGUMES.includes(f.id) ? shrink : 1;
        if (factor === 1) return x;
        const g = Math.min(f.max ?? 500, f.role === "M" ? r5(x.g * factor) : serve(f, x.g * factor));
        return item(f, Math.max(f.role === "F" ? 0 : f.role === "C" ? Math.min(f.min ?? 0, 30) : 100, g));
      }).filter((x) => x.g > 0);
      m.totals = roundT(sum(m.items));
    }
  }
  day.totals = roundT(sum(day.meals.map((m) => m.totals)));
}

export function buildPlan(input: Input, targets: Targets): Plan {
  const allowed = allowedFoods(input);
  const layout = SLOTS[input.meals] ?? SLOTS[4];
  const names = SLOT_NAMES[input.meals] ?? SLOT_NAMES[4];
  // Protein is spread evenly over the main meals (≥ 20–40 g each); snacks get a smaller share.
  const pShare = layout.map((s) => (s.slot === "s" ? 0.6 : 1));
  const pNorm = pShare.reduce((a, b) => a + b, 0);
  const days: PlanDay[] = [];
  let yesterday = new Set<string>();
  for (let d = 0; d < input.days; d++) {
    const today = new Set<string>();
    const meals = layout.map((s, m) => {
      const rand = rng(hash(input.seed, d, m, input.swaps[`${d}.${m}`] ?? 0));
      const target = { p: (targets.protein * pShare[m]) / pNorm, c: targets.carbs * s.share, f: targets.fat * s.share };
      const avoid = new Set([...today, ...(s.slot === "m" ? yesterday : [])]);
      const meal = buildMeal(input, s.slot, names[m], target, allowed, rand, avoid);
      const p = meal.items.find((x) => FOOD[x.food]?.role === "P");
      if (p) today.add(p.food);
      return meal;
    });
    const day: PlanDay = { meals, totals: roundT(sum(meals.map((x) => x.totals))) };
    tuneDay(day, targets);
    days.push(day);
    yesterday = today;
  }
  const avg = roundT(sum(days.map((d) => d.totals)));
  for (const k of Object.keys(avg) as (keyof Totals)[]) avg[k] = r0(avg[k] / (days.length || 1));
  const notes = tips(input);
  if (avg.p < targets.protein * 0.9) notes.unshift({ el: `Με αυτούς τους περιορισμούς το πλάνο δίνει κατά μέσο όρο ${avg.p} g πρωτεΐνη αντί για ${targets.protein} g. Αν γίνεται, προσθέστε ένα ρόφημα πρωτεΐνης ή χαλαρώστε κάποιον περιορισμό.`, en: `With these restrictions the plan averages ${avg.p} g protein instead of ${targets.protein} g. If possible, add a protein shake or relax a restriction.` });
  if (Math.abs(avg.kcal - targets.kcal) / targets.kcal > 0.06) notes.unshift({ el: `Το πλάνο δίνει κατά μέσο όρο ${avg.kcal} kcal (στόχος ${targets.kcal}). Πατήστε «Άλλη επιλογή» σε ένα γεύμα ή αλλάξτε τους περιορισμούς για πιο κοντινό αποτέλεσμα.`, en: `The plan averages ${avg.kcal} kcal (target ${targets.kcal}). Tap "Another option" on a meal or change the restrictions for a closer match.` });
  return { version: NUTRITION_VERSION, days, avg, tips: notes };
}

function tips(i: Input): Msg[] {
  const out: Msg[] = [
    { el: "Πρωτεΐνη σε κάθε γεύμα (20–40 g) βοηθά περισσότερο τους μύες από το να τρώγεται όλη μαζί.", en: "Protein at every meal (20–40 g) supports muscle better than eating it all at once.", src: ["areta", "issnProtein"] },
    { el: "Μισό πιάτο λαχανικά στο μεσημεριανό και στο βραδινό. Τουλάχιστον 2 φρούτα την ημέρα.", en: "Half a plate of vegetables at lunch and dinner. At least 2 portions of fruit a day.", src: ["dga", "eatwell", "greekGuide"] },
    { el: "Ζυγίστε τα τρόφιμα τις πρώτες 2 εβδομάδες για να μάθετε τις ποσότητες. Τα δημητριακά και το κρέας ζυγίζονται μαγειρεμένα.", en: "Weigh food for the first 2 weeks to learn the portions. Grains and meat are weighed cooked." },
    { el: "Μπορείτε να αλλάξετε ένα τρόφιμο με άλλο της ίδιας ομάδας (π.χ. κοτόπουλο ↔ γαλοπούλα, ρύζι ↔ πουργούρι).", en: "You can swap a food for another from the same group (e.g. chicken ↔ turkey, rice ↔ bulgur)." },
  ];
  if (i.goal === "lose" || i.goal === "recomp") out.push({ el: "Ζυγιστείτε 2–3 φορές την εβδομάδα το πρωί και κοιτάξτε τον μέσο όρο. Αν σε 2–3 εβδομάδες δεν αλλάζει, μειώνουμε 100–150 kcal.", en: "Weigh yourself 2–3 times a week in the morning and watch the average. If it does not move in 2–3 weeks, we drop 100–150 kcal.", src: ["helms"] });
  if (i.goal === "gain") out.push({ el: "Στόχος +0,25–0,5% του βάρους τον μήνα για αρχάριους λίγο περισσότερο. Αν ανεβαίνει πιο γρήγορα, μειώνουμε 100–150 kcal.", en: "Aim for about +0.25–0.5% of body weight a month (a little more for beginners). If it rises faster, we drop 100–150 kcal.", src: ["issnDiets"] });
  if (i.train_days > 0) out.push({ el: "Τις μέρες προπόνησης βάλτε ένα από τα γεύματα με υδατάνθρακες 1–3 ώρες πριν, και ένα με πρωτεΐνη μέσα σε 2 ώρες μετά.", en: "On training days, have a carbohydrate meal 1–3 hours before and a protein meal within 2 hours after.", src: ["acsm", "issnProtein"] });
  if (i.diet === "vegan" || i.diet === "fast") out.push({ el: "Στη φυτική διατροφή χρειάζεται βιταμίνη B12 (συμπλήρωμα) και συνδυασμός οσπρίων με δημητριακά για πλήρη πρωτεΐνη.", en: "A plant-based diet needs vitamin B12 (supplement) and legumes combined with grains for complete protein.", src: ["acsm"] });
  if (i.diet === "med") out.push({ el: "Μεσογειακή διατροφή: ψάρι 2 φορές την εβδομάδα, όσπρια 2–3 φορές, ελαιόλαδο ως κύριο λίπος, λίγο κόκκινο κρέας.", en: "Mediterranean pattern: fish twice a week, legumes 2–3 times, olive oil as the main fat, little red meat.", src: ["predimed", "greekGuide"] });
  return out;
}

/** Everything to buy for one week: the plan's days repeated over 7 days, grouped for the supermarket. */
export function shoppingList(plan: Plan): ShopItem[] {
  const grams = new Map<string, number>();
  if (!plan.days.length) return [];
  for (let d = 0; d < 7; d++) for (const m of plan.days[d % plan.days.length].meals) for (const x of m.items) grams.set(x.food, (grams.get(x.food) ?? 0) + x.g);
  const order: Food["shop"][] = ["meat", "fish", "eggs", "dairy", "legumes", "grains", "veg", "fruit", "fats", "other"];
  return [...grams].map(([id, g]) => {
    const f = FOOD[id];
    const count = f?.unit?.whole ? Math.ceil(g / f.unit.g) : undefined;
    return { food: id, name: f?.name ?? { el: id, en: id }, g: r5(g), group: f?.shop ?? "other", ...(count ? { count, unit: count === 1 ? f!.unit!.one : f!.unit!.many } : {}) };
  }).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.el.localeCompare(b.name.el));
}

export const SHOP_LABEL: Record<Food["shop"], L> = {
  meat: { el: "Κρέας", en: "Meat" }, fish: { el: "Ψάρι και θαλασσινά", en: "Fish and seafood" }, eggs: { el: "Αυγά", en: "Eggs" },
  dairy: { el: "Γαλακτοκομικά και ροφήματα", en: "Dairy and drinks" }, legumes: { el: "Όσπρια", en: "Legumes" }, grains: { el: "Δημητριακά και ψωμί", en: "Grains and bread" },
  veg: { el: "Λαχανικά και πατάτες", en: "Vegetables and potatoes" }, fruit: { el: "Φρούτα", en: "Fruit" }, fats: { el: "Λάδι, ξηροί καρποί, ελιές", en: "Oil, nuts, olives" },
  other: { el: "Άλλα", en: "Other" },
};

/** One call for everything: cleaned input, targets and plan. */
export function nutrition(raw: unknown) {
  const input = sanitizeInput(raw);
  const targets = calcTargets(input);
  const plan = buildPlan(input, targets);
  return { input, targets, plan };
}

export const tr = (l: L | null | undefined, lang: "el" | "en") => (l ? l[lang] ?? l.el : "");
export { FOODS, FOOD };
export type { Food, L, Slot };
