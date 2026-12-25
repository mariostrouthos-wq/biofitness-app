// Personalised program engine.
// Pure function: profile + list of exercises that exist (+ optional tagged library) → program with a reason for each choice.
// No database, no screens, so the same code can run in BioFitness and later in Anatomy 3D.
// Text is Greek with {placeholders} (Msg); the app translates it with t().
import {
  ALL_TOKENS, CONDITION_AVOID, CONDITION_LABEL, EQUIPMENT, FALLBACK, FOCUS_POOLS, MOVE_POOLS, POOLS, POOL_MUSCLES, PREHAB, REGION_LABEL, REHAB_SAFE, SPORTS, STRESS_NAMES, sportOf,
  type Condition, type Pool, type PoolItem, type Region,
} from "./pools";
import { FLAG_AVOID, GROUPS_OF, injuryLimit, jointLoad, skipsMuscle } from "./safety";
import type { Check, Day, Goal, Item, LibraryEntry, Level, Model, Move, Msg, Profile, Result, Role } from "./types";

export { libraryStress } from "./safety";

export const ENGINE_VERSION = "2.4.0";

const LV: Level[] = ["b", "i", "a", "e"];
export const LEVEL_LABEL: Record<Level, string> = { b: "Αρχάριος", i: "Μέσος", a: "Προχωρημένος", e: "Ελίτ / επαγγελματίας" };
export const LEVEL_DB: Record<Level, string> = { b: "beginner", i: "intermediate", a: "advanced", e: "elite" };
/** Goal names as stored in programs.goal. */
export const GOAL_LABEL: Record<Goal, string> = {
  hyp: "Μυϊκή μάζα", str: "Δύναμη", fat: "Απώλεια βάρους", fit: "Γενική φυσική κατάσταση", end: "Αντοχή",
  pow: "Ισχύς & ταχύτητα", ath: "Αθλητική απόδοση", mob: "Κινητικότητα", health: "Υγεία & αποκατάσταση",
};

const m = (k: string, v?: Msg["v"], extra: Omit<Msg, "k" | "v"> = {}): Msg => ({ k, ...(v ? { v } : {}), ...extra });

// ---------------------------------------------------------------- random numbers with a fixed seed
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------- prescriptions
type Rx = { sets: number; reps?: string | null; rest: number; load?: string | null; duration?: string | null };
const by = <T,>(li: number, arr: T[]) => arr[Math.min(li, arr.length - 1)];

function baseRx(goal: Goal, role: Role, li: number): Rx {
  const iso: Rx = { sets: by(li, [2, 2, 3, 3]), reps: "12-15", rest: 60, load: "RIR 1-2" };
  const core: Rx = { sets: by(li, [2, 3, 3, 3]), reps: "10-12", rest: 45 };
  const power: Rx = { sets: by(li, [3, 4, 5, 5]), reps: "3", rest: by(li, [120, 150, 180, 180]), load: "εκρηκτικά, μέγιστη πρόθεση ταχύτητας" };
  const plyo: Rx = { sets: 3, reps: "5", rest: 90, load: "εκρηκτικά, μέγιστη πρόθεση ταχύτητας" };
  if (role === "power") return power;
  if (role === "plyo") return plyo;
  if (role === "core") return goal === "end" ? { ...core, reps: "15", rest: 30 } : core;
  if (role === "bal") return { sets: 2, duration: by(li, ["20″", "30″"]), rest: 30 };
  if (role === "mob") return { sets: 2, reps: "8-10", rest: 15 };
  switch (goal) {
    case "str":
      if (role === "main") return { sets: by(li, [3, 4, 5, 5]), reps: by(li, ["6-8", "4-6", "3-5", "2-5"]), rest: by(li, [150, 180, 180, 240]), load: by(li, ["RIR 3", "RIR 2", "RIR 1-2"]) };
      if (role === "sec") return { sets: by(li, [3, 3, 4]), reps: by(li, ["8-10", "6-8", "5-8"]), rest: 120, load: "RIR 2" };
      if (role === "acc") return { sets: 3, reps: "8-12", rest: 90, load: "RIR 2" };
      return { ...iso, reps: "10-15" };
    case "hyp":
      if (role === "main") return { sets: by(li, [3, 3, 4]), reps: by(li, ["8-12", "6-10"]), rest: by(li, [90, 120, 120, 150]), load: by(li, ["RIR 3", "RIR 2", "RIR 1-2", "RIR 0-2"]) };
      if (role === "sec") return { sets: by(li, [2, 3, 3, 4]), reps: "8-12", rest: 90, load: "RIR 2" };
      if (role === "acc") return { sets: 3, reps: "10-12", rest: 75, load: by(li, ["RIR 2", "RIR 1-2"]) };
      return { ...iso, sets: by(li, [2, 3, 3, 4]), load: by(li, ["RIR 2", "RIR 1-2", "RIR 0-2"]) };
    case "fat":
      if (role === "main") return { sets: by(li, [2, 3, 3, 4]), reps: by(li, ["10-12", "8-12", "8-10"]), rest: by(li, [60, 75, 90]), load: "RPE 7-8" };
      if (role === "sec" || role === "acc") return { sets: by(li, [2, 3]), reps: "10-12", rest: 60, load: "RPE 7-8" };
      return { ...iso, sets: by(li, [2, 2, 3]), rest: 45, load: "RPE 7-8" };
    case "end":
      if (role === "main") return { sets: by(li, [2, 3]), reps: by(li, ["12-15", "12-20", "15-20"]), rest: by(li, [45, 45, 30]), load: "RPE 6-7" };
      if (role === "sec" || role === "acc") return { sets: by(li, [2, 3]), reps: "15-20", rest: 30, load: "RPE 6-7" };
      return { ...iso, sets: 2, reps: "15-20", rest: 30, load: "RPE 6-7" };
    case "pow":
    case "ath":
      if (role === "main") return { sets: by(li, [3, 3, 4]), reps: by(li, ["6-8", "4-6", "3-5"]), rest: 150, load: by(li, ["RIR 3", "RIR 2"]) };
      if (role === "sec") return { sets: 3, reps: goal === "ath" ? "6-10" : "6-8", rest: 120, load: "RIR 2" };
      if (role === "acc") return { sets: 3, reps: "8-12", rest: 90, load: "RIR 2" };
      return { ...iso, reps: "10-15" };
    case "mob":
      return { sets: by(li, [2, 2, 3]), reps: "10-12", rest: 60, load: "RPE 6" };
    case "health":
      if (role === "main") return { sets: by(li, [2, 2, 3]), reps: "10-15", rest: 75, load: "RPE 5-7" };
      return { sets: 2, reps: "10-15", rest: 60, load: "RPE 5-7" };
    default: // fit
      if (role === "main") return { sets: by(li, [2, 3]), reps: by(li, ["10-12", "8-12", "8-10"]), rest: by(li, [75, 90, 90, 120]), load: "RPE 6-7" };
      if (role === "sec" || role === "acc") return { sets: by(li, [2, 3]), reps: "10-12", rest: 60, load: "RPE 6-7" };
      return { ...iso, sets: 2, rest: 45, load: "RPE 6-7" };
  }
}

// Exercise-specific adjustments (from the catalog generator): time, distance, per side, ballistic.
const TIMED: Record<string, string[]> = {
  Plank: ["30″", "45″", "60″", "60″"], "Knee Plank": ["20″", "30″", "40″", "40″"], "Side Plank": ["20″", "30″", "40″", "45″"],
  "Hollow Hold": ["20″", "30″", "40″", "45″"], "Wall Sit": ["30″", "45″", "60″", "60″"], "Copenhagen Plank": ["15″", "20″", "30″", "40″"],
  "Bear Crawl": ["20″", "30″", "40″", "45″"], "Single-leg Stand": ["20″", "30″", "30″", "30″"], "Deep Squat Hold": ["30″", "45″", "60″", "60″"],
  "Hip Flexor Stretch": ["30″", "30″", "45″", "45″"], "Pigeon Stretch": ["30″", "30″", "45″", "45″"], "Cobra Stretch": ["30″", "30″", "30″", "30″"],
  "Hamstring Stretch": ["30″", "30″", "45″", "45″"], "Child's Pose": ["45″", "45″", "60″", "60″"],
};
const CARRY: Record<string, string> = { "Farmer's Walk": "30 m", "Suitcase Carry": "20 m ανά χέρι", "Sled Push": "20 m", "Tandem Walk": "10 m" };
const UNI_LEG = new Set(["Bulgarian Split Squat", "Walking Lunge", "Reverse Lunge", "Step-up", "Split Squat", "Barbell Lunge", "Lateral Lunge", "Forward Lunge",
  "Smith Single-Leg Split Squat", "Single-leg Glute Bridge", "Kettlebell One-Legged Deadlift", "Single-leg Calf Raise", "Cable Kickback", "Fire Hydrant", "Single-Leg Lateral Hop", "Split Jump"]);
const UNI_SIDE = new Set(["Pallof Press", "Bird Dog", "Dead Bug", "Woodchopper", "Medicine Ball Rotational Throw", "Russian Twist", "Bicycle Crunch", "Landmine 180's", "Clamshell",
  "Side-lying Hip Abduction", "Lateral Bound", "Skater Jump", "World's Greatest Stretch", "Hip 90/90", "Open Book", "Single-leg Stand", "Side Plank", "Copenhagen Plank",
  "Hip Flexor Stretch", "Pigeon Stretch", "Hamstring Stretch"]);
const UNI_ARM = new Set(["One-arm Dumbbell Row", "Concentration Curl", "Kettlebell Clean", "Dumbbell Kickback"]);
const BALLISTIC: Record<string, string> = {
  "Kettlebell Swing": "15", "Kettlebell Clean": "8 ανά χέρι", Burpee: "10", "Plyo Push-up": "6", "Box Jump": "5", "Jump Squat": "8", "Tuck Jump": "6",
  "Split Jump": "6 ανά πόδι", "Skater Jump": "8 ανά πλευρά", "Medicine Ball Slam": "10", "Pogo Hops": "20", "Broad Jump": "5", "Depth Jump": "5", "Hurdle Hops": "5",
  "Lateral Bound": "5 ανά πλευρά", "Medicine Ball Chest Pass": "8", "Medicine Ball Rotational Throw": "6 ανά πλευρά", "Nordic Hamstring Curl": "4-6", "Glute Ham Raise": "6-8",
};

/** ex = the exercise; rule = the name whose rules apply (a library variant uses its model exercise). */
function adapt(ex: string, r: Rx, li: number, rule = ex): Rx & { distance?: string | null } {
  const out: Rx & { distance?: string | null } = { ...r };
  const variant = rule !== ex;
  const variantName = ex;
  ex = rule;
  if (BALLISTIC[ex] && !r.duration) {
    out.reps = BALLISTIC[ex];
    if (out.load?.startsWith("RIR")) out.load = null;
    return out;
  }
  if (TIMED[ex]) { out.duration = by(li, TIMED[ex]); out.reps = null; }
  else if (CARRY[ex]) { out.distance = CARRY[ex]; out.reps = null; }
  if (out.reps && /^[\d-]+$/.test(out.reps)) {
    if (UNI_LEG.has(ex) || (variant && /single-leg|one-leg|pistol/i.test(variantName))) out.reps = `${out.reps} ανά πόδι`;
    else if (UNI_SIDE.has(ex) || (variant && /alternating/i.test(variantName))) out.reps = `${out.reps} ανά πλευρά`;
    else if (UNI_ARM.has(ex) || (variant && /single-arm|one-arm/i.test(variantName))) out.reps = `${out.reps} ανά χέρι`;
  }
  if (out.duration && UNI_SIDE.has(ex)) out.duration = `${out.duration} ανά πλευρά`;
  if ((out.duration || out.distance) && out.load?.startsWith("RIR")) out.load = null;
  return out;
}

// ---------------------------------------------------------------- day templates
// Slots in order of importance: when time is short, the last ones are dropped.
type Slot = [Pool, Role];
const T: Record<string, { title: string; focus: "lower" | "upper" | "full" | "cardio"; slots: Slot[] }> = {
  END: { title: "Αντοχή και κορμός", focus: "cardio", slots: [["coreAntiExt", "core"], ["coreAntiRot", "core"], ["mobility", "mob"], ["mobility", "mob"]] },
  FA: { title: "Ολόσωμη Α", focus: "full", slots: [["squat", "main"], ["hpush", "main"], ["hpull", "sec"], ["hinge", "sec"], ["coreAntiExt", "core"], ["lunge", "acc"], ["rear", "iso"], ["biceps", "iso"], ["calf", "iso"]] },
  FB: { title: "Ολόσωμη Β", focus: "full", slots: [["hinge", "main"], ["vpull", "main"], ["vpush", "sec"], ["lunge", "sec"], ["coreAntiRot", "core"], ["glute", "acc"], ["chestIso", "iso"], ["triceps", "iso"], ["hamCurl", "iso"]] },
  FC: { title: "Ολόσωμη Γ", focus: "full", slots: [["squat2", "main"], ["inclinePush", "main"], ["hpull", "sec"], ["glute", "sec"], ["coreFlex", "core"], ["vpull", "acc"], ["quadIso", "iso"], ["lat", "iso"], ["biceps", "iso"]] },
  U1: { title: "Πάνω σώμα Α", focus: "upper", slots: [["hpush", "main"], ["hpull", "main"], ["vpush", "sec"], ["vpull", "sec"], ["lat", "iso"], ["triceps", "iso"], ["biceps", "iso"], ["rear", "iso"], ["chestIso", "iso"]] },
  L1: { title: "Κάτω σώμα Α", focus: "lower", slots: [["squat", "main"], ["hinge", "sec"], ["lunge", "sec"], ["coreAntiExt", "core"], ["hamCurl", "iso"], ["quadIso", "iso"], ["calf", "iso"], ["glute", "acc"], ["abd", "iso"]] },
  U2: { title: "Πάνω σώμα Β", focus: "upper", slots: [["vpush", "main"], ["vpull", "main"], ["inclinePush", "sec"], ["hpull", "sec"], ["rear", "iso"], ["biceps", "iso"], ["triceps", "iso"], ["chestIso", "iso"], ["lat", "iso"]] },
  L2: { title: "Κάτω σώμα Β", focus: "lower", slots: [["hinge", "main"], ["squat2", "sec"], ["glute", "sec"], ["coreAntiRot", "core"], ["lunge", "acc"], ["hamCurl", "iso"], ["calf", "iso"], ["abd", "iso"], ["quadIso", "iso"]] },
  PUSH: { title: "Ώθηση (στήθος, ώμοι, τρικέφαλα)", focus: "upper", slots: [["hpush", "main"], ["vpush", "sec"], ["inclinePush", "sec"], ["lat", "iso"], ["triceps", "iso"], ["chestIso", "iso"], ["coreAntiExt", "core"], ["triceps", "iso"]] },
  PULL: { title: "Έλξη (πλάτη, δικέφαλα)", focus: "upper", slots: [["vpull", "main"], ["hpull", "main"], ["hpull", "sec"], ["rear", "iso"], ["biceps", "iso"], ["latIso", "iso"], ["coreFlex", "core"], ["biceps", "iso"], ["traps", "iso"]] },
  LEGS: { title: "Πόδια", focus: "lower", slots: [["squat", "main"], ["hinge", "sec"], ["lunge", "acc"], ["coreAntiRot", "core"], ["quadIso", "iso"], ["hamCurl", "iso"], ["calf", "iso"], ["glute", "acc"], ["abd", "iso"]] },
};
type LibItem = PoolItem & { w: number };

const LEG_MUSCLES = ["Τετρακέφαλοι", "Οπίσθιοι μηριαίοι", "Γλουτοί", "Γάμπες"];
const ROLE_ORDER: Record<Role, number> = { warm: 0, power: 1, plyo: 2, main: 3, sec: 4, acc: 5, iso: 6, bal: 7, core: 8, mob: 9, cond: 10, cool: 11 };

function split(days: number, goal: Goal, gentle: boolean): { keys: string[]; why: Msg } {
  const full = ["FA", "FB", "FC"];
  if (gentle || goal === "mob" || goal === "health" || days <= 3) {
    const keys = Array.from({ length: days }, (_, i) => full[i % 3]);
    return { keys, why: m(days <= 3 ? "{n} ημέρες → ολόσωμη προπόνηση: κάθε μυϊκή ομάδα δουλεύει σε κάθε προπόνηση." : "{n} ημέρες → ολόσωμη προπόνηση με χαμηλή ένταση, για ασφάλεια και καλή ανάκαμψη.", { n: days }) };
  }
  if (days === 4) return { keys: ["U1", "L1", "U2", "L2"], why: m("4 ημέρες → πάνω/κάτω σώμα: κάθε μυϊκή ομάδα 2 φορές την εβδομάδα.") };
  if (days === 5) {
    if (goal === "hyp" || goal === "str") return { keys: ["U1", "L1", "PUSH", "PULL", "LEGS"], why: m("5 ημέρες → πάνω/κάτω σώμα και ώθηση/έλξη/πόδια: περισσότερος όγκος ανά μυϊκή ομάδα.") };
    return { keys: ["U1", "L1", "FC", "U2", "L2"], why: m("5 ημέρες → πάνω/κάτω σώμα με μία ολόσωμη ημέρα στη μέση.") };
  }
  return { keys: ["PUSH", "PULL", "LEGS", "PUSH", "PULL", "LEGS"], why: m("6 ημέρες → ώθηση/έλξη/πόδια δύο φορές την εβδομάδα.") };
}

// ---------------------------------------------------------------- the engine
export type GenerateInput = {
  profile: Profile;
  /** Exercises that exist (name_en, any case). Leave out to allow every exercise. */
  catalog?: Iterable<string>;
  /** Exercises known NOT to exist (name_en, any case): left out even if the library lists them. */
  missing?: Iterable<string>;
  /** Tagged exercise library (src/lib/engine/library.json). Leave out to use only the hand-picked groups. */
  library?: readonly LibraryEntry[];
  /** 0 = the best match; 1, 2, … = "another suggestion". */
  variant?: number;
  /** Today's date (YYYY-MM-DD), for the target date. */
  today?: string;
};

export function generate({ profile: p, catalog, missing, library, variant = 0, today }: GenerateInput): Result {
  const reasons: Msg[] = [];
  const warnings: Msg[] = [];
  const seed = (hash(JSON.stringify(p)) + variant * 7919) >>> 0;

  // ---- 1. safety
  const age = p.age ?? null;
  const cond = new Set<Condition>(p.conditions ?? []);
  const senior = age !== null && age >= 60;
  const youth = age !== null && age < 18;
  const needsClearance = !p.cleared && (!!p.parq_yes || cond.has("heart") || cond.has("pregnancy"));
  const lowIntensity = needsClearance || cond.has("heart") || cond.has("pregnancy");
  if (needsClearance) warnings.push(m("Μόνο με ιατρική έγκριση: ξεκινήστε όταν ο γιατρός δώσει το «εντάξει». Μέχρι τότε η ένταση μένει χαμηλή (RPE 5-6)."));
  if (cond.has("heart")) reasons.push(m("Καρδιοπάθεια: χαμηλή-μέτρια ένταση, χωρίς διαλείμματα υψηλής έντασης και χωρίς άλματα."));
  if (cond.has("hypertension")) reasons.push(m("Υπέρταση: τουλάχιστον 8 επαναλήψεις, ένταση έως RPE 7, συνεχής αναπνοή χωρίς κράτημα (Valsalva)."));
  if (cond.has("diabetes")) warnings.push(m("Διαβήτης: μέτρηση γλυκόζης πριν και μετά την προπόνηση, και γρήγοροι υδατάνθρακες διαθέσιμοι."));
  if (cond.has("asthma")) warnings.push(m("Άσθμα: μεγαλύτερο ζέσταμα και το βρογχοδιασταλτικό (εισπνεόμενο ανακουφιστικό) κοντά."));
  if (cond.has("osteoporosis")) reasons.push(m("Οστεοπόρωση: χωρίς κάμψη της σπονδυλικής στήλης υπό φορτίο, με ασκήσεις ισορροπίας και προοδευτική επιβάρυνση για την οστική πυκνότητα."));
  if (cond.has("pregnancy")) reasons.push(m("Εγκυμοσύνη: χωρίς ασκήσεις σε ύπτια θέση, άλματα και μεγάλα φορτία, ένταση έως RPE 6."));
  if (cond.has("postpartum")) reasons.push(m("Μετά τον τοκετό: χωρίς άλματα και ασκήσεις που αυξάνουν την ενδοκοιλιακή πίεση, με σταδιακή επιστροφή."));
  if (senior) reasons.push(m("Ηλικία {age}: περισσότερη προπόνηση ισορροπίας, ισχύς με ελαφρύ φορτίο και μέγιστη ταχύτητα, και ασκήσεις χαμηλής κρούσης.", { age: age! }));
  if (youth) warnings.push(m("Για ανηλίκους: πάντα με επίβλεψη προπονητή, έμφαση στην τεχνική και όχι στο μέγιστο βάρος."));

  // ---- 2. level
  let level: Level = p.level ?? "b";
  if (!p.level && p.years_training != null) {
    level = p.years_training < 0.5 ? "b" : p.years_training < 2 ? "i" : "a";
    reasons.push(m("Επίπεδο από την προπονητική ηλικία ({y} χρόνια): {level}.", { y: p.years_training }, { tv: { level: LEVEL_LABEL[level] } }));
  }
  if (lowIntensity && LV.indexOf(level) > 1) level = "i";
  const li = LV.indexOf(level);
  const exLvl = Math.min(li, 2); // exercises go up to "advanced"

  // ---- 3. what is allowed
  const tokens = new Set<string>(p.place === "gym" ? ALL_TOKENS : ["BW", ...p.equipment.flatMap((e) => [...(EQUIPMENT[e] ?? [])])]);
  const fits = (req: string[]) => req.every((t) => t.split("|").some((x) => tokens.has(x)));
  const known = catalog ? new Set([...catalog].map((n) => n.toLowerCase())) : null;
  const absent = new Set([...(missing ?? [])].map((n) => n.toLowerCase()));
  const exists = (n: string) => !absent.has(n.toLowerCase()) && (!known || known.has(n.toLowerCase()));

  // Library variants, per group, after the hand-picked exercises (fewer modifiers first).
  const curated = new Set(Object.values(POOLS).flatMap((l) => (l as PoolItem[]).map((x) => x.name.toLowerCase())));
  const lib = new Map<string, LibraryEntry>();
  const extras = new Map<Pool, LibItem[]>();
  // Beginners learn the plain movement first: no intensity techniques (slow eccentrics, pauses, 1½ reps, partials).
  const TECHNIQUE = /\((?:[^)]*, )?(?:3-Second Eccentric|Paused|1½ Reps|Partial Range|Isometric Hold)\)\s*$/;
  for (const e of library ?? []) {
    if (curated.has(e.n.toLowerCase()) || lib.has(e.n)) continue;
    if (li === 0 && TECHNIQUE.test(e.n)) continue;
    lib.set(e.n, e);
    for (const pool of e.p) {
      if (!(pool in POOLS)) continue;
      const list = extras.get(pool as Pool) ?? [];
      list.push({ name: e.n, lvl: e.l, req: e.r.split(" "), w: e.w });
      extras.set(pool as Pool, list);
    }
  }
  for (const list of extras.values()) list.sort((a, b) => a.w - b.w || a.name.localeCompare(b.name));
  const groupsOf = GROUPS_OF;
  const stressOf = (name: string, r: Region) => jointLoad(name, r, library);
  const ruleName = (name: string) => lib.get(name)?.m ?? name;
  const never = new Set((p.never ?? []).map((n) => n.toLowerCase()));
  const favorites = new Set((p.favorites ?? []).map((n) => n.toLowerCase()));
  const prefs = new Map(Object.entries(p.prefs ?? {}).map(([k, v]) => [k.toLowerCase(), Math.max(-3, Math.min(3, v))]));

  // Movements of an exercise (for "only these movements hurt"): from its groups, the flags of its name and its equipment.
  const OTHER_MOVES: Record<string, Move[]> = {
    "Rowing Machine": ["pull", "grip"], "Air Bike": ["press", "pull", "grip"], Plank: ["press"], "Side Plank": ["press"], "Knee Plank": ["press"], "Bear Crawl": ["press"],
    "Mountain Climber": ["press"], Burpee: ["press", "impact"], Inchworm: ["press"], "Arm Circles": ["overhead"], "Scapular Wall Slide": ["overhead"], "Battle Rope Waves": ["grip"],
    "Jump Rope": ["impact"], "Treadmill Run": ["impact"], "High Knees": ["impact"], "Jumping Jacks": ["impact"], "Copenhagen Plank": ["press"], "Ab Wheel Rollout": ["press", "flexion"],
    "Farmer's Walk": ["grip"], "Suitcase Carry": ["grip"],
  };
  const movesOf = (name: string): Set<Move> => {
    const e = lib.get(name);
    const g = e ? { pools: e.p, req: e.r } : groupsOf.get(name);
    const out = new Set<Move>(OTHER_MOVES[e?.m ?? name] ?? []);
    for (const [mv, pools] of Object.entries(MOVE_POOLS)) if (g?.pools.some((x) => pools.includes(x))) out.add(mv as Move);
    const f = e?.f ?? "";
    if (f.includes("J")) out.add("impact");
    if (f.includes("O")) out.add("overhead");
    if (f.includes("F")) out.add("flexion");
    if (g && /\b(DB|KB|MB)\b/.test(g.req)) out.add("grip");
    return out;
  };

  const avoid = new Map<string, Msg>();
  // Which injured areas leave out each name: a rehab / prehab exercise for that same area may still use it (gently).
  const injRegions = new Map<string, Set<Region>>();
  for (const inj of p.injuries ?? []) {
    if (inj.status === "healed" && !inj.surgery) continue;
    const pain = inj.pain ?? null;
    const moves = new Set(inj.moves ?? []);
    const active = inj.status === "active";
    // Limit = the joint stress from which an exercise is left out; painful movements are left out from a lower stress.
    // A chronic problem counts its pain too: 7+/10 is handled like an active injury, 4-6/10 favours gentler exercises (score below).
    const limit = injuryLimit(inj);
    const moveLimit = active || (pain ?? 0) >= 7 ? 1 : 2;
    const label = REGION_LABEL[inj.region];
    reasons.push(m(
      moves.size
        ? active ? "{region} (ενεργός τραυματισμός): εξαιρούνται οι κινήσεις που πονάνε και ό,τι καταπονεί πολύ την περιοχή· οι υπόλοιπες ασκήσεις μένουν. {hint}" : "{region} (χρόνιο ή παλιό πρόβλημα): εξαιρούνται οι κινήσεις που πονάνε με μέτριο φορτίο και ό,τι καταπονεί πολύ την περιοχή. {hint}"
        : active ? "{region} (ενεργός τραυματισμός): εξαιρούνται οι ασκήσεις που την καταπονούν μέτρια ή πολύ. {hint}" : "{region} (χρόνιο ή παλιό πρόβλημα): εξαιρούνται οι ασκήσεις που την καταπονούν πολύ. {hint}",
      undefined, { tv: { region: label, hint: REGION_HINT[inj.region] }, src: active ? ["silbernagel2007", "clinical"] : ["clinical"] },
    ));
    if (!active && (pain ?? 0) >= 4) reasons.push(m("{region}: πόνος {pain}/10, οπότε προτιμώνται ασκήσεις που την καταπονούν λιγότερο.", { pain: pain! }, { tv: { region: label }, src: ["clinical"] }));
    if ((pain ?? 0) >= 7) warnings.push(m("Πόνος {pain}/10 ({region}): πρώτα αξιολόγηση από φυσικοθεραπευτή ή γιατρό.", { pain: pain! }, { tv: { region: label }, src: ["clinical"] }));
    if (active && (inj.weeks ?? 0) > 12) warnings.push(m("{region}: πόνος για περισσότερο από 3 μήνες. Χρειάζεται αξιολόγηση από φυσικοθεραπευτή· η φόρτιση αυξάνεται σταδιακά, με πόνο έως 3/10 που υποχωρεί μέχρι την επόμενη μέρα.", undefined, { tv: { region: label }, src: ["silbernagel2007"] }));
    const names = [...[...Object.values(POOLS), ...extras.values()].flatMap((l) => (l as PoolItem[]).map((x) => x.name)), ...STRESS_NAMES()];
    for (const n of names) {
      const st = stressOf(n, inj.region);
      const hurts = moves.size > 0 && [...movesOf(n)].some((x) => moves.has(x));
      if (st >= limit || (hurts && st >= moveLimit)) {
        (injRegions.get(n) ?? injRegions.set(n, new Set()).get(n)!).add(inj.region);
        if (!avoid.has(n)) avoid.set(n, m("{region}", undefined, { tv: { region: label } }));
      }
    }
  }
  // Rehab / prehab every training day for each region that is not healed, by phase:
  // 1 protection (surgery, 7+/10, or an active injury from 4/10): gentle isometrics and pain-free mobility;
  // 2 strengthening (chronic 4-6/10, or an active injury up to 3/10): strengthening that spares the area, 2 a day;
  // 3 return (chronic up to 3/10): 1 strengthening / prevention exercise a day, more volume.
  const rehabFor = (p.injuries ?? []).filter((i) => i.status !== "healed" || i.surgery).map((i) => {
    const pain = i.pain ?? null, active = i.status === "active";
    const phase: 1 | 2 | 3 = i.surgery || (pain ?? 0) >= 7 || (active && (pain === null || pain >= 4)) ? 1 : active || (pain ?? 0) >= 4 ? 2 : 3;
    return { region: i.region, pain, status: i.status, active, phase, gentle: phase === 1, n: phase === 3 ? 1 : 2 };
  });
  const acute = rehabFor.filter((x) => x.gentle).map((x) => x.region);
  if (acute.length) reasons.push(m("Ενεργός τραυματισμός: στη θέση των ασκήσεων που εξαιρούνται μπαίνουν ήπιες ασκήσεις για την περιοχή (ισομετρικές, κινητικότητα χωρίς πόνο). Για πλήρη αποκατάσταση, δείτε το πρωτόκολλο αποκατάστασης."));
  if (rehabFor.some((x) => !x.gentle)) reasons.push(m("Χρόνιο ή ήπιο πρόβλημα: κάθε μέρα, μετά την προθέρμανση, ασκήσεις ενδυνάμωσης και πρόληψης για την περιοχή, με πόνο έως 3/10.", undefined, { src: ["silbernagel2007", "clinical"] }));
  const rehab = (p.injuries ?? []).filter((i) => (i.surgery && i.status !== "healed") || i.status === "active").map((i) => i.region);
  for (const r of (p.injuries ?? []).filter((i) => i.surgery && i.status !== "healed").map((i) => i.region)) warnings.push(m("Χειρουργείο ({region}): ξεκινήστε από τη σωστή φάση του πρωτοκόλλου αποκατάστασης και περάστε σε αυτό το πρόγραμμα με έγκριση του θεράποντα.", undefined, { tv: { region: REGION_LABEL[r] } }));
  const byInjury = new Set(avoid.keys());
  for (const c of cond) for (const n of CONDITION_AVOID[c] ?? []) if (!avoid.has(n)) avoid.set(n, m("{condition}", undefined, { tv: { condition: CONDITION_LABEL[c] } }));
  if (youth && (age ?? 99) < 16) for (const n of ["Hang Snatch", "Power Snatch", "Depth Jump"]) avoid.set(n, m("ηλικία"));
  if (senior) for (const n of ["Depth Jump", "Hurdle Hops", "Tuck Jump", "Hang Snatch", "Power Snatch", "Single-Leg Lateral Hop"]) if (!avoid.has(n)) avoid.set(n, m("ηλικία"));
  // Library variants: the model exercise's exclusions apply, and the name adds its own (impact, lying on the back, spinal flexion).
  for (const e of lib.values()) {
    if (avoid.has(e.n)) continue;
    if (e.m && avoid.has(e.m)) { avoid.set(e.n, avoid.get(e.m)!); continue; }
    for (const c of cond) if ([...(FLAG_AVOID[c] ?? "")].some((f) => e.f?.includes(f))) { avoid.set(e.n, m("{condition}", undefined, { tv: { condition: CONDITION_LABEL[c] } })); break; }
    if (!avoid.has(e.n) && (senior || (youth && (age ?? 99) < 16)) && e.f?.includes("J") && e.l >= 2) avoid.set(e.n, m("ηλικία"));
  }

  const condHit = (n: string) => { const e = lib.get(n); return [...cond].some((c) => (CONDITION_AVOID[c] ?? []).includes(n) || (!!e?.m && (CONDITION_AVOID[c] ?? []).includes(e.m)) || [...(FLAG_AVOID[c] ?? "")].some((f) => e?.f?.includes(f))); };
  const onlyFor = (n: string, r: Region) => { const s = injRegions.get(n) ?? injRegions.get(lib.get(n)?.m ?? ""); return !!s && s.size === 1 && s.has(r); };
  const rehabOk = (n: string, r: Region) => !never.has(n.toLowerCase()) && (!avoid.has(n) || ((byInjury.has(n) || byInjury.has(lib.get(n)?.m ?? "")) && onlyFor(n, r) && !condHit(n)));

  // ---- 4. choose an exercise for a slot
  const used = new Set<string>();
  let variety = seed;
  // Muscles the person chose to leave out: no direct exercise for them, except in the optional list (step 9c).
  const skip = (p.avoid_muscles ?? []).filter((x) => x in FOCUS_POOLS);
  let optionalFor: string | null = null;
  const allowed = (x: PoolItem) => x.lvl <= exLvl && fits(x.req) && exists(x.name) && !never.has(x.name.toLowerCase()) && (!!optionalFor || !skip.length || !skipsMuscle(x.name, skip, library));
  const candidates = (pool: Pool) => [...(POOLS[pool] as PoolItem[]).filter(allowed), ...(extras.get(pool) ?? []).filter(allowed)];
  // Score of each allowed exercise for this person: the hand-picked order, then goal, level, joint load and what is known
  // about the person (favourites, exercises the coach or client changed, stalled or painful ones: Profile.prefs).
  const sore = (p.injuries ?? []).filter((i) => i.status !== "healed" || i.surgery);
  const sportPrefer = new Set<string>(sportOf(p.sport) === "football" ? ["Nordic Hamstring Curl", "Copenhagen Plank"] : sportOf(p.sport) === "swimming" || sportOf(p.sport) === "racket" || sportOf(p.sport) === "volleyball" ? ["Face Pull", "Band Pull-apart"] : []);
  function score(x: PoolItem, idx: number, role: Role): number {
    let s = -idx * 0.5;
    const e = lib.get(x.name);
    if (e) s -= 3 + e.w;
    const req = x.req.join(" ");
    const machine = /\b(MC|CB)\b/.test(req), barbell = /\bBB\b/.test(req);
    if (role === "main" && barbell && (p.goal === "str" || p.goal === "pow" || p.goal === "ath") && li >= 1) s += 2;
    if (p.goal === "hyp" && (role === "iso" || role === "acc") && machine) s += 1.5;
    if ((li === 0 || senior || lowIntensity) && machine) s += 1.5;
    if ((li === 0 || senior) && x.lvl > 0) s -= 2;
    for (const inj of sore) s -= stressOf(x.name, inj.region) * ((inj.pain ?? 0) >= 4 ? 3 : 1.5);
    s += (prefs.get(x.name.toLowerCase()) ?? 0) * 2;
    if (sportPrefer.has(x.name)) s += 4;
    return s;
  }
  const rank = (list: PoolItem[], all: PoolItem[], role: Role) => {
    const pos = new Map(all.map((x, i) => [x.name, i]));
    return list.map((x) => ({ x, s: score(x, pos.get(x.name) ?? 99, role) })).sort((a, b) => b.s - a.s).map((y) => y.x);
  };
  function choose(pool: Pool, today: Set<string>, depth = 0, role: Role = "acc"): { name: string; pool: Pool; why: Msg | null; alt: string[] } | null {
    const all = candidates(pool);
    const ok = all.filter((x) => !avoid.has(x.name) && !today.has(x.name));
    if (!ok.length) {
      for (const f of depth < 2 ? FALLBACK[pool] ?? [] : []) {
        const r = choose(f, today, depth + 1, role);
        if (r) return { ...r, why: r.why ?? (all[0] && avoid.has(all[0].name) ? m("{new} αντί για {old} ({reason})", undefined, { ex: { new: r.name, old: all[0].name }, ...flat(avoid.get(all[0].name)!) }) : null) };
      }
      return null;
    }
    const fav = ok.find((x) => favorites.has(x.name.toLowerCase()) && !used.has(x.name));
    const fresh = ok.filter((x) => !used.has(x.name));
    const ranked = rank(fresh.length ? fresh : ok, all, role);
    let pickIt: PoolItem;
    if (fav) pickIt = fav;
    else {
      // "Another suggestion": one of the best 4.
      variety = (Math.imul(variety, 1103515245) + 12345) >>> 0;
      pickIt = ranked[variant > 0 ? variety % Math.min(ranked.length, 4) : 0];
    }
    const alt = ranked.filter((x) => x.name !== pickIt.name && !today.has(x.name)).slice(0, 2).map((x) => x.name);
    // Why: the usual first choice was left out for a health reason.
    const usual = all.find((x) => !used.has(x.name));
    used.add(pickIt.name);
    let why: Msg | null = fav ? m("αγαπημένη άσκηση") : null;
    if (!why && usual && usual.name !== pickIt.name && avoid.has(usual.name)) {
      why = m("{new} αντί για {old} ({reason})", undefined, { ex: { new: pickIt.name, old: usual.name }, ...flat(avoid.get(usual.name)!) });
    }
    return { name: pickIt.name, pool, why, alt };
  }

  // ---- 5. split and time
  const gentle = lowIntensity || (senior && level === "b") || cond.has("postpartum");
  const days = Math.min(Math.max(Math.round(p.days || 3), 1), 6);
  // Second goal: the first one sets the days, the main lifts and the length; the second gets about a third of the work.
  const g2 = p.goal2 && p.goal2 !== p.goal ? p.goal2 : null;
  const isPower = (g: Goal | null) => g === "pow" || g === "ath";
  // Explosive work and endurance in the same session get in each other's way (Schumann 2022), so they get their own days.
  const clash = !!g2 && ((isPower(p.goal) && g2 === "end") || (p.goal === "end" && isPower(g2)));
  const apart = clash && days >= 3 && !gentle;
  const nApart = apart ? Math.max(1, Math.round(days / 3)) : 0;
  const apartDays = new Set(Array.from({ length: nApart }, (_, i) => Math.round(((i + 1) * days) / (nApart + 1))));
  const base = split(isPower(p.goal) ? days - nApart : days, p.goal, gentle);
  // Every leg muscle left out: no leg day either.
  if (LEG_MUSCLES.every((x) => skip.includes(x))) base.keys = base.keys.map((k, i) => (T[k].focus === "lower" ? (["U2", "U1"][i % 2]) : k));
  const keys = apart && isPower(p.goal) ? base.keys.slice() : base.keys;
  if (apart && isPower(p.goal)) for (const i of apartDays) keys.splice(i, 0, "END");
  const dayGoal = (di: number): Goal => (apart && p.goal === "end" && apartDays.has(di) ? g2! : p.goal);
  reasons.unshift(base.why);
  if (skip.length) reasons.push(...skip.map((f) => m("Χωρίς απευθείας ασκήσεις για: {group}, όπως ζήτησες. Θα τις βρεις στις προαιρετικές της ημέρας. Οι μύες αυτοί δουλεύουν λίγο και σε άλλες ασκήσεις.", undefined, { tv: { group: f }, src: ["clinical"] })));
  if (level === "b" && days >= 5) warnings.push(m("Για αρχάριους προτείνονται 2-4 ημέρες την εβδομάδα, ώστε να προλαβαίνει η ανάκαμψη."));

  const minutes = Math.min(Math.max(p.minutes || 60, 20), 120);
  const cardio1 = { fat: 15, fit: 10, end: 20, health: 10 }[p.goal as "fat"] ?? 0;
  const cardio2 = apart ? 0 : { fat: 10, fit: 10, end: 15, health: 10 }[g2 as "fat"] ?? 0;
  const cardioMin = cardio1 && cardio2 ? cardio1 + 5 : cardio1 || cardio2;
  const cardioUse = minutes <= 30 ? Math.min(cardioMin, cardio1 && cardio2 ? 10 : 8) : cardioMin;
  const perEx = { str: 11, pow: 10, ath: 9, hyp: 8 }[p.goal as "str"] ?? 7;
  const warm = minutes <= 30 ? 5 : 8;
  const nEx = Math.min(Math.max(Math.floor((minutes - warm - cardioUse) / perEx), 3), 9);
  reasons.push(cardioUse
    ? m("{min}′ ανά προπόνηση: ζέσταμα {w}′, {n} ασκήσεις (περίπου {per}′ η καθεμία) και {c}′ καρδιο.", { min: minutes, w: warm, n: nEx, per: perEx, c: cardioUse })
    : m("{min}′ ανά προπόνηση: ζέσταμα {w}′ και {n} ασκήσεις (περίπου {per}′ η καθεμία).", { min: minutes, w: warm, n: nEx, per: perEx }));

  if (!lowIntensity) reasons.push(m(
    p.goal === "hyp" ? "Ένταση με RIR (επαναλήψεις σε απόθεμα): τα σετ τελειώνουν 0-3 επαναλήψεις πριν από την αποτυχία· τόσο κοντά δίνει την ίδια υπερτροφία με λιγότερη κούραση."
      : "Ένταση με RIR/RPE: κάθε σετ έχει στόχο πόσες επαναλήψεις μένουν ακόμα, ώστε το βάρος να προσαρμόζεται στη μέρα."));
  if (p.goal === "str" || p.goal === "pow") reasons.push(m("Διάλειμμα 2-4′ στις βασικές ασκήσεις: μεγαλύτερο διάλειμμα δίνει περισσότερη δύναμη."));

  if (g2) {
    const gv = { tv: { goal: GOAL_LABEL[p.goal], goal2: GOAL_LABEL[g2] } }, pair = (a: Goal, b: Goal) => (p.goal === a && g2 === b) || (p.goal === b && g2 === a);
    reasons.push(m("Δύο στόχοι: {goal} (κύριος) και {goal2}. Ο κύριος ορίζει τις βασικές ασκήσεις και τη διάρκεια· ο δεύτερος παίρνει περίπου το ένα τρίτο της προπόνησης.", undefined, { ...gv, src: ["clinical"] }));
    if (apart) warnings.push(m("Εκρηκτικότητα και αντοχή μπαίνουν σε χωριστές ημέρες: όταν γίνονται στην ίδια προπόνηση, η εκρηκτική δύναμη ανεβαίνει λιγότερο.", undefined, { src: ["schumann2022"] }));
    else if (gentle && (g2 === "str" || isPower(g2))) reasons.push(m("{goal2}: για λόγους ασφάλειας η ένταση μένει χαμηλή, οπότε προς το παρόν το πρόγραμμα ακολουθεί τον κύριο στόχο.", undefined, { ...gv, src: ["clinical"] }));
    else {
      if (g2 === "str" && !isPower(p.goal)) reasons.push(m("Δεύτερος στόχος η δύναμη: η πρώτη άσκηση κάθε ημέρας γίνεται βαριά, με λίγες επαναλήψεις και μεγάλο διάλειμμα.", undefined, { src: ["acsm2009", "grgic2018"] }));
      if (g2 === "str" && isPower(p.goal)) reasons.push(m("Δεύτερος στόχος η δύναμη: ένα σετ παραπάνω στις βασικές ασκήσεις.", undefined, { src: ["acsm2009"] }));
      if (g2 === "hyp" && (p.goal === "mob" || p.goal === "end")) reasons.push(m("Δεύτερος στόχος η μυϊκή μάζα: οι ασκήσεις με βάρη γίνονται πιο κοντά στην αποτυχία.", undefined, { src: ["schoenfeld2017", "refalo2023"] }));
      else if (g2 === "hyp") reasons.push(m("Δεύτερος στόχος η μυϊκή μάζα: οι βοηθητικές ασκήσεις γίνονται με 10-15 επαναλήψεις, πιο κοντά στην αποτυχία.", undefined, { src: ["schoenfeld2017", "refalo2023"] }));
      if (isPower(g2)) reasons.push(m("Δεύτερος στόχος {goal2}: εκρηκτικές ασκήσεις στην αρχή κάθε προπόνησης, όσο είσαι ξεκούραστος.", undefined, { ...gv, src: ["nsca2016"] }));
      if (g2 === "mob") reasons.push(m("Δεύτερος στόχος η κινητικότητα: δύο ασκήσεις κινητικότητας σε κάθε προπόνηση και διατάσεις στο τέλος.", undefined, { src: ["garber2011"] }));
      if (cardio2) reasons.push(m("Δεύτερος στόχος {goal2}: {min}′ αερόβιας σε κάθε προπόνηση, μετά τα βάρη.", { min: cardioUse }, { ...gv, src: ["garber2011"] }));
      if (clash) warnings.push(m("Εκρηκτικότητα και αντοχή στην ίδια προπόνηση δυσκολεύουν η μία την άλλη. Αν μπορείς, άφησε 3 ώρες ανάμεσα ή προπονήσου 3 ημέρες ή περισσότερες, ώστε να χωριστούν.", undefined, { src: ["schumann2022"] }));
    }
    if (pair("hyp", "fat")) reasons.push(m("Μυϊκή μάζα και απώλεια βάρους μαζί γίνονται, αλλά πιο αργά. Κράτησε μικρό έλλειμμα: περίπου 500 θερμίδες την ημέρα αρκούν για να σταματήσει η αύξηση των μυών, όχι όμως της δύναμης.", undefined, { src: ["murphy2022"] }));
    if (pair("str", "fat")) reasons.push(m("Δύναμη και απώλεια βάρους ταιριάζουν: η δύναμη ανεβαίνει και με έλλειμμα θερμίδων.", undefined, { src: ["murphy2022"] }));
    if (pair("str", "end") || pair("hyp", "end")) reasons.push(m("Η αντοχή δεν εμποδίζει τη δύναμη ή τη μυϊκή μάζα. Η αερόβια μπαίνει μετά τα βάρη, ώστε να τα κάνεις ξεκούραστος.", undefined, { src: ["schumann2022"] }));
  }

  // ---- 6. recovery
  const poorSleep = p.sleep_hours != null && p.sleep_hours < 6;
  const highStress = p.stress != null && p.stress >= 4;
  const inSeason = p.season === "in" && (!!p.sport || p.goal === "ath");
  const blockN = Math.max(1, p.block ?? 1);
  const pct = p.progress_pct ?? 0;
  const harder = blockN > 1 && pct > 0 ? (1 + pct / 100) ** (blockN - 1) : 1;
  const volume = (poorSleep || highStress ? 0.8 : 1) * (inSeason ? 0.7 : 1) * Math.min(harder, 1.5);
  if (harder > 1) reasons.push(m("Μπλοκ {n}: περίπου +{pct}% δυσκολία σε σχέση με το προηγούμενο (περισσότερα σετ και βάρος), με τα ίδια όρια ασφαλείας.", { n: blockN, pct: Math.round((harder - 1) * 100) }, { src: ["acsm2009"] }));
  if (inSeason) reasons.push(m("Αγωνιστική περίοδος: περίπου 30% λιγότερα σετ με την ίδια ένταση, για να διατηρηθεί η δύναμη χωρίς κούραση πριν από τους αγώνες.", undefined, { src: ["nsca2016"] }));
  if (p.season === "pre" && (!!p.sport || p.goal === "ath")) reasons.push(m("Προαγωνιστική περίοδος: έμφαση σε ισχύ και ταχύτητα, με τη δύναμη να διατηρείται.", undefined, { src: ["nsca2016"] }));
  if (volume < 1) reasons.push(m(poorSleep && highStress ? "Λίγος ύπνος και πολύ στρες: 20% λιγότερα σετ μέχρι να βελτιωθεί η ανάκαμψη." : poorSleep ? "Λιγότερες από 6 ώρες ύπνου: 20% λιγότερα σετ μέχρι να βελτιωθεί η ανάκαμψη." : "Πολύ στρες: 20% λιγότερα σετ μέχρι να βελτιωθεί η ανάκαμψη."));
  if (p.job === "sedentary") reasons.push(m("Καθιστική εργασία: ασκήσεις στάσης σώματος (οπίσθιοι δελτοειδείς, γλουτοί, κινητικότητα θωρακικής μοίρας)."));

  // ---- 7. dose for one exercise
  /** The goal that sets the dose of an exercise: the day's, or the second goal's for its share of the work. */
  function doseGoal(role: Role, goal: Goal, first: boolean): Goal {
    if (!g2 || apart || gentle) return goal;
    if (g2 === "str" && role === "main" && first && !isPower(goal)) return "str";
    // Mobility and endurance programs have few accessory lifts, so there the second goal also sets the heavier ones.
    if (g2 === "hyp" && (role === "acc" || role === "iso" || (role === "sec" && (goal === "mob" || goal === "end")) || (role === "main" && goal === "mob"))) return "hyp";
    return goal;
  }
  function dose(ex: string, role: Role, goal: Goal = p.goal, first = false): Omit<Item, "ex" | "role" | "superset" | "why"> {
    const dg = doseGoal(role, goal, first);
    const r = adapt(ex, baseRx(dg, role, li), li, ruleName(ex));
    let sets = r.sets + (g2 === "str" && isPower(goal) && role === "main" && !gentle ? 1 : 0);
    if (volume < 1 && sets > 1) sets = Math.max(role === "main" ? 2 : 1, Math.round(sets * volume));
    else if (volume > 1 && ["main", "sec", "acc", "iso"].includes(role)) sets = Math.min(sets + 2, Math.max(sets + (harder >= 1.1 && (role === "main" || role === "sec") ? 1 : 0), Math.round(sets * volume + 0.25)));
    let reps = r.reps ?? null;
    let load = r.load ?? null;
    if (role !== "mob" && role !== "bal" && role !== "power" && role !== "plyo") {
      if (lowIntensity) load = "RPE 5-6";
      else if (cond.has("hypertension") || youth) {
        if (reps && /^(\d)-(\d)\b/.test(reps) && +reps.split("-")[0] < 8) reps = reps.replace(/^\d+-\d+/, "8-12");
        if (load && /RIR [0-2]/.test(load)) load = "RIR 2-3";
        if (cond.has("hypertension") && load?.startsWith("RPE")) load = "RPE 6-7";
      }
      if (senior && role === "main" && dg !== "str") load = load ?? "RPE 6-7";
    }
    if (role === "power" && (senior || youth)) load = "ελαφρύ φορτίο, μέγιστη ταχύτητα";
    const note = harder > 1 && ["main", "sec", "acc", "iso"].includes(role) && !lowIntensity ? "λίγο περισσότερο βάρος από το προηγούμενο μπλοκ, αν η τεχνική μένει καλή" : null;
    return { sets, reps, rest: r.rest, load, tempo: null, duration: r.duration ?? null, distance: r.distance ?? null, note };
  }

  // ---- 8. warm-up, cardio, cool-down
  const PULSE = ["Rowing Machine", "Stationary Bike", "Jump Rope", "Marching in Place"];
  function warmup(focus: "lower" | "upper" | "full" | "cardio"): Item[] {
    const out: Item[] = [];
    const pulse = gentle || senior ? (tokens.has("CARDIO") ? "Stationary Bike" : "Marching in Place")
      : PULSE.find((n) => (n === "Jump Rope" ? tokens.has("ROPE") : n === "Marching in Place" || tokens.has("CARDIO")) && !avoid.has(n) && exists(n)) ?? "Marching in Place";
    const w = minutes <= 30 ? "3′" : cond.has("asthma") ? "8′" : "5′";
    out.push(item(pulse, "warm", { sets: 1, reps: null, rest: 0, load: null, tempo: null, duration: w, distance: null, note: "ζέσταμα, χαλαρός ρυθμός" }));
    const drills = focus === "lower" || focus === "cardio" ? ["Leg Swings", "World's Greatest Stretch"] : focus === "upper" ? [tokens.has("BD") ? "Band Pull-apart" : "Arm Circles", "Scapular Wall Slide"] : ["World's Greatest Stretch", "Inchworm"];
    for (const d of drills) {
      const n = [d, "Arm Circles", "Cat-Cow", "Leg Swings"].find((x) => !avoid.has(x) && exists(x));
      if (!n || out.some((x) => x.ex === n)) continue;
      out.push(item(n, "warm", { sets: 1, reps: n === "World's Greatest Stretch" ? "3 ανά πλευρά" : n === "Leg Swings" ? "10 ανά πόδι" : "10", rest: 0, load: null, tempo: null, duration: null, distance: null, note: "ζέσταμα" }));
    }
    return out;
  }
  function cardio(k: number, today: Set<string>, min = cardioUse): Item | null {
    if (!min) return null;
    const machines = ["Incline Treadmill Walk", "Stationary Bike", "Elliptical", "Rowing Machine", "Air Bike"];
    const bw = p.place === "outdoor" ? ["Brisk Walking"] : ["Brisk Walking", "Marching in Place"];
    const all = (tokens.has("CARDIO") ? machines : bw).filter((n) => exists(n) && !avoid.has(n));
    const steadyList = all.filter((n) => !today.has(n)).length ? all.filter((n) => !today.has(n)) : all;
    const hiit = p.goal === "fat" && !lowIntensity && !cond.has("hypertension") && li >= 1 && k % 2 === 0;
    if (hiit) {
      const list = (tokens.has("CARDIO") ? ["Air Bike", "Rowing Machine", "Stationary Bike"] : ["Burpee", "Mountain Climber", "Jumping Jacks"]).filter((n) => exists(n) && !avoid.has(n));
      if (list.length) {
        const [w, e] = li >= 2 ? ["40″", "20″"] : ["30″", "30″"];
        return item(list[k % list.length], "cond", { sets: by(li, [6, 8, 10, 12]), reps: null, rest: 0, load: "RPE 8-9", tempo: null, duration: w, distance: null, note: `${w} δυνατά / ${e} χαλαρά` });
      }
    }
    const ex = steadyList[k % Math.max(steadyList.length, 1)] ?? "Brisk Walking";
    return item(ex, "cond", { sets: 1, reps: null, rest: 0, load: "ζώνη 2 (μπορείς να μιλάς)", tempo: null, duration: `${min}′`, distance: null, note: null });
  }
  function item(ex: string, role: Role, d: Omit<Item, "ex" | "role" | "superset" | "why">, why: Msg | null = null): Item {
    // Warm-up, single cardio blocks and cool-down: no "1 ×" and no rest to show.
    const light = role === "warm" || role === "cool" || (role === "cond" && d.sets === 1);
    return { ex, role, ...d, ...(light ? { sets: d.reps ? d.sets : null, rest: null } : {}), superset: null, why };
  }

  // ---- 9. build the days
  const out: Day[] = [];
  const poolOf = new Map<Item, Pool>();
  const sport = sportOf(p.sport);
  if (sport) reasons.push(m(SPORTS[sport].why, undefined, { src: SPORTS[sport].src }));
  const focus = (p.focus ?? []).filter((f) => f in FOCUS_POOLS && !skip.includes(f));
  for (const f of focus) reasons.push(m("Έμφαση ({group}): μία επιπλέον άσκηση σε κάθε ημέρα που δουλεύει την περιοχή (περισσότερος εβδομαδιαίος όγκος).", undefined, { tv: { group: f }, src: ["schoenfeld2017"] }));
  const weeklySets: Record<string, number> = {};
  const counted = new Map<string, number>();
  keys.forEach((key, di) => {
    const tpl = T[key], goal = dayGoal(di), power = isPower(goal), endDay = tpl.focus === "cardio", powerDay = goal !== p.goal;
    let slots: Slot[] = tpl.slots.slice();
    // Goal-specific slots go first so they survive when time is short.
    const extra: Slot[] = [];
    if (power && tpl.focus !== "upper") extra.push([di % 2 ? "jumpH" : "jumpV", "plyo"], [tpl.focus === "lower" ? "olympic" : "mbThrow", "power"]);
    if (power && tpl.focus === "upper") extra.push(["mbThrow", "power"]);
    if (p.season === "pre" && sport && !power && tpl.focus !== "upper") extra.push([di % 2 ? "jumpH" : "jumpV", "plyo"]);
    if (goal === "ath" || (g2 === "ath" && !apart && !gentle)) extra.push([di % 2 ? "rotation" : "carry", "core"]);
    if (g2 && isPower(g2) && !apart && !gentle) extra.push(power || tpl.focus === "upper" ? ["mbThrow", "power"] : [di % 2 ? "jumpH" : "jumpV", "plyo"]);
    if (power && g2 === "pow" && tpl.focus !== "upper") extra.push(["olympic", "power"]);
    if (g2 === "mob") extra.push(["mobility", "mob"], ["mobility", "mob"]);
    if (senior || cond.has("osteoporosis") || p.goal === "health" || g2 === "health") extra.push(["balance", "bal"]);
    if (p.goal === "mob") extra.push(["mobility", "mob"], ["mobility", "mob"], ["mobility", "mob"]);
    if (p.job === "sedentary" && tpl.focus !== "lower") extra.push(["rear", "iso"]);
    // Sport: its injury-prevention and performance groups, spread over the week.
    if (sport) for (const [k, sl] of SPORTS[sport].slots.entries()) if (k % Math.min(days, 3) === di % Math.min(days, 3) || days === 1) {
      const zone = ["jumpV", "jumpH", "calf", "lunge", "hamCurl", "hinge", "glute", "abd"].includes(sl[0]) ? "lower" : ["rotation", "coreAntiRot", "coreAntiExt", "carry"].includes(sl[0]) ? "core" : "upper";
      if (zone === "core" || tpl.focus === "full" || tpl.focus === zone) extra.push(sl);
    }
    // Weak points / body goals: one more exercise for up to 2 of them on each day that trains that area.
    for (const f of focus.filter((f) => FOCUS_POOLS[f].zone === "core" || tpl.focus === "full" || tpl.focus === FOCUS_POOLS[f].zone).slice(0, 2)) {
      const fp = FOCUS_POOLS[f].pools;
      extra.push([fp[di % fp.length], "acc"]);
    }
    if (endDay) extra.length = 0;
    slots = [...slots.slice(0, 2), ...extra, ...slots.slice(2)];
    if (level === "b" || gentle) slots = slots.map(([pool, role]) => [({ squat: "squatB", squat2: "squatB", hinge: "hingeB", hpush: "hpushB" } as Partial<Record<Pool, Pool>>)[pool] ?? pool, role]);
    const n = endDay ? 4 : p.goal === "mob" ? Math.max(nEx, 5) : nEx + (extra.length ? 1 : 0);
    const chosen: Item[] = [];
    const muscles = new Set<string>();
    const warmItems = warmup(tpl.focus);
    const today = new Set(warmItems.map((x) => x.ex));
    // Too little equipment for this day's plan: fill up with basic full-body movements.
    // A filler group whose movement the day already has is skipped, so an injury does not leave two squats in one day.
    const filler: Slot[] = endDay ? [["mobility", "mob"], ["mobility", "mob"], ["mobility", "mob"], ["balance", "bal"]] : [["squatB", "main"], ["hpushB", "main"], ["hingeB", "sec"], ["hpull", "sec"], ["glute", "acc"], ["hamCurl", "iso"], ["quadIso", "iso"],
      ["abd", "acc"], ["calf", "iso"], ["coreAntiExt", "core"], ["coreAntiRot", "core"],
      // Many muscles left out: whatever is still allowed, then mobility.
      ...(skip.length ? ([["rear", "iso"], ["biceps", "iso"], ["triceps", "iso"], ["lat", "iso"], ["mobility", "mob"], ["mobility", "mob"], ["mobility", "mob"]] as Slot[]) : [])];
    const family = (pool: string) => pool.replace(/(B|2)$/, "");
    const families = new Set<string>();
    for (const [pool, role, fill] of [...slots.map(([a, b]) => [a, b, false] as const), ...filler.map(([a, b]) => [a, b, true] as const)]) {
      if (chosen.length >= n) break;
      if (fill && !endDay && pool !== "mobility" && families.has(family(pool))) continue;
      const c = choose(pool, today, 0, role);
      if (!c) continue;
      families.add(family(c.pool));
      const it = item(c.name, role, dose(c.name, role, goal, role === "main" && !chosen.some((x) => x.role === "main")), c.why);
      if (c.alt.length && ["acc", "iso", "core"].includes(role)) it.alt = c.alt;
      poolOf.set(it, c.pool);
      today.add(c.name);
      chosen.push(it);
      const mus = POOL_MUSCLES[c.pool] ?? [];
      mus.forEach((mu) => muscles.add(mu));
      if (mus[0] && it.sets && role !== "mob" && role !== "bal") {
        weeklySets[mus[0]] = (weeklySets[mus[0]] ?? 0) + it.sets;
        if (mus[1]) counted.set(mus[1], (counted.get(mus[1]) ?? 0) + it.sets / 2);
      }
    }
    chosen.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
    // Supersets / circuit
    const style = p.style ?? (p.goal === "fat" ? "supersets" : "normal");
    const strength = chosen.filter((x) => ["main", "sec", "acc", "iso"].includes(x.role));
    if (style === "circuit") strength.forEach((x) => { x.superset = "A"; x.rest = 15; });
    else if (style === "supersets") {
      const pairable = strength.filter((x) => x.role !== "main" || p.goal === "fat");
      for (let i = 0; i + 1 < pairable.length; i += 2) {
        const letter = String.fromCharCode(65 + i / 2);
        pairable[i].superset = letter;
        pairable[i + 1].superset = letter;
        pairable[i].rest = 0;
      }
    }
    // The coach's rule: gentle rehab exercises for these regions in every warm-up (2 per region, rotating by day).
    const rehabWarm: Item[] = [];
    for (const r of (p.rehab_warmup ?? []).slice(0, 3)) {
      const list = REHAB_SAFE[r].filter((x) => exists(x) && !avoid.has(x) && !today.has(x) && !rehabWarm.some((y) => y.ex === x));
      for (let k = 0; k < Math.min(2, list.length); k++) {
        const x = list[(di + k) % list.length];
        if (rehabWarm.some((y) => y.ex === x)) continue;
        const iso = /Isometrics|Quad Set/.test(x);
        rehabWarm.push(item(x, "warm", { sets: iso ? 3 : 2, reps: iso ? null : "10-15", rest: 20, load: null, tempo: null, duration: iso ? "10″" : null, distance: null, note: "αποκατάσταση στην προθέρμανση, χωρίς πόνο (έως 3/10)" },
          m("αποκατάσταση στην προθέρμανση: {region}", undefined, { tv: { region: REGION_LABEL[r] } })));
        today.add(x);
      }
    }
    const items = [...warmItems, ...rehabWarm, ...chosen];
    // Rehab / prehab block right after the warm-up: gentle exercises for an acute or very painful area, strengthening ones
    // for a chronic or mild problem (3 areas at most), rotating by day. Each item says the area and the pain (rh).
    const rehabItems: Item[] = [];
    for (const x of rehabFor.slice(0, 3)) {
      const strong = PREHAB[x.region].filter((n) => !x.active || stressOf(n, x.region) < 2);
      const pool = (x.gentle ? REHAB_SAFE[x.region] : [...strong, ...REHAB_SAFE[x.region]]).filter((n) => exists(n) && rehabOk(n, x.region) && !items.some((y) => y.ex === n) && !rehabItems.some((y) => y.ex === n));
      for (let k = 0; k < Math.min(x.n, pool.length); k++) {
        const n = pool[(di * x.n + k) % pool.length];
        if (rehabItems.some((y) => y.ex === n)) continue;
        const iso = /Isometrics|Quad Set|Wall Sit|Plank/.test(n);
        // Dose by phase: 1 short pain-free holds, 2 longer holds / 12-15 reps, 3 more sets.
        const dose = x.phase === 1 ? { sets: iso ? 5 : 2, reps: iso ? null : "10-15", duration: iso ? "10″" : null }
          : x.phase === 2 ? { sets: iso ? 4 : 3, reps: iso ? null : "12-15", duration: iso ? "30-45″" : null } : { sets: iso ? 4 : 3, reps: iso ? null : "15", duration: iso ? "45″" : null };
        const it = item(n, "mob", { ...dose, rest: 30, load: null, tempo: null, distance: null,
          note: x.gentle ? "χωρίς πόνο (έως 3/10), με την έγκριση του φυσικοθεραπευτή" : "πόνος έως 3/10, που υποχωρεί μέχρι την επόμενη μέρα" },
          m(x.gentle ? "ήπια άσκηση για: {region}" : "ενδυνάμωση και πρόληψη για: {region}", undefined, { tv: { region: REGION_LABEL[x.region] } }));
        it.rh = { region: x.region, pain: x.pain, kind: x.gentle ? "rehab" : "prehab", phase: x.phase };
        rehabItems.push(it);
      }
    }
    items.splice(warmItems.length + rehabWarm.length, 0, ...rehabItems);
    // An endurance day starts with the aerobic part; a power day in an endurance program has none.
    const c = powerDay ? null : cardio(di, today, endDay ? Math.max(10, Math.round((minutes - warm - 14) / 5) * 5) : cardioUse);
    if (c && endDay) items.splice(warmItems.length + rehabWarm.length + rehabItems.length, 0, c);
    else if (c) items.push(c);
    if (gentle || p.goal === "mob" || p.goal === "health" || g2 === "mob") {
      for (const s of ["Hip Flexor Stretch", "Child's Pose"]) if (exists(s) && !avoid.has(s) && !items.some((x) => x.ex === s)) {
        const r = adapt(s, { sets: 1, rest: 0 }, li);
        items.push(item(s, "cool", { sets: 1, reps: null, rest: 0, load: null, tempo: null, duration: r.duration ?? "30″", distance: null, note: "αποθεραπεία" }));
      }
    }
    const letter = ["Α", "Β", "Γ", "Δ", "Ε", "ΣΤ"]; // i18n-ignore (part of a day title)
    const title = keys.filter((k) => k === key).length > 1 && !/[ΑΒΓ]$/.test(tpl.title) ? `${tpl.title} ${letter[keys.slice(0, di).filter((k) => k === key).length]}` : tpl.title;
    out.push({ title, items, muscles: [...muscles] });
  });
  void counted;

  // A day whose exercises were mostly replaced (injury, muscles left out) should not keep the name "upper" or "lower body".
  {
    const lower = new Set(LEG_MUSCLES), letters = ["Α", "Β", "Γ", "Δ", "Ε", "ΣΤ"]; // i18n-ignore (part of a day title)
    const off = out.filter((d, di) => {
      const f = T[keys[di]].focus;
      if (f !== "upper" && f !== "lower") return false;
      const main = d.items.map((x) => (POOL_MUSCLES[poolOf.get(x)!] ?? [])[0]).filter((x) => x && FOCUS_POOLS[x] && FOCUS_POOLS[x].zone !== "core");
      return main.filter((x) => lower.has(x) === (f === "lower")).length < main.length / 2;
    });
    for (const d of off) {
      const free = letters.find((l) => !out.some((x) => x.title === `Ολόσωμη ${l}`)); // i18n-ignore
      d.title = `Ολόσωμη ${free}`; // i18n-ignore
    }
    // Upper-body days only (every leg muscle left out): one letter each.
    const up = out.filter((d) => /^Πάνω σώμα [Α-Ω]+$/.test(d.title)); // i18n-ignore
    if (new Set(up.map((d) => d.title)).size < up.length) up.forEach((d, i) => { d.title = `Πάνω σώμα ${letters[i]}`; }); // i18n-ignore
  }

  // ---- 9b. checks of the whole week (and fixes where the engine can make them)
  const checks: Check[] = [];
  const strengthRoles: Role[] = ["main", "sec", "acc", "iso", "core", "power"];
  const tally = () => {
    const sets: Record<string, number> = {};
    const freq: Record<string, Set<number>> = {};
    out.forEach((d, di) => d.items.forEach((x) => {
      const pool = poolOf.get(x);
      if (!pool || !x.sets || !strengthRoles.includes(x.role)) return;
      const [a, b] = POOL_MUSCLES[pool] ?? [];
      if (a) { sets[a] = (sets[a] ?? 0) + x.sets; (freq[a] ??= new Set()).add(di); }
      if (b) { sets[b] = (sets[b] ?? 0) + x.sets / 2; (freq[b] ??= new Set()).add(di); }
    }));
    return { sets, freq };
  };
  const [lo0, hi] = gentle || p.goal === "mob" || p.goal === "health" ? [4, 10] : (by(li, [[6, 10], [10, 16], [12, 20], [14, 22]]) as number[]);
  // With 1-2 days a week the lower limit follows what fits (ACSM: 2-3 sets per group per session for beginners).
  const lo = Math.min(lo0, days * 4);
  const MAJOR = ["Στήθος", "Πλάτη", "Τετρακέφαλοι", "Οπίσθιοι μηριαίοι", "Γλουτοί", "Ώμοι"];
  // A group whose exercises are all left out for a health reason is not checked.
  const blocked = (g: string) => !out.some((d) => d.items.some((x) => (POOL_MUSCLES[poolOf.get(x)!] ?? [])[0] === g));
  const volumeGoal = !["mob", "end"].includes(p.goal);
  if (volumeGoal) {
    let fixedUp = 0, fixedDown = 0;
    for (let pass = 0; pass < 6; pass++) {
      const { sets } = tally();
      for (const g of MAJOR) {
        if (blocked(g)) continue;
        const v = sets[g] ?? 0;
        const own = out.flatMap((d) => d.items).filter((x) => (POOL_MUSCLES[poolOf.get(x)!] ?? [])[0] === g && x.sets);
        if (v < lo) {
          // Beginners: at most 4 sets of a main lift and 3 of the rest (gentle programs 3); then a second exercise spreads the volume.
          const cap = (y: Item) => (gentle ? 3 : (y.role === "main" ? 4 : 3) + (li > 0 ? 1 : 0));
          const x = own.filter((y) => y.sets! < cap(y)).sort((a, b) => a.sets! - b.sets!)[0];
          if (x) { x.sets! += 1; fixedUp++; continue; }
          // No room in its exercises: one more exercise for the group, on the day that trains it with the fewest exercises.
          const fp = FOCUS_POOLS[g]?.pools ?? [];
          const zone = FOCUS_POOLS[g]?.zone;
          const dayFor = out.map((d, i) => ({ d, i })).filter(({ i }) => zone === "core" || T[keys[i]].focus === "full" || T[keys[i]].focus === zone)
            .sort((a, b) => a.d.items.length - b.d.items.length)[0];
          if (!dayFor || dayFor.d.items.filter((y) => strengthRoles.includes(y.role)).length >= nEx + 3) continue;
          const today = new Set(dayFor.d.items.map((y) => y.ex));
          const c = fp.map((pool) => choose(pool, today, 2, "iso")).find(Boolean);
          if (!c || (POOL_MUSCLES[c.pool] ?? [])[0] !== g) continue;
          const it = item(c.name, "iso", dose(c.name, "iso"), m("περισσότερος εβδομαδιαίος όγκος για: {group}", undefined, { tv: { group: g } }));
          poolOf.set(it, c.pool);
          const at = dayFor.d.items.findIndex((y) => !y.rh && ROLE_ORDER[y.role] > ROLE_ORDER.iso);
          dayFor.d.items.splice(at < 0 ? dayFor.d.items.length : at, 0, it);
          fixedUp++;
        } else if (v > hi + 2) {
          const x = own.filter((y) => y.role !== "main" && y.sets! > 2).sort((a, b) => b.sets! - a.sets!)[0];
          if (x) { x.sets! -= 1; fixedDown++; }
        }
      }
    }
    const { sets } = tally();
    const outside = MAJOR.filter((g) => !blocked(g) && ((sets[g] ?? 0) < lo - 1 || (sets[g] ?? 0) > hi + 3));
    checks.push({
      status: outside.length ? "warn" : fixedUp + fixedDown ? "fixed" : "ok",
      msg: outside.length
        ? m("Εβδομαδιαία σετ: {n} μεγάλες μυϊκές ομάδες εκτός εύρους {lo}-{hi} (λίγες ημέρες ή λίγος χρόνος). Ο προπονητής μπορεί να προσθέσει χρόνο ή ημέρα.", { lo, hi, n: outside.length }, { src: ["schoenfeld2017", "acsm2009"] })
        : fixedUp + fixedDown
          ? m("Εβδομαδιαία σετ ανά μεγάλη μυϊκή ομάδα μέσα στο εύρος {lo}-{hi} για το επίπεδο ({n} διορθώσεις σετ).", { lo, hi, n: fixedUp + fixedDown }, { src: ["schoenfeld2017", "acsm2009"] })
          : m("Εβδομαδιαία σετ ανά μεγάλη μυϊκή ομάδα μέσα στο εύρος {lo}-{hi} για το επίπεδο.", { lo, hi }, { src: ["schoenfeld2017", "acsm2009"] }),
    });
  }
  // Frequency: each major group at least twice a week when there are 2+ days.
  if (days >= 2 && volumeGoal) {
    const { freq } = tally();
    const before = MAJOR.filter((g) => !blocked(g) && (freq[g]?.size ?? 0) < 2 && g !== "Ώμοι");
    // Fix: one exercise for the group on another day that trains its zone (the shortest such day),
    // with one set moved from its other exercise so the weekly volume stays the same.
    let moved = 0;
    for (const g of before) {
      const fp = FOCUS_POOLS[g]?.pools ?? [], zone = FOCUS_POOLS[g]?.zone;
      const has = freq[g] ?? new Set<number>();
      const dayFor = out.map((d, i) => ({ d, i })).filter(({ i }) => !has.has(i) && (zone === "core" || T[keys[i]].focus === "full" || T[keys[i]].focus === zone))
        .filter(({ d }) => d.items.filter((y) => strengthRoles.includes(y.role)).length < nEx + 2)
        .sort((a, b) => a.d.items.length - b.d.items.length)[0];
      if (!dayFor) continue;
      const today = new Set(dayFor.d.items.map((y) => y.ex));
      const c = fp.map((pool) => choose(pool, today, 2, "iso")).find((x) => x && (POOL_MUSCLES[x.pool] ?? [])[0] === g);
      if (!c) continue;
      const it = item(c.name, "iso", dose(c.name, "iso"), m("2 φορές την εβδομάδα για: {group}", undefined, { tv: { group: g } }));
      if (it.sets && it.sets > 2) it.sets = 2;
      poolOf.set(it, c.pool);
      const at = dayFor.d.items.findIndex((y) => !y.rh && ROLE_ORDER[y.role] > ROLE_ORDER.iso);
      dayFor.d.items.splice(at < 0 ? dayFor.d.items.length : at, 0, it);
      const donor = out.flatMap((d) => d.items).filter((y) => y !== it && (POOL_MUSCLES[poolOf.get(y)!] ?? [])[0] === g && y.role !== "main" && (y.sets ?? 0) > 2).sort((a, b) => b.sets! - a.sets!)[0];
      if (donor) donor.sets! -= 1;
      moved++;
    }
    const once = moved ? MAJOR.filter((g) => !blocked(g) && (tally().freq[g]?.size ?? 0) < 2 && g !== "Ώμοι") : before;
    if (moved && !once.length) checks.push({ status: "fixed", msg: m("Συχνότητα: κάθε μεγάλη μυϊκή ομάδα δουλεύει τουλάχιστον 2 φορές την εβδομάδα (διορθώθηκε).", undefined, { src: ["schoenfeld2016"] }) });
    else checks.push({
      status: once.length ? "warn" : "ok",
      msg: once.length
        ? m("Συχνότητα: {n} μεγάλες μυϊκές ομάδες δουλεύουν μόνο 1 φορά την εβδομάδα· 2 φορές δίνει περισσότερη υπερτροφία με τον ίδιο όγκο.", { n: once.length }, { src: ["schoenfeld2016"] })
        : m("Συχνότητα: κάθε μεγάλη μυϊκή ομάδα δουλεύει τουλάχιστον 2 φορές την εβδομάδα.", undefined, { src: ["schoenfeld2016"] }),
    });
  }
  // Push/pull balance: at least as many pulling as pushing sets (shoulder health).
  {
    const PUSH = new Set<string>(["hpush", "hpushB", "inclinePush", "vpush", "chestIso"]), PULL = new Set<string>(["hpull", "vpull", "latIso", "rear"]);
    const count = (set: Set<string>) => out.flatMap((d) => d.items).filter((x) => set.has(poolOf.get(x) ?? "") && x.sets).reduce((a, x) => a + x.sets!, 0);
    let push = count(PUSH), pull = count(PULL), added = 0;
    // The shortest days first, so the week stays even.
    for (const d of [...out].sort((a, b) => a.items.length - b.items.length)) {
      if (pull >= push || added >= 2) break;
      if (!d.items.some((x) => PUSH.has(poolOf.get(x) ?? ""))) continue;
      const today = new Set(d.items.map((x) => x.ex));
      const c = choose("rear", today, 0, "iso") ?? choose("hpull", today, 0, "iso");
      if (!c) break;
      const it = item(c.name, "iso", dose(c.name, "iso"), m("ισορροπία ώθησης/έλξης"));
      poolOf.set(it, c.pool);
      const at = d.items.findIndex((x) => !x.rh && ROLE_ORDER[x.role] > ROLE_ORDER.iso);
      d.items.splice(at < 0 ? d.items.length : at, 0, it);
      pull += it.sets ?? 0; added++;
    }
    // Still short: one more set on the pulling exercises (up to 4).
    for (const x of out.flatMap((d) => d.items)) {
      if (pull >= push * 0.9) break;
      if (PULL.has(poolOf.get(x) ?? "") && x.sets && x.sets < 4) { x.sets += 1; pull += 1; added++; }
    }
    push = count(PUSH); pull = count(PULL);
    if (push + pull > 0) checks.push({
      status: pull >= push * 0.9 ? (added ? "fixed" : "ok") : "warn",
      msg: m(added ? "Ισορροπία ώθησης/έλξης: {push} σετ ώθησης, {pull} σετ έλξης (διορθώθηκε)." : "Ισορροπία ώθησης/έλξης: {push} σετ ώθησης, {pull} σετ έλξης.", { push, pull }, { src: ["nsca2016"] }),
    });
  }
  // Unilateral leg work for hips and knees, and the safety re-check of every item.
  if (out.some((d) => d.items.some((x) => ["squat", "squat2", "squatB", "hinge", "hingeB", "glute"].includes(poolOf.get(x) ?? "")))) {
    const isUni = (x: Item) => UNI_LEG.has(ruleName(x.ex)) || /single-leg|one-leg|split|lunge|step-up/i.test(x.ex);
    let uni = out.some((d) => d.items.some(isUni)), added = false;
    if (!uni) for (const d of [...out].sort((a, b) => a.items.length - b.items.length)) {
      if (!d.items.some((x) => ["squat", "squat2", "squatB", "hinge", "hingeB", "glute"].includes(poolOf.get(x) ?? ""))) continue;
      const today = new Set(d.items.map((x) => x.ex));
      const c = choose("lunge", today, 2, "acc");
      if (!c || !isUni({ ex: c.name } as Item)) continue;
      const it = item(c.name, "acc", dose(c.name, "acc"), m("μονόπλευρη άσκηση για ισορροπία δεξιού/αριστερού"));
      poolOf.set(it, c.pool);
      const at = d.items.findIndex((x) => !x.rh && ROLE_ORDER[x.role] > ROLE_ORDER.acc);
      d.items.splice(at < 0 ? d.items.length : at, 0, it);
      uni = added = true;
      break;
    }
    checks.push({ status: uni ? (added ? "fixed" : "ok") : "warn", msg: uni ? m("Μονόπλευρη άσκηση ποδιών: ναι.", undefined, { src: ["nsca2016"] }) : m("Χωρίς μονόπλευρη άσκηση ποδιών αυτή την εβδομάδα (λόγω τραυματισμού ή εξοπλισμού).", undefined, { src: ["nsca2016"] }) });
  }
  const unsafe = out.flatMap((d) => d.items).filter((x) => avoid.has(x.ex) && !(x.rh && rehabOk(x.ex, x.rh.region)) && !["warm", "cool"].includes(x.role));
  checks.push({ status: unsafe.length ? "warn" : "ok", msg: unsafe.length ? m("Έλεγχος ασφάλειας: {n} ασκήσεις χρειάζονται έλεγχο.", { n: unsafe.length }) : m("Έλεγχος ασφάλειας: καμία άσκηση δεν αντενδείκνυται για τους τραυματισμούς και τις παθήσεις.", undefined, { src: ["parq2011"] }) });

  // ---- 9c. muscles left out by choice: up to 2 exercises each, on the days that would train them, to add with one tap
  if (skip.length) out.forEach((d, di) => {
    const today = new Set(d.items.map((x) => x.ex)), f0 = T[keys[di]].focus, list: Item[] = [];
    if (f0 === "cardio") return;
    for (const f of skip.filter((x) => FOCUS_POOLS[x].zone === "core" || f0 === "full" || f0 === FOCUS_POOLS[x].zone || LEG_MUSCLES.every((y) => skip.includes(y)))) {
      optionalFor = f;
      for (const pool of FOCUS_POOLS[f].pools.slice(0, 2)) {
        const c = choose(pool, today, 2, "acc");
        if (!c || !skipsMuscle(c.name, [f], library)) continue;
        today.add(c.name);
        list.push({ ...item(c.name, "acc", dose(c.name, "acc")), opt: f });
      }
      optionalFor = null;
    }
    if (list.length) d.optional = list.slice(0, 6);
  });

  // Alternatives for later blocks: none that the day already has, and no two items with the same one.
  for (const d of out) {
    const taken = new Set(d.items.map((x) => x.ex));
    for (const x of d.items) if (x.alt) {
      x.alt = x.alt.filter((a) => !taken.has(a));
      x.alt.forEach((a) => taken.add(a));
      if (!x.alt.length) delete x.alt;
    }
  }

  // Weekly sets as finally written.
  {
    const { sets } = tally();
    for (const [k, v] of Object.entries(sets)) weeklySets[k] = Math.round(v);
    for (const k of Object.keys(weeklySets)) if (!(k in sets)) delete weeklySets[k];
  }
  reasons.push(m("Στόχος εβδομαδιαίων σετ ανά μυϊκή ομάδα για το επίπεδο {level}: {range}.", { range: `${lo}-${hi}` }, { tv: { level: LEVEL_LABEL[level] }, src: ["schoenfeld2017", "acsm2009"] }));

  // Aerobic minutes: WHO 150-300′ a week of moderate activity; what the program does not cover is advised outside the gym.
  const parseMin = (d: string | null) => (d ? Number(d.match(/(\d+)′/)?.[1] ?? 0) : 0);
  const inProgram = out.reduce((a, d) => a + d.items.filter((x) => x.role === "cond").reduce((b, x) => b + parseMin(x.duration) * (x.sets && x.sets > 1 ? Math.max(1, Math.round(x.sets / 2)) : 1), 0), 0);
  const aerobicTarget = 150;
  const extra = Math.max(0, aerobicTarget - inProgram);
  const steps = senior ? 7000 : 8000;
  const aerobic = { inProgram, target: aerobicTarget, extra, steps };
  if (p.goal !== "pow" && p.goal !== "str" || extra > 0) {
    checks.push({
      status: "ok",
      msg: extra > 0
        ? m("Αερόβια: {a}′ την εβδομάδα στο πρόγραμμα· προτείνονται ακόμα {x}′ μέτριας έντασης εκτός (π.χ. γρήγορο περπάτημα {d}′ × {n} ημέρες) και περίπου {s} βήματα την ημέρα.", { a: inProgram, x: extra, d: Math.ceil(extra / 5 / 5) * 5, n: 5, s: steps }, { src: ["who2020", "paluch2022"] })
        : m("Αερόβια: {a}′ την εβδομάδα στο πρόγραμμα, μέσα στη σύσταση 150-300′ του ΠΟΥ.", { a: inProgram }, { src: ["who2020"] }),
    });
  }

  // ---- 10. weeks and progression
  let weeks = by(li, [8, 10, 12]);
  if (p.target_date && today) {
    const diff = Math.round((Date.parse(p.target_date) - Date.parse(today)) / (7 * 86400000));
    if (diff > 0) weeks = Math.min(Math.max(diff, 4), 16);
  }
  if (p.weeks) weeks = p.weeks;
  const progression: Msg[] = [];
  const block = li >= 2 || (!!p.target_date && weeks >= 6);
  const model: Model = lowIntensity || gentle ? "gentle" : block ? "block" : li === 1 ? "dup" : "linear";
  if (model === "gentle") {
    progression.push(m("Εβδ. 1-2: εκμάθηση τεχνικής με άνετο βάρος."), m("Κάθε εβδομάδα +1 επανάληψη· όταν βγαίνει το πάνω όριο άνετα, λίγο περισσότερο βάρος, χωρίς να ξεπερνιέται η ένταση στόχος."), m("Αποφόρτιση κάθε 4η εβδομάδα (1 σετ λιγότερο ανά άσκηση)."));
  } else if (block) {
    const a = Math.max(Math.round(weeks * 0.5), 2);
    const b2 = weeks - 1;
    progression.push(
      m("Εβδ. 1-{a}: μπλοκ συσσώρευσης (όγκου), περισσότερα σετ με RIR 2-3.", { a }),
      m("Εβδ. {from}-{to}: μπλοκ έντασης, λιγότερα σετ, βαρύτερα, RIR 1-2.", { from: a + 1, to: b2 }),
      m(p.target_date ? "Εβδ. {w}: αποφόρτιση πριν από την ημερομηνία-στόχο (−40% όγκος, ίδια ένταση)." : "Εβδ. {w}: αποφόρτιση (−40% όγκος) και επαναξιολόγηση.", { w: weeks }),
    );
  } else if (li === 1) {
    progression.push(m("Κυματοειδής περιοδισμός (DUP): η πρώτη φορά της εβδομάδας για κάθε κίνηση βαριά (κάτω όριο επαναλήψεων), η δεύτερη πιο ελαφριά (πάνω όριο)."), m("+2,5% βάρος όταν όλα τα σετ βγαίνουν με το RIR στόχο."), m("Αποφόρτιση κάθε 5η εβδομάδα (−40% όγκος)."));
  } else {
    progression.push(m("Γραμμική πρόοδος: κάθε εβδομάδα +1-2 επαναλήψεις· όταν φτάσεις το πάνω όριο σε όλα τα σετ, +2,5-5% βάρος."), m("Εβδ. 1-2: εκμάθηση τεχνικής με RIR 3-4."), m("Αποφόρτιση κάθε 6η εβδομάδα (1 σετ λιγότερο ανά άσκηση)."));
  }
  if (cardioUse) progression.push(m(p.goal === "end" ? "Καρδιο: +5′ κάθε 2 εβδομάδες, 80% χαμηλή και 20% υψηλή ένταση (πολωμένη προπόνηση)." : "Καρδιο: +2′ ή +1 γύρος διαλειμμάτων κάθε εβδομάδα."));
  if (p.progress_pct) progression.push(m("Στο τέλος των {w} εβδομάδων: επανεκτίμηση και νέο μπλοκ με +{pct}% δυσκολία.", { w: weeks, pct: p.progress_pct }, { src: ["acsm2009", "nsca2016"] }));
  if (p.goal === "fat" || g2 === "fat") progression.push(m("Διατροφή: μικρό έλλειμμα θερμίδων και πρωτεΐνη 1,6-2 g/kg. Στόχος −0,5 έως −1% σωματικού βάρους την εβδομάδα."));

  if (weeks >= 8 && out.some((d) => d.items.some((x) => x.alt?.length))) progression.push(m("Ποικιλία: οι βασικές ασκήσεις μένουν ίδιες όλο το πρόγραμμα για να φαίνεται η πρόοδος· οι βοηθητικές αλλάζουν κάθε 4 εβδομάδες.", undefined, { src: ["nsca2016"] }));
  // Sources of the general rules, by the start of their sentence (rules with their own sources keep them).
  for (const msg of [...reasons, ...progression, ...warnings]) {
    if (msg.src) continue;
    const hit = CITE.find(([re]) => re.test(msg.k));
    if (hit) msg.src = hit[1];
  }

  return {
    version: ENGINE_VERSION,
    seed,
    name: g2 ? m("{goal} + {goal2} · {level} · {days} ημέρες", { days }, { tv: { goal: GOAL_LABEL[p.goal], goal2: GOAL_LABEL[g2], level: LEVEL_LABEL[level] } })
      : m("{goal} · {level} · {days} ημέρες", { days }, { tv: { goal: GOAL_LABEL[p.goal], level: LEVEL_LABEL[level] } }),
    level,
    goal: p.goal,
    ...(g2 ? { goal2: g2 } : {}),
    days_per_week: days,
    weeks,
    model,
    days: out,
    reasons,
    progression,
    warnings,
    needsClearance,
    weeklySets,
    rehab,
    checks,
    aerobic,
  };
}

const CITE: [RegExp, string[]][] = [
  [/ημέρες →/, ["schoenfeld2016", "acsm2009"]],
  [/^Για αρχάριους προτείνονται/, ["acsm2009"]],
  [/^Μόνο με ιατρική έγκριση/, ["parq2011"]],
  [/^Καρδιοπάθεια/, ["parq2011", "garber2011"]],
  [/^Υπέρταση/, ["pescatello2019"]],
  [/^Διαβήτης/, ["kanaley2022"]],
  [/^Άσθμα/, ["garber2011"]],
  [/^Οστεοπόρωση/, ["beck2017"]],
  [/^Εγκυμοσύνη|^Μετά τον τοκετό/, ["acog2020"]],
  [/^Ηλικία \{age\}/, ["fragala2019"]],
  [/^Για ανηλίκους/, ["faigenbaum2009"]],
  [/^Επίπεδο από την προπονητική ηλικία/, ["acsm2009"]],
  [/ανά προπόνηση: ζέσταμα/, ["garber2011"]],
  [/λιγότερα σετ μέχρι να βελτιωθεί/, ["clinical"]],
  [/^Καθιστική εργασία/, ["clinical"]],
  [/^Ενεργός τραυματισμός/, ["silbernagel2007", "clinical"]],
  [/^Χειρουργείο/, ["clinical"]],
  [/^Πόνος \{pain\}/, ["clinical"]],
  [/^Γραμμική πρόοδος|^\+2,5% βάρος/, ["acsm2009"]],
  [/^Κυματοειδής περιοδισμός/, ["rhea2002"]],
  [/μπλοκ|^Αποφόρτιση|αποφόρτιση/, ["nsca2016"]],
  [/^Εβδ\. 1-2: εκμάθηση/, ["acsm2009"]],
  [/^Κάθε εβδομάδα \+1 επανάληψη/, ["acsm2009", "garber2011"]],
  [/^Καρδιο:/, ["garber2011"]],
  [/^Διατροφή/, ["jager2017"]],
  [/^Ένταση/, ["helms2016", "refalo2023"]],
  [/^Διάλειμμα/, ["grgic2018"]],
];

const REGION_HINT: Record<Region, string> = {
  knee: "Χωρίς άλματα και βαθιά κάμψη του γονάτου υπό φορτίο.",
  shoulder: "Χωρίς πιέσεις πάνω από το κεφάλι και βυθίσεις.",
  lowback: "Χωρίς αξονική φόρτιση της σπονδυλικής στήλης και κάμψη της οσφύος υπό φορτίο.",
  neck: "Χωρίς φόρτιση της αυχενικής μοίρας και κάμψη του αυχένα (τύπου κοιλιακών).",
  hip: "Χωρίς ακραίο εύρος κίνησης του ισχίου και άλματα.",
  ankle: "Χωρίς άλματα, τρέξιμο και μονοποδικές ασκήσεις με φορτίο.",
  elbow: "Χωρίς βαριά έκταση του αγκώνα και βυθίσεις.",
  wrist: "Χωρίς στήριξη βάρους σε ραχιαία κάμψη του καρπού και ολυμπιακές άρσεις.",
};

/** Merges the placeholders of a reason (e.g. the injured region) into the sentence that quotes it. */
function flat(r: Msg): Pick<Msg, "v" | "tv"> & { tv: Record<string, string> } {
  return { tv: { reason: r.k, ...(r.tv ?? {}) } };
}

/** Every exercise the engine can write (to look up their ids and names in the database). */
export const ENGINE_EXERCISES: string[] = [...new Set([
  ...Object.values(POOLS).flatMap((l) => (l as PoolItem[]).map((x) => x.name)),
  "Rowing Machine", "Stationary Bike", "Jump Rope", "Marching in Place", "Leg Swings", "World's Greatest Stretch", "Inchworm", "Band Pull-apart", "Arm Circles",
  "Scapular Wall Slide", "Incline Treadmill Walk", "Elliptical", "Air Bike", "Brisk Walking", "Burpee", "Mountain Climber", "Jumping Jacks", "Hip Flexor Stretch", "Child's Pose",
  ...Object.values(REHAB_SAFE).flat(), "Cat-Cow",
])];
