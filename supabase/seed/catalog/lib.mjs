// Κοινά εργαλεία της βιβλιοθήκης 1000+ προγραμμάτων.
// Κάθε κείμενο γράφεται δίγλωσσα με b("ελληνικά", "English"): στη βάση μπαίνουν τα ελληνικά,
// και το scripts/gen-catalog-sql.mjs γράφει τις αγγλικές μεταφράσεις στο src/lib/i18n/en-catalog.ts.

// ---------------------------------------------------------------- δίγλωσσα κείμενα
export const b = (el, en) => ({ el, en });
const GREEK = /[Ͱ-Ͽἀ-῿]/;
export const dict = new Map();

/** Κείμενο προς αποθήκευση: καταγράφει τη μετάφραση και επιστρέφει τα ελληνικά. */
export function reg(x) {
  if (x === null || x === undefined || x === "") return null;
  if (typeof x === "number") return String(x);
  if (typeof x === "string") {
    if (GREEK.test(x)) throw new Error(`Ελληνικό κείμενο χωρίς μετάφραση: «${x}»`);
    return x;
  }
  const prev = dict.get(x.el);
  if (prev !== undefined && prev !== x.en) throw new Error(`Διαφορετική μετάφραση για «${x.el}»: «${prev}» / «${x.en}»`);
  if (GREEK.test(x.el)) dict.set(x.el, x.en);
  return x.el;
}

const el = (x) => (typeof x === "string" || typeof x === "number" ? String(x) : x.el);
const en = (x) => (typeof x === "string" || typeof x === "number" ? String(x) : x.en);
/** Ενώνει κομμάτια (string ή b) με διαχωριστικό, παραλείποντας τα κενά. */
export function j(sep, ...parts) {
  const ps = parts.flat().filter((p) => p !== null && p !== undefined && p !== "" && p !== false);
  const s = typeof sep === "string" ? b(sep, sep) : sep;
  return b(ps.map(el).join(s.el), ps.map(en).join(s.en));
}
/** Πρότυπο με {0}, {1}: fmt(b("Ημέρα {0}", "Day {0}"), 2) */
export function fmt(tpl, ...vals) {
  const f = (s, g) => s.replace(/\{(\d)\}/g, (_, i) => g(vals[+i]));
  return b(f(tpl.el, el), f(tpl.en, en));
}

export const perLeg = (n) => b(`${n} ανά πόδι`, `${n} per leg`);
export const perSide = (n) => b(`${n} ανά πλευρά`, `${n} per side`);
export const perArm = (n) => b(`${n} ανά χέρι`, `${n} per arm`);
export const sec = (n) => `${n}″`;
export const min = (n) => `${n}′`;

// ---------------------------------------------------------------- επίπεδα
export const LV = ["b", "i", "a", "e"];
export const LEVEL_DB = { b: "beginner", i: "intermediate", a: "advanced", e: "elite" };
export const LEVEL_TXT = {
  b: b("Αρχάριος", "Beginner"),
  i: b("Μέσος", "Intermediate"),
  a: b("Προχωρημένος", "Advanced"),
  e: b("Ελίτ / επαγγελματίας", "Elite / professional"),
};
export const lvlIdx = (l) => LV.indexOf(l);
/** Επιλογή τιμής ανά επίπεδο: byL(l, [b, i, a, e]) */
export const byL = (l, arr) => arr[Math.min(lvlIdx(l), arr.length - 1)];

// ---------------------------------------------------------------- εξοπλισμός
// Κάθε άσκηση χρειάζεται κάποια «tokens». Ένα token με | σημαίνει «οποιοδήποτε από αυτά».
const ALL = "BB RACK DB BN MC CB KB BD PU DP BOX MB SL HX GHD CARDIO WHEEL BALL LM CONE LAD ROPE TRX BW YOKE".split(" ");
export const CTX = {
  gym: { label: b("Πλήρες γυμναστήριο", "Full gym"), tokens: ALL },
  free: { label: b("Ελεύθερα βάρη", "Free weights"), tokens: "BB RACK DB BN KB BD PU DP BOX MB LM CONE ROPE BALL BW".split(" ") },
  machines: { label: b("Μηχανήματα & τροχαλίες", "Machines & cables"), tokens: "MC CB DB BN CARDIO BALL BW".split(" ") },
  db: { label: b("Αλτήρες & πάγκος", "Dumbbells & bench"), tokens: "DB BN BW".split(" ") },
  kb: { label: b("Kettlebell", "Kettlebell"), tokens: "KB BW".split(" ") },
  bands: { label: b("Λάστιχα αντίστασης", "Resistance bands"), tokens: "BD BW".split(" ") },
  bw: { label: b("Χωρίς εξοπλισμό", "No equipment"), tokens: ["BW"] },
  bar: { label: b("Μονόζυγο & δίζυγο", "Pull-up & dip bars"), tokens: "PU DP BW".split(" ") },
  trx: { label: b("TRX (ιμάντες ανάρτησης)", "TRX (suspension trainer)"), tokens: "TRX BW".split(" ") },
};
const ok = (req, ctx) => req.every((t) => t.split("|").some((x) => CTX[ctx].tokens.includes(x)));

// ---------------------------------------------------------------- ομάδες ασκήσεων (σειρά = προτίμηση)
// [name_en, ελάχιστο επίπεδο 0-3, απαιτούμενος εξοπλισμός]
const X = (name, lvl, req = "BW") => ({ name, lvl, req: req.split(" ") });
export const POOLS = {
  squat: [X("Back Squat", 1, "BB RACK"), X("Front Squat", 1, "BB RACK"), X("Hack Squat", 0, "MC"), X("Leg Press", 0, "MC"),
    X("Goblet Squat", 0, "DB|KB"), X("Smith Machine Squat", 0, "MC"), X("Front Squats With Two Kettlebells", 1, "KB"), X("Box Squat", 1, "BB RACK BOX"),
    X("Zercher Squats", 2, "BB"), X("Bodyweight Squat", 0, "BW")],
  squat2: [X("Leg Press", 0, "MC"), X("Hack Squat", 0, "MC"), X("Front Squat", 1, "BB RACK"), X("Smith Machine Squat", 0, "MC"), X("Box Squat", 1, "BB RACK BOX"),
    X("Goblet Squat", 0, "DB|KB"), X("Front Squats With Two Kettlebells", 1, "KB"), X("Bodyweight Squat", 0, "BW")],
  squatB: [X("Goblet Squat", 0, "DB|KB"), X("Leg Press", 0, "MC"), X("Back Squat", 0, "BB RACK"), X("Smith Machine Squat", 0, "MC"), X("Bodyweight Squat", 0, "BW")],
  hinge: [X("Romanian Deadlift", 1, "BB"), X("Deadlift", 1, "BB"), X("Trap Bar Deadlift", 0, "HX"), X("Dumbbell Romanian Deadlift", 0, "DB"),
    X("Stiff-leg Deadlift", 1, "BB"), X("Good Morning", 2, "BB"), X("Kettlebell One-Legged Deadlift", 1, "KB"), X("Pull Through", 0, "CB"),
    X("Back Extension", 0, "MC|GHD"), X("Band Good Morning (Pull Through)", 0, "BD"), X("Glute Bridge", 0, "BW")],
  hingeB: [X("Dumbbell Romanian Deadlift", 0, "DB"), X("Trap Bar Deadlift", 0, "HX"), X("Deadlift", 0, "BB"), X("Back Extension", 0, "MC|GHD"), X("Pull Through", 0, "CB"), X("Kettlebell Swing", 0, "KB"), X("Glute Bridge", 0, "BW")],
  lunge: [X("Bulgarian Split Squat", 1, "BN"), X("Walking Lunge", 0, "DB|BW"), X("Reverse Lunge", 0, "BW"), X("Step-up", 0, "BOX|BN"),
    X("Split Squat", 0, "BW"), X("Barbell Lunge", 2, "BB RACK"), X("Lateral Lunge", 0, "BW"), X("Smith Single-Leg Split Squat", 1, "MC"), X("Forward Lunge", 0, "BW")],
  glute: [X("Hip Thrust", 0, "BB BN"), X("Smith Machine Hip Raise", 0, "MC"), X("Glute Bridge", 0, "BW"), X("Cable Kickback", 0, "CB"),
    X("Single-leg Glute Bridge", 0, "BW"), X("Frog Pump", 0, "BW")],
  abd: [X("Hip Abduction Machine", 0, "MC"), X("Banded Lateral Walk", 0, "BD"), X("Monster Walk", 0, "BD"), X("Side-lying Hip Abduction", 0, "BW"), X("Fire Hydrant", 0, "BW")],
  adductor: [X("Copenhagen Plank", 1, "BN"), X("Hip Adduction Machine", 0, "MC"), X("Lateral Lunge", 0, "BW"), X("Side-lying Adduction", 0, "BW")],
  hamCurl: [X("Lying Leg Curl", 0, "MC"), X("Seated Leg Curl", 0, "MC"), X("Nordic Hamstring Curl", 1, "BW"), X("Glute Ham Raise", 2, "GHD"), X("Swiss Ball Leg Curl", 0, "BALL")],
  quadIso: [X("Leg Extension", 0, "MC"), X("Sissy Squat", 2, "BW"), X("Wall Sit", 0, "BW")],
  calf: [X("Standing Calf Raise", 0, "MC"), X("Seated Calf Raise", 0, "MC"), X("Leg Press Calf Raise", 0, "MC"), X("Single-leg Calf Raise", 0, "BW")],
  hpush: [X("Barbell Bench Press", 0, "BB RACK BN"), X("Dumbbell Bench Press", 0, "DB BN"), X("Incline Dumbbell Press", 0, "DB BN"), X("Chest Press Machine", 0, "MC"),
    X("Incline Barbell Bench Press", 1, "BB RACK BN"), X("Smith Machine Bench Press", 0, "MC"), X("Chest Dip", 1, "DP"), X("Dumbbell Floor Press", 0, "DB"),
    X("Close-grip Bench Press", 1, "BB RACK BN"), X("Push-up", 0, "BW")],
  hpushB: [X("Dumbbell Bench Press", 0, "DB BN"), X("Chest Press Machine", 0, "MC"), X("Barbell Bench Press", 0, "BB RACK BN"), X("Smith Machine Bench Press", 0, "MC"), X("Push-up", 0, "BW"), X("Incline Push-up", 0, "BW")],
  inclinePush: [X("Incline Dumbbell Press", 0, "DB BN"), X("Incline Barbell Bench Press", 1, "BB RACK BN"), X("Smith Machine Incline Bench Press", 0, "MC"), X("Hammer Grip Incline DB Bench Press", 0, "DB BN"), X("Decline Push-up", 1, "BN"), X("Pike Push-up", 1, "BW")],
  vpush: [X("Overhead Press", 0, "BB RACK"), X("Seated Dumbbell Shoulder Press", 0, "DB BN"), X("Machine Shoulder Press", 0, "MC"), X("Arnold Press", 1, "DB"),
    X("Landmine Press", 0, "BB LM"), X("Push Press", 1, "BB RACK"), X("Two-Arm Kettlebell Military Press", 1, "KB"), X("Smith Machine Overhead Shoulder Press", 0, "MC"), X("Pike Push-up", 1, "BW")],
  hpull: [X("Barbell Row", 1, "BB"), X("Chest-supported Row", 0, "DB BN"), X("Seated Cable Row", 0, "CB"), X("One-arm Dumbbell Row", 0, "DB BN"),
    X("Machine Row", 0, "MC"), X("T-bar Row", 1, "BB LM"), X("Pendlay Row", 2, "BB"), X("Two-Arm Kettlebell Row", 0, "KB"), X("Inverted Row", 0, "PU|TRX"),
    X("TRX Row", 0, "TRX"), X("Low Row (band)", 0, "BD")],
  vpull: [X("Pull-up", 1, "PU"), X("Lat Pulldown", 0, "CB"), X("Chin-up", 1, "PU"), X("Close-grip Lat Pulldown", 0, "CB"), X("Assisted Pull-up", 0, "MC"),
    X("Band Assisted Pull-Up", 0, "PU BD"), X("Straight-arm Pulldown", 0, "CB")],
  latIso: [X("Straight-arm Pulldown", 0, "CB"), X("Dumbbell Pullover", 0, "DB BN")],
  chestIso: [X("Cable Crossover", 0, "CB"), X("Pec Deck", 0, "MC"), X("Dumbbell Fly", 0, "DB BN"), X("Low Cable Fly", 0, "CB"), X("Incline Dumbbell Fly", 0, "DB BN"), X("Svend Press", 0, "DB")],
  lat: [X("Lateral Raise", 0, "DB"), X("Cable Lateral Raise", 0, "CB"), X("Upright Row", 1, "BB")],
  rear: [X("Face Pull", 0, "CB"), X("Reverse Pec Deck", 0, "MC"), X("Rear Delt Fly", 0, "DB"), X("Band Pull-apart", 0, "BD"), X("Y-T-W Raise", 0, "DB")],
  biceps: [X("EZ-bar Curl", 0, "BB"), X("Dumbbell Curl", 0, "DB"), X("Incline Dumbbell Curl", 1, "DB BN"), X("Cable Curl", 0, "CB"), X("Hammer Curl", 0, "DB"),
    X("Preacher Curl", 1, "BB BN"), X("Barbell Curl", 0, "BB"), X("Machine Bicep Curl", 0, "MC"), X("Concentration Curl", 0, "DB"), X("Band Curl", 0, "BD"), X("Zottman Curl", 1, "DB")],
  triceps: [X("Triceps Pushdown", 0, "CB"), X("Overhead Triceps Extension", 0, "DB"), X("Skull Crusher", 1, "BB BN"), X("Rope Pushdown", 0, "CB"),
    X("Close-grip Bench Press", 1, "BB RACK BN"), X("Triceps Dip", 1, "DP"), X("Machine Triceps Extension", 0, "MC"), X("Dumbbell Kickback", 0, "DB"), X("Bench Dip", 0, "BN"), X("Diamond Push-up", 1, "BW")],
  traps: [X("Barbell Shrug", 0, "BB"), X("Dumbbell Shrug", 0, "DB")],
  forearm: [X("Farmer's Walk", 0, "DB|KB"), X("Wrist Curl", 0, "DB"), X("Reverse Wrist Curl", 0, "DB"), X("Plate Pinch", 0, "BB"), X("Dead Hang", 0, "PU")],
  coreAntiExt: [X("Plank", 0, "BW"), X("Dead Bug", 0, "BW"), X("Ab Wheel Rollout", 1, "WHEEL"), X("Hollow Hold", 1, "BW"), X("Stir the Pot", 2, "BALL"), X("Bear Crawl", 0, "BW")],
  coreAntiRot: [X("Pallof Press", 0, "CB|BD"), X("Side Plank", 0, "BW"), X("Suitcase Carry", 0, "DB|KB"), X("Bird Dog", 0, "BW"), X("Copenhagen Plank", 1, "BN")],
  coreFlex: [X("Hanging Knee Raise", 0, "PU"), X("Cable Crunch", 0, "CB"), X("Hanging Leg Raise", 2, "PU"), X("Reverse Crunch", 0, "BW"), X("V-up", 1, "BW"),
    X("Ab Crunch Machine", 0, "MC"), X("Lying Leg Raise", 0, "BW"), X("Crunch", 0, "BW"), X("Bicycle Crunch", 0, "BW")],
  rotation: [X("Medicine Ball Rotational Throw", 0, "MB"), X("Woodchopper", 0, "CB"), X("Landmine 180's", 1, "BB LM"), X("Russian Twist", 0, "BW")],
  carry: [X("Farmer's Walk", 0, "DB|KB"), X("Suitcase Carry", 0, "DB|KB"), X("Yoke Walk", 3, "YOKE")],
  jumpV: [X("Box Jump", 0, "BOX"), X("Jump Squat", 0, "BW"), X("Depth Jump", 2, "BOX"), X("Hurdle Hops", 2, "CONE"), X("Tuck Jump", 1, "BW"), X("Pogo Hops", 0, "BW")],
  jumpH: [X("Broad Jump", 0, "BW"), X("Lateral Bound", 1, "BW"), X("Skater Jump", 0, "BW"), X("Single-Leg Lateral Hop", 2, "BW"), X("Alternate Leg Diagonal Bound", 2, "BW"), X("Split Jump", 1, "BW")],
  mbThrow: [X("Medicine Ball Chest Pass", 0, "MB"), X("Medicine Ball Slam", 0, "MB"), X("Standing Two-Arm Overhead Throw", 1, "MB"), X("Backward Medicine Ball Throw", 1, "MB"), X("Medicine Ball Scoop Throw", 1, "MB"), X("Plyo Push-up", 2, "BW")],
  olympic: [X("Hang Clean", 1, "BB"), X("Power Clean", 1, "BB"), X("Push Press", 1, "BB RACK"), X("Hang Snatch", 2, "BB"), X("Power Snatch", 2, "BB"), X("Split Jerk", 2, "BB RACK"),
    X("Kettlebell Swing", 0, "KB"), X("Dumbbell Clean", 0, "DB"), X("Kettlebell Clean", 0, "KB")],
  cond: [X("Rowing Machine", 0, "CARDIO"), X("Air Bike", 0, "CARDIO"), X("Ski Erg", 0, "CARDIO"), X("Stationary Bike", 0, "CARDIO"), X("Treadmill Run", 0, "CARDIO"),
    X("Incline Treadmill Walk", 0, "CARDIO"), X("Elliptical", 0, "CARDIO"), X("Stair Climber", 0, "CARDIO"), X("Jump Rope", 0, "ROPE"), X("Battle Rope Waves", 0, "CARDIO"),
    X("Sled Push", 0, "SL"), X("Burpee", 0, "BW"), X("Mountain Climber", 0, "BW"), X("High Knees", 0, "BW"), X("Jumping Jacks", 0, "BW")],
};

/** k-οστή κατάλληλη άσκηση της ομάδας για εξοπλισμό ctx και επίπεδο l (με κυκλική εναλλαγή). */
export function pick(pool, ctx, l, k = 0, avoid = new Set()) {
  const list = POOLS[pool];
  if (!list) throw new Error(`Άγνωστη ομάδα ${pool}`);
  const li = lvlIdx(l);
  let c = list.filter((x) => x.lvl <= li && ok(x.req, ctx));
  // Στο «μηχανήματα» προτιμούνται πρώτα τα μηχανήματα/τροχαλίες.
  if (ctx === "machines") c = [...c.filter((x) => x.req.some((t) => /MC|CB/.test(t))), ...c.filter((x) => !x.req.some((t) => /MC|CB/.test(t)))];
  if (!c.length) throw new Error(`Καμία άσκηση ${pool} για ${ctx}/${l}`);
  const free = c.filter((x) => !avoid.has(x.name));
  const from = free.length ? free : c;
  return from[k % from.length].name;
}
export const can = (name, ctx) => {
  for (const list of Object.values(POOLS)) for (const x of list) if (x.name === name) return ok(x.req, ctx);
  return true;
};

// ---------------------------------------------------------------- γραμμή προγράμματος
// it(άσκηση, σετ, επαναλήψεις, διάλειμμα, { load, tempo, note, duration, distance, ss })
export function it(ex, sets, reps, rest, o = {}) {
  return { ex, sets: sets ?? null, reps: reps ?? null, rest: rest ?? null, ...o };
}
/** Χρονομετρημένη άσκηση (π.χ. καρδιο, plank): it με duration αντί για επαναλήψεις. */
export const timed = (ex, sets, duration, rest, o = {}) => it(ex, sets, null, rest, { duration, ...o });

// ---------------------------------------------------------------- ζέσταμα
const PULSE = { gym: "Rowing Machine", machines: "Stationary Bike", free: "Jump Rope", db: "Jumping Jacks", kb: "Jumping Jacks", bands: "Jumping Jacks", bw: "Jumping Jacks", bar: "Jumping Jacks", trx: "Jumping Jacks" };
const WU = {
  lower: [["Leg Swings", b("10 ανά πόδι, μπρος-πίσω και πλάγια", "10 per leg, front-back and sideways")], ["World's Greatest Stretch", perSide(4)]],
  upper: [["Band Pull-apart", "15"], ["Scapular Wall Slide", "10"]],
  full: [["World's Greatest Stretch", perSide(3)], ["Inchworm", "5"]],
  run: [["Leg Swings", perLeg(10)], ["A-skip", b("2 × 20 m", "2 × 20 m")]],
  athletic: [["World's Greatest Stretch", perSide(3)], ["A-skip", b("2 × 20 m", "2 × 20 m")]],
  senior: [["Marching in Place", "2′"], ["Arm Circles", "10+10"]],
};
/** Ζέσταμα: 1 άσκηση παλμών + 1-2 κινητικότητας. */
export function warmup(focus, ctx = "gym", minutes = 5) {
  let pulse = PULSE[ctx] ?? "Jumping Jacks";
  if (focus === "run") pulse = "Brisk Walking";
  if (focus === "senior") pulse = ctx === "machines" || ctx === "gym" ? "Stationary Bike" : "Marching in Place";
  const out = [];
  if (focus !== "senior") out.push(timed(pulse, 1, min(minutes), 0, { note: b("ζέσταμα, χαλαρός ρυθμός", "warm-up, easy pace") }));
  for (const [ex, reps] of WU[focus] ?? WU.full) {
    if (ex === "Band Pull-apart" && !CTX[ctx].tokens.includes("BD")) {
      out.push(it("Arm Circles", 1, "10+10", 0, { note: b("ζέσταμα", "warm-up") }));
      continue;
    }
    out.push(typeof reps === "string" && /′$/.test(reps) ? timed(ex, 1, reps, 0, { note: b("ζέσταμα", "warm-up") }) : it(ex, 1, reps, 0, { note: b("ζέσταμα", "warm-up") }));
  }
  return out;
}

// ---------------------------------------------------------------- σταθερές σημειώσεις
export const MEDICAL = b(
  "Γενική καθοδήγηση, όχι ιατρική συμβουλή. Ξεκινήστε μόνο με έγκριση γιατρού. Σταματήστε αν εμφανιστεί πόνος στο στήθος, ζάλη, έντονη δύσπνοια ή πόνος που επιμένει.",
  "General guidance, not medical advice. Start only with a doctor's approval. Stop if you get chest pain, dizziness, severe breathlessness or pain that persists.",
);
export const YOUTH = b(
  "Για ανηλίκους: πάντα με επίβλεψη προπονητή, έμφαση στην τεχνική και όχι στο μέγιστο βάρος.",
  "For minors: always supervised by a coach, with the focus on technique rather than maximal loads.",
);
export const RPE_NOTE = b(
  "RPE = πόσο δύσκολο ήταν το σετ (10 = μέγιστο). RIR = πόσες επαναλήψεις «έμειναν στο ντεπόζιτο». 1RM = μέγιστο βάρος για 1 επανάληψη. Tempo 3-1-1-0 = 3″ κατέβασμα, 1″ παύση, 1″ ανέβασμα, 0″ παύση πάνω (X = εκρηκτικά).",
  "RPE = how hard the set was (10 = maximal). RIR = reps left in the tank. 1RM = one-rep max. Tempo 3-1-1-0 = 3″ down, 1″ pause, 1″ up, 0″ at the top (X = explosive).",
);

/** Περιγραφή: εισαγωγή + κουκκίδες προόδου ανά εβδομάδα. */
export function describe(intro, weeks, extra = []) {
  const lines = [intro];
  if (weeks?.length) {
    lines.push(b("\nΠρόοδος ανά εβδομάδα:", "\nWeek-by-week progression:"));
    for (const w of weeks) lines.push(j("", "• ", w));
  }
  for (const e of extra) lines.push(e);
  return j("\n", lines);
}

// ---------------------------------------------------------------- προσαρμογή συνταγής στην άσκηση
// Ισομετρικές/χρονομετρημένες ασκήσεις παίρνουν χρόνο, οι μεταφορές απόσταση, οι μονόπλευρες «ανά πόδι/πλευρά».
const TIMED = {
  Plank: ["30″", "45″", "60″", "60″"], "Knee Plank": ["20″", "30″", "40″", "40″"], "Side Plank": ["20″", "30″", "40″", "45″"],
  "Hollow Hold": ["20″", "30″", "40″", "45″"], "Wall Sit": ["30″", "45″", "60″", "60″"], "Copenhagen Plank": ["15″", "20″", "30″", "40″"],
  "Dead Hang": ["20″", "30″", "45″", "60″"], "Bear Crawl": ["20″", "30″", "40″", "45″"], "L-sit": ["10″", "15″", "20″", "30″"],
  "Tuck Front Lever": ["8″", "10″", "15″", "20″"], "Wall Handstand Hold": ["20″", "30″", "45″", "60″"], "Single-leg Stand": ["20″", "30″", "30″", "30″"],
  "Hangboard Hang": ["7″", "7″", "10″", "10″"], "Battle Rope Waves": ["20″", "30″", "30″", "40″"], "Mountain Climber": ["20″", "30″", "40″", "40″"],
  "Jump Rope": ["60″", "90″", "2′", "2′"], "Deep Squat Hold": ["30″", "45″", "60″", "60″"],
};
const CARRY = { "Farmer's Walk": "30 m", "Suitcase Carry": b("20 m ανά χέρι", "20 m per arm"), "Yoke Walk": "20 m", "Rickshaw Carry": "20 m", "Sled Push": "20 m", "Sled Pull": "20 m" };
const UNI_LEG = new Set(["Bulgarian Split Squat", "Walking Lunge", "Reverse Lunge", "Step-up", "Split Squat", "Barbell Lunge", "Lateral Lunge", "Forward Lunge",
  "Smith Single-Leg Split Squat", "Single-leg Glute Bridge", "Kettlebell One-Legged Deadlift", "Single-leg Romanian Deadlift", "Pistol Squat", "Single-leg Calf Raise",
  "Cable Kickback", "Fire Hydrant", "Donkey Kick", "Lateral Step-up", "Step-down", "Single-Leg Lateral Hop", "Single-leg Box Jump", "Kettlebell Pistol Squat", "Single-Leg High Box Squat",
  "Barbell Walking Lunge", "Dumbbell Lunges", "Split Squat with Dumbbells", "Elevated Back Lunge", "Crossover Reverse Lunge", "Barbell Step Ups", "Step-up with Knee Raise", "Suspended Split Squat"]);
const UNI_SIDE = new Set(["Pallof Press", "Bird Dog", "Dead Bug", "Woodchopper", "Medicine Ball Rotational Throw", "Russian Twist", "Bicycle Crunch", "Landmine 180's", "Clamshell", "Side-lying Hip Abduction", "Side-lying Adduction", "Turkish Get-up", "Kettlebell Windmill", "Lateral Bound", "Skater Jump"]);
const UNI_ARM = new Set(["One-Arm Kettlebell Floor Press", "Extended Range One-Arm Kettlebell Floor Press", "Single-Arm Push-Up", "One-arm Dumbbell Row", "Concentration Curl", "Two-Arm Kettlebell Row", "One-Arm Kettlebell Row", "Kettlebell Snatch", "Kettlebell Clean", "One-Arm Kettlebell Swings", "Dumbbell Kickback"]);
// Βαλλιστικές/εκρηκτικές ασκήσεις: σταθερές επαναλήψεις, χωρίς tempo και RIR.
const BALLISTIC = {
  "Kettlebell Swing": "15", "One-Arm Kettlebell Swings": perArm(10), "Kettlebell Snatch": perArm(8), "Kettlebell Clean": perArm(8), "Turkish Get-up": perSide(3),
  "Kettlebell Windmill": perSide(5), Burpee: "10", "Plyo Kettlebell Pushups": "6", "Plyo Push-up": "6", "Box Jump": "5", "Jump Squat": "8", "Tuck Jump": "6",
  "Split Jump": perLeg(6), "Skater Jump": perSide(8), "Man Maker": "6", "Medicine Ball Slam": "10", "Pogo Hops": "20", "Muscle Up": "3-5", "Broad Jump": "5",
  "Depth Jump": "5", "Hurdle Hops": "5", "Lateral Bound": perSide(5), "Single-leg Box Jump": perLeg(4), "Medicine Ball Chest Pass": "8", "Medicine Ball Rotational Throw": perSide(6),
  "Thruster": "10", "Nordic Hamstring Curl": "4-6", "Glute Ham Raise": "6-8",
};
export function adapt(ex, r, l) {
  const li = lvlIdx(l);
  const out = { ...r };
  if (BALLISTIC[ex] && !r.duration && typeof r.reps === "string" && /^[\d-]+$/.test(r.reps)) {
    out.reps = BALLISTIC[ex];
    out.tempo = null;
    if (typeof out.load === "string" && out.load.startsWith("RIR")) out.load = null;
    return out;
  }
  if (TIMED[ex] && !r.duration) { out.duration = TIMED[ex][li]; out.reps = null; }
  else if (CARRY[ex] && !r.distance) { out.distance = CARRY[ex]; out.reps = null; }
  else if (typeof r.reps === "string" && /^[\d-]+$/.test(r.reps)) {
    if (UNI_LEG.has(ex)) out.reps = perLeg(r.reps);
    else if (UNI_SIDE.has(ex)) out.reps = perSide(r.reps);
    else if (UNI_ARM.has(ex)) out.reps = perArm(r.reps);
  }
  if ((out.duration || out.distance) && out.tempo) out.tempo = null;
  if ((out.duration || out.distance) && typeof out.load === "string" && out.load.startsWith("RIR")) out.load = null;
  return out;
}

// ---------------------------------------------------------------- κατασκευή προγράμματος
/** Ημέρα από «θέσεις» [ομάδα, ρόλος, k, επιλογές] ή έτοιμες γραμμές it(). rx(ρόλος) δίνει τη συνταγή. */
const ROLE_ORDER = { power: 0, plyo: 1, main: 2, sec: 3, acc: 4, iso: 5, calf: 6, core: 7, cond: 8 };
export function day(title, slots, { ctx, l, rx, warm, used = new Set(), shift = 0, sort = false }) {
  const items = warm ? [...warmup(warm, ctx)] : [];
  if (sort) slots = [...slots].filter(Boolean).sort((a, b) => (Array.isArray(a) ? ROLE_ORDER[a[1]] ?? 9 : 9) - (Array.isArray(b) ? ROLE_ORDER[b[1]] ?? 9 : 9));
  for (const s of slots) {
    if (!s) continue;
    if (!Array.isArray(s)) { items.push(s); continue; }
    const [pool, role, k = 0, o = {}] = s;
    const ex = o.ex ?? pick(pool, ctx, l, k + shift, used);
    used.add(ex);
    const r = adapt(ex, rx(role, ex), l);
    items.push(it(ex, r.sets, r.reps, r.rest, { load: r.load, tempo: r.tempo, note: o.note ?? r.note, duration: r.duration, distance: r.distance, ss: o.ss }));
  }
  return { title, items };
}

/** Τελικό αντικείμενο προγράμματος (καταγράφει και τις μεταφράσεις). */
export function program(p) {
  const out = {
    key: p.key,
    name: reg(p.name),
    description: reg(p.description),
    level: LEVEL_DB[p.level] ?? p.level ?? null,
    goal: reg(p.goal),
    sport: reg(p.sport ?? null),
    condition: reg(p.condition ?? null),
    days_per_week: p.days_per_week ?? null,
    duration_weeks: p.weeks ?? null,
    notes: reg(p.notes ?? null),
    days: p.days.map((d) => ({
      week: d.week ?? 1,
      title: reg(d.title),
      items: d.items.map((x) => ({
        ex: x.ex,
        sets: x.sets,
        reps: reg(x.reps),
        rest: x.rest,
        note: reg(x.note ?? null),
        duration: reg(x.duration ?? null),
        distance: reg(x.distance ?? null),
        load: reg(x.load ?? null),
        tempo: reg(x.tempo ?? null),
        ss: x.ss ?? null,
      })),
    })),
  };
  return out;
}

export const GOAL = {
  hyp: b("Μυϊκή μάζα", "Muscle mass"),
  str: b("Δύναμη", "Strength"),
  fat: b("Απώλεια βάρους", "Weight loss"),
  fit: b("Γενική φυσική κατάσταση", "General fitness"),
  end: b("Αντοχή", "Endurance"),
  pow: b("Ισχύς & ταχύτητα", "Power & speed"),
  ath: b("Αθλητική απόδοση", "Athletic performance"),
  mob: b("Κινητικότητα", "Mobility"),
  health: b("Υγεία & αποκατάσταση", "Health & rehab"),
};
export const perWeek = (n) => b(`${n}×/εβδ.`, `${n}×/wk`);
