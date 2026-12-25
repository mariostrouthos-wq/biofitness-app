// Data for the program engine: exercise groups by movement, equipment and joint stress.
// Exercise names are the stable English keys (exercises.name_en). The groups start from the
// catalog generator (supabase/seed/catalog/lib.mjs); order inside a group = preference.
// Every name here is checked against the seed files by scripts/check-engine.mjs.

/** Equipment tokens. A requirement with | means "any of these". BW (bodyweight) is always available. */
export const ALL_TOKENS = "BB RACK DB BN MC CB KB BD PU DP BOX MB SL HX GHD CARDIO WHEEL BALL LM CONE LAD ROPE TRX BW YOKE".split(" ");

/** Equipment the coach ticks in the profile form, and the tokens each one gives. */
export const EQUIPMENT = {
  barbell: ["BB", "RACK", "LM"],
  dumbbells: ["DB"],
  bench: ["BN"],
  kettlebell: ["KB"],
  bands: ["BD"],
  pullup: ["PU"],
  dip: ["DP"],
  machines: ["MC", "HX", "GHD"],
  cables: ["CB"],
  cardio: ["CARDIO", "SL"],
  box: ["BOX", "CONE"],
  medball: ["MB"],
  ball: ["BALL"],
  trx: ["TRX"],
  rope: ["ROPE"],
  wheel: ["WHEEL"],
} as const;
export type EquipmentKey = keyof typeof EQUIPMENT;

export type PoolItem = { name: string; lvl: number; req: string[] };
const X = (name: string, lvl: number, req = "BW"): PoolItem => ({ name, lvl, req: req.split(" ") });

export const POOLS = {
  squat: [X("Back Squat", 1, "BB RACK"), X("Front Squat", 1, "BB RACK"), X("Hack Squat", 0, "MC"), X("Leg Press", 0, "MC"),
    X("Goblet Squat", 0, "DB|KB"), X("Smith Machine Squat", 0, "MC"), X("Front Squats With Two Kettlebells", 1, "KB"), X("Box Squat", 1, "BB RACK BOX"),
    X("Zercher Squats", 2, "BB"), X("Bodyweight Squat", 0), X("Chair Squat", 0)],
  squat2: [X("Leg Press", 0, "MC"), X("Hack Squat", 0, "MC"), X("Front Squat", 1, "BB RACK"), X("Smith Machine Squat", 0, "MC"), X("Box Squat", 1, "BB RACK BOX"),
    X("Goblet Squat", 0, "DB|KB"), X("Front Squats With Two Kettlebells", 1, "KB"), X("Bodyweight Squat", 0), X("Chair Squat", 0)],
  squatB: [X("Goblet Squat", 0, "DB|KB"), X("Leg Press", 0, "MC"), X("Back Squat", 0, "BB RACK"), X("Smith Machine Squat", 0, "MC"), X("Box Squat", 0, "BB RACK BOX"),
    X("Bodyweight Squat", 0), X("Chair Squat", 0), X("Sit-to-Stand", 0)],
  hinge: [X("Romanian Deadlift", 1, "BB"), X("Deadlift", 1, "BB"), X("Trap Bar Deadlift", 0, "HX"), X("Dumbbell Romanian Deadlift", 0, "DB"),
    X("Stiff-leg Deadlift", 1, "BB"), X("Good Morning", 2, "BB"), X("Kettlebell One-Legged Deadlift", 1, "KB"), X("Pull Through", 0, "CB"),
    X("Back Extension", 0, "MC|GHD"), X("Band Good Morning (Pull Through)", 0, "BD"), X("Glute Bridge", 0)],
  hingeB: [X("Dumbbell Romanian Deadlift", 0, "DB"), X("Trap Bar Deadlift", 0, "HX"), X("Deadlift", 0, "BB"), X("Back Extension", 0, "MC|GHD"), X("Pull Through", 0, "CB"),
    X("Kettlebell Swing", 0, "KB"), X("Glute Bridge", 0)],
  lunge: [X("Bulgarian Split Squat", 1, "BN"), X("Walking Lunge", 0, "DB|BW"), X("Reverse Lunge", 0), X("Step-up", 0, "BOX|BN"),
    X("Split Squat", 0), X("Barbell Lunge", 2, "BB RACK"), X("Lateral Lunge", 0), X("Smith Single-Leg Split Squat", 1, "MC"), X("Forward Lunge", 0)],
  glute: [X("Hip Thrust", 0, "BB BN"), X("Smith Machine Hip Raise", 0, "MC"), X("Glute Bridge", 0), X("Cable Kickback", 0, "CB"),
    X("Single-leg Glute Bridge", 0), X("Frog Pump", 0), X("Clamshell", 0)],
  abd: [X("Hip Abduction Machine", 0, "MC"), X("Banded Lateral Walk", 0, "BD"), X("Monster Walk", 0, "BD"), X("Side-lying Hip Abduction", 0), X("Fire Hydrant", 0)],
  hamCurl: [X("Lying Leg Curl", 0, "MC"), X("Seated Leg Curl", 0, "MC"), X("Nordic Hamstring Curl", 1), X("Glute Ham Raise", 2, "GHD"), X("Swiss Ball Leg Curl", 0, "BALL")],
  quadIso: [X("Leg Extension", 0, "MC"), X("Sissy Squat", 2), X("Wall Sit", 0)],
  calf: [X("Standing Calf Raise", 0, "MC"), X("Seated Calf Raise", 0, "MC"), X("Leg Press Calf Raise", 0, "MC"), X("Single-leg Calf Raise", 0)],
  hpush: [X("Barbell Bench Press", 0, "BB RACK BN"), X("Dumbbell Bench Press", 0, "DB BN"), X("Incline Dumbbell Press", 0, "DB BN"), X("Chest Press Machine", 0, "MC"),
    X("Incline Barbell Bench Press", 1, "BB RACK BN"), X("Smith Machine Bench Press", 0, "MC"), X("Chest Dip", 1, "DP"), X("Dumbbell Floor Press", 0, "DB"),
    X("Close-grip Bench Press", 1, "BB RACK BN"), X("Push-up", 0), X("Incline Push-up", 0)],
  hpushB: [X("Dumbbell Bench Press", 0, "DB BN"), X("Chest Press Machine", 0, "MC"), X("Barbell Bench Press", 0, "BB RACK BN"), X("Smith Machine Bench Press", 0, "MC"),
    X("Dumbbell Floor Press", 0, "DB"), X("Push-up", 0), X("Incline Push-up", 0), X("Knee Push-up", 0), X("Wall Push-up", 0)],
  inclinePush: [X("Incline Dumbbell Press", 0, "DB BN"), X("Incline Barbell Bench Press", 1, "BB RACK BN"), X("Smith Machine Incline Bench Press", 0, "MC"),
    X("Hammer Grip Incline DB Bench Press", 0, "DB BN"), X("Landmine Press", 0, "BB LM"), X("Decline Push-up", 1, "BN"), X("Push-up", 0), X("Incline Push-up", 0)],
  vpush: [X("Overhead Press", 0, "BB RACK"), X("Seated Dumbbell Shoulder Press", 0, "DB BN"), X("Machine Shoulder Press", 0, "MC"), X("Arnold Press", 1, "DB"),
    X("Landmine Press", 0, "BB LM"), X("Push Press", 1, "BB RACK"), X("Two-Arm Kettlebell Military Press", 1, "KB"), X("Smith Machine Overhead Shoulder Press", 0, "MC"),
    X("Pike Push-up", 1)],
  hpull: [X("Barbell Row", 1, "BB"), X("Chest-supported Row", 0, "DB BN"), X("Seated Cable Row", 0, "CB"), X("One-arm Dumbbell Row", 0, "DB BN"),
    X("Machine Row", 0, "MC"), X("T-bar Row", 1, "BB LM"), X("Pendlay Row", 2, "BB"), X("Two-Arm Kettlebell Row", 0, "KB"), X("Inverted Row", 0, "PU|TRX"),
    X("TRX Row", 0, "TRX"), X("Low Row (band)", 0, "BD"), X("Superman", 0)],
  vpull: [X("Pull-up", 1, "PU"), X("Lat Pulldown", 0, "CB"), X("Chin-up", 1, "PU"), X("Close-grip Lat Pulldown", 0, "CB"), X("Assisted Pull-up", 0, "MC"),
    X("Band Assisted Pull-Up", 0, "PU BD"), X("Straight-arm Pulldown", 0, "CB"), X("Inverted Row", 0, "PU|TRX"), X("Low Row (band)", 0, "BD")],
  latIso: [X("Straight-arm Pulldown", 0, "CB"), X("Dumbbell Pullover", 0, "DB BN")],
  chestIso: [X("Cable Crossover", 0, "CB"), X("Pec Deck", 0, "MC"), X("Dumbbell Fly", 0, "DB BN"), X("Low Cable Fly", 0, "CB"), X("Incline Dumbbell Fly", 0, "DB BN"), X("Svend Press", 0, "DB")],
  lat: [X("Lateral Raise", 0, "DB"), X("Cable Lateral Raise", 0, "CB"), X("Upright Row", 1, "BB")],
  rear: [X("Face Pull", 0, "CB"), X("Reverse Pec Deck", 0, "MC"), X("Rear Delt Fly", 0, "DB"), X("Band Pull-apart", 0, "BD"), X("Y-T-W Raise", 0, "DB"), X("Superman", 0)],
  biceps: [X("EZ-bar Curl", 0, "BB"), X("Dumbbell Curl", 0, "DB"), X("Incline Dumbbell Curl", 1, "DB BN"), X("Cable Curl", 0, "CB"), X("Hammer Curl", 0, "DB"),
    X("Preacher Curl", 1, "BB BN"), X("Barbell Curl", 0, "BB"), X("Machine Bicep Curl", 0, "MC"), X("Concentration Curl", 0, "DB"), X("Band Curl", 0, "BD")],
  triceps: [X("Triceps Pushdown", 0, "CB"), X("Overhead Triceps Extension", 0, "DB"), X("Skull Crusher", 1, "BB BN"), X("Rope Pushdown", 0, "CB"),
    X("Close-grip Bench Press", 1, "BB RACK BN"), X("Triceps Dip", 1, "DP"), X("Machine Triceps Extension", 0, "MC"), X("Dumbbell Kickback", 0, "DB"), X("Bench Dip", 0, "BN"),
    X("Diamond Push-up", 1)],
  traps: [X("Barbell Shrug", 0, "BB"), X("Dumbbell Shrug", 0, "DB")],
  coreAntiExt: [X("Plank", 0), X("Dead Bug", 0), X("Ab Wheel Rollout", 1, "WHEEL"), X("Hollow Hold", 1), X("Bear Crawl", 0), X("Knee Plank", 0)],
  coreAntiRot: [X("Pallof Press", 0, "CB|BD"), X("Side Plank", 0), X("Suitcase Carry", 0, "DB|KB"), X("Bird Dog", 0), X("Copenhagen Plank", 1, "BN")],
  coreFlex: [X("Hanging Knee Raise", 0, "PU"), X("Cable Crunch", 0, "CB"), X("Hanging Leg Raise", 2, "PU"), X("Reverse Crunch", 0), X("V-up", 1),
    X("Ab Crunch Machine", 0, "MC"), X("Lying Leg Raise", 0), X("Crunch", 0), X("Bicycle Crunch", 0), X("Dead Bug", 0), X("Bird Dog", 0)],
  rotation: [X("Medicine Ball Rotational Throw", 0, "MB"), X("Woodchopper", 0, "CB"), X("Landmine 180's", 1, "BB LM"), X("Russian Twist", 0)],
  carry: [X("Farmer's Walk", 0, "DB|KB"), X("Suitcase Carry", 0, "DB|KB")],
  jumpV: [X("Box Jump", 0, "BOX"), X("Jump Squat", 0), X("Depth Jump", 2, "BOX"), X("Hurdle Hops", 2, "CONE"), X("Tuck Jump", 1), X("Pogo Hops", 0)],
  jumpH: [X("Broad Jump", 0), X("Lateral Bound", 1), X("Skater Jump", 0), X("Single-Leg Lateral Hop", 2), X("Split Jump", 1)],
  mbThrow: [X("Medicine Ball Chest Pass", 0, "MB"), X("Medicine Ball Slam", 0, "MB"), X("Standing Two-Arm Overhead Throw", 1, "MB"), X("Medicine Ball Scoop Throw", 1, "MB"), X("Plyo Push-up", 2)],
  olympic: [X("Hang Clean", 1, "BB"), X("Power Clean", 1, "BB"), X("Push Press", 1, "BB RACK"), X("Hang Snatch", 2, "BB"), X("Power Snatch", 2, "BB"),
    X("Kettlebell Swing", 0, "KB"), X("Dumbbell Clean", 0, "DB"), X("Kettlebell Clean", 0, "KB")],
  balance: [X("Single-leg Stand", 0), X("Tandem Walk", 0), X("Heel-to-Toe Raise", 0)],
  mobility: [X("World's Greatest Stretch", 0), X("Hip 90/90", 0), X("Cat-Cow", 0), X("Open Book", 0), X("Thoracic Extension on Foam Roller", 0),
    X("Ankle Dorsiflexion Mobilization", 0), X("Deep Squat Hold", 0), X("Scapular Wall Slide", 0), X("Hip Flexor Stretch", 0), X("Pigeon Stretch", 0),
    X("Cobra Stretch", 0), X("Hamstring Stretch", 0), X("Child's Pose", 0)],
} satisfies Record<string, PoolItem[]>;
export type Pool = keyof typeof POOLS;

/** When nothing in a group is allowed (equipment, injuries), try these groups in order. */
export const FALLBACK: Partial<Record<Pool, Pool[]>> = {
  squat: ["squatB", "lunge", "glute"], squat2: ["squatB", "lunge", "glute"], squatB: ["glute", "hamCurl"],
  hinge: ["hingeB", "glute", "hamCurl"], hingeB: ["glute", "hamCurl"],
  lunge: ["glute", "abd"], quadIso: ["glute"], hamCurl: ["glute"],
  hpush: ["hpushB", "inclinePush", "chestIso"], hpushB: ["inclinePush", "chestIso"], inclinePush: ["hpushB", "chestIso"],
  vpush: ["inclinePush", "lat"], hpull: ["vpull", "rear"], vpull: ["hpull", "rear"],
  coreFlex: ["coreAntiExt", "coreAntiRot"], coreAntiExt: ["coreAntiRot"], coreAntiRot: ["coreAntiExt"],
  jumpV: ["mbThrow", "olympic"], jumpH: ["jumpV", "mbThrow"], olympic: ["mbThrow", "jumpV"], mbThrow: ["olympic"],
  calf: ["balance"], chestIso: ["hpushB"], triceps: ["hpushB"], latIso: ["vpull"], lat: ["rear"], rear: ["lat"],
};

/** Main muscle group of each exercise group (keys = muscle group names used by the exercise library). */
export const POOL_MUSCLES: Partial<Record<Pool, string[]>> = {
  squat: ["Τετρακέφαλοι", "Γλουτοί"], squat2: ["Τετρακέφαλοι", "Γλουτοί"], squatB: ["Τετρακέφαλοι", "Γλουτοί"],
  hinge: ["Οπίσθιοι μηριαίοι", "Γλουτοί"], hingeB: ["Οπίσθιοι μηριαίοι", "Γλουτοί"], lunge: ["Τετρακέφαλοι", "Γλουτοί"],
  glute: ["Γλουτοί"], abd: ["Γλουτοί"], hamCurl: ["Οπίσθιοι μηριαίοι"], quadIso: ["Τετρακέφαλοι"], calf: ["Γάμπες"],
  hpush: ["Στήθος", "Τρικέφαλα"], hpushB: ["Στήθος", "Τρικέφαλα"], inclinePush: ["Στήθος", "Ώμοι"], vpush: ["Ώμοι", "Τρικέφαλα"],
  hpull: ["Πλάτη", "Δικέφαλα"], vpull: ["Πλάτη", "Δικέφαλα"], latIso: ["Πλάτη"], chestIso: ["Στήθος"], lat: ["Ώμοι"], rear: ["Ώμοι"],
  biceps: ["Δικέφαλα"], triceps: ["Τρικέφαλα"], traps: ["Πλάτη"],
  coreAntiExt: ["Κοιλιακοί"], coreAntiRot: ["Πλάγιοι κοιλιακοί"], coreFlex: ["Κοιλιακοί"], rotation: ["Πλάγιοι κοιλιακοί"], carry: ["Πήχεις", "Κοιλιακοί"],
  jumpV: ["Τετρακέφαλοι", "Γλουτοί"], jumpH: ["Γλουτοί", "Τετρακέφαλοι"], mbThrow: ["Ολόσωμη"], olympic: ["Ολόσωμη"],
  balance: ["Ισορροπία"], mobility: ["Κινητικότητα"],
};

// ---------------------------------------------------------------- joint stress
export const REGIONS = ["knee", "shoulder", "lowback", "neck", "hip", "ankle", "elbow", "wrist"] as const;
export type Region = (typeof REGIONS)[number];

/** Region names in Greek (also used as rehab protocol "condition" values where one exists). */
export const REGION_LABEL: Record<Region, string> = {
  knee: "Γόνατο", shoulder: "Ώμος", lowback: "Οσφυϊκή μοίρα", neck: "Αυχενική μοίρα", hip: "Ισχίο", ankle: "Αστράγαλος", elbow: "Αγκώνας", wrist: "Καρπός / χέρι",
};

// How much each exercise loads a joint: 3 = high, 2 = moderate, 1 = low (unlisted = 0).
// Active injury: no exercise at 2 or more. Chronic problem or recent surgery that has healed: no exercise at 3.
const JUMPS = ["Box Jump", "Jump Squat", "Depth Jump", "Hurdle Hops", "Tuck Jump", "Pogo Hops", "Broad Jump", "Lateral Bound", "Skater Jump", "Single-Leg Lateral Hop", "Split Jump"];
const OVERHEAD = ["Overhead Press", "Seated Dumbbell Shoulder Press", "Machine Shoulder Press", "Arnold Press", "Push Press", "Two-Arm Kettlebell Military Press",
  "Smith Machine Overhead Shoulder Press", "Pike Push-up", "Hang Snatch", "Power Snatch", "Standing Two-Arm Overhead Throw"];
const STRESS: Record<Region, Record<1 | 2 | 3, string[]>> = {
  knee: {
    3: [...JUMPS, "Back Squat", "Front Squat", "Zercher Squats", "Sissy Squat", "Bulgarian Split Squat", "Walking Lunge", "Forward Lunge", "Barbell Lunge", "Burpee", "Jump Rope", "Treadmill Run", "Deep Squat Hold"],
    2: ["Hack Squat", "Leg Press", "Goblet Squat", "Smith Machine Squat", "Front Squats With Two Kettlebells", "Reverse Lunge", "Split Squat", "Lateral Lunge",
      "Smith Single-Leg Split Squat", "Leg Extension", "Power Clean", "Hang Clean", "High Knees", "Jumping Jacks", "Mountain Climber", "Stair Climber", "Bodyweight Squat"],
    1: ["Box Squat", "Step-up", "Wall Sit", "Chair Squat", "Sit-to-Stand", "Nordic Hamstring Curl", "Lying Leg Curl", "Seated Leg Curl", "Leg Press Calf Raise"],
  },
  shoulder: {
    3: [...OVERHEAD, "Upright Row", "Chest Dip", "Triceps Dip", "Bench Dip", "Dumbbell Pullover", "Turkish Get-up"],
    2: ["Barbell Bench Press", "Incline Barbell Bench Press", "Close-grip Bench Press", "Smith Machine Bench Press", "Dumbbell Fly", "Incline Dumbbell Fly", "Pull-up", "Chin-up",
      "Overhead Triceps Extension", "Plyo Push-up", "Hanging Leg Raise", "Hanging Knee Raise", "Landmine Press", "Decline Push-up", "Cable Crossover"],
    1: ["Push-up", "Dumbbell Bench Press", "Incline Dumbbell Press", "Chest Press Machine", "Lat Pulldown", "Lateral Raise", "Cable Lateral Raise", "Skull Crusher", "Pec Deck", "Battle Rope Waves"],
  },
  lowback: {
    3: ["Back Squat", "Deadlift", "Good Morning", "Barbell Row", "Pendlay Row", "Stiff-leg Deadlift", "Zercher Squats", "Hang Clean", "Power Clean", "Hang Snatch", "Power Snatch", "Push Press"],
    2: ["Front Squat", "Romanian Deadlift", "Dumbbell Romanian Deadlift", "Trap Bar Deadlift", "T-bar Row", "Overhead Press", "Kettlebell Swing", "Leg Press", "Smith Machine Squat",
      "Barbell Lunge", "Box Squat", "V-up", "Crunch", "Bicycle Crunch", "Russian Twist", "Hanging Leg Raise", "Lying Leg Raise", "Ab Wheel Rollout", "Medicine Ball Slam",
      "Landmine 180's", "Kettlebell One-Legged Deadlift", "Burpee", "Standing Two-Arm Overhead Throw", "Medicine Ball Scoop Throw", "Front Squats With Two Kettlebells"],
    1: ["Goblet Squat", "Back Extension", "Pull Through", "One-arm Dumbbell Row", "Farmer's Walk", "Woodchopper", "Hack Squat", "Cable Crunch", "Band Good Morning (Pull Through)", "Bulgarian Split Squat", "Walking Lunge", "Treadmill Run"],
  },
  neck: {
    3: ["Barbell Shrug", "Dumbbell Shrug"],
    2: ["Back Squat", "Crunch", "V-up", "Bicycle Crunch", "Overhead Press", "Push Press", "Hollow Hold", "Upright Row", "Seated Dumbbell Shoulder Press", "Machine Shoulder Press", "Arnold Press", "Two-Arm Kettlebell Military Press", "Smith Machine Overhead Shoulder Press", "Pike Push-up", "Hang Snatch", "Power Snatch"],
    1: ["Zercher Squats", "Plank", "Farmer's Walk", "Reverse Crunch", "Cable Crunch", "Ab Crunch Machine"],
  },
  hip: {
    3: ["Copenhagen Plank", "Lateral Lunge", "Deep Squat Hold", "Pigeon Stretch", ...JUMPS],
    2: ["Back Squat", "Front Squat", "Bulgarian Split Squat", "Walking Lunge", "Forward Lunge", "Barbell Lunge", "Deadlift", "Leg Press", "Hip Adduction Machine", "Sissy Squat", "Romanian Deadlift", "Stiff-leg Deadlift", "Good Morning", "Trap Bar Deadlift", "Dumbbell Romanian Deadlift", "Kettlebell One-Legged Deadlift", "Hack Squat", "Smith Machine Squat", "Front Squats With Two Kettlebells", "Zercher Squats", "Smith Single-Leg Split Squat", "Treadmill Run", "Burpee"],
    1: ["Hip Thrust", "Goblet Squat", "Reverse Lunge", "Split Squat", "Step-up", "Hip Abduction Machine", "Box Squat", "Bodyweight Squat", "Chair Squat", "Sit-to-Stand", "Back Extension", "Pull Through"],
  },
  ankle: {
    3: [...JUMPS, "Jump Rope", "Treadmill Run", "High Knees", "Burpee", "Single-leg Calf Raise"],
    2: ["Walking Lunge", "Forward Lunge", "Lateral Lunge", "Sled Push", "Jumping Jacks", "Mountain Climber", "Deep Squat Hold", "Stair Climber", "Front Squat", "Bulgarian Split Squat", "Barbell Lunge"],
    1: ["Standing Calf Raise", "Step-up", "Reverse Lunge", "Single-leg Stand", "Tandem Walk", "Split Squat", "Smith Single-Leg Split Squat"],
  },
  elbow: {
    3: ["Skull Crusher", "Close-grip Bench Press", "Triceps Dip", "Chest Dip", "Bench Dip", "Preacher Curl"],
    2: ["Chin-up", "Pull-up", "Overhead Triceps Extension", "EZ-bar Curl", "Barbell Curl", "Diamond Push-up", "Hang Clean", "Power Clean"],
    1: ["Triceps Pushdown", "Rope Pushdown", "Dumbbell Curl", "Hammer Curl", "Cable Curl", "Push-up"],
  },
  wrist: {
    3: ["Front Squat", "Diamond Push-up", "Plyo Push-up", "Hang Clean", "Power Clean", "Hang Snatch", "Power Snatch"],
    2: ["Push-up", "Bear Crawl", "Burpee", "Mountain Climber", "Barbell Bench Press", "EZ-bar Curl", "Barbell Curl", "Pike Push-up", "Decline Push-up", "Knee Push-up", "Wall Push-up", "Incline Push-up"],
    1: ["Plank", "Side Plank", "Dumbbell Bench Press", "Farmer's Walk", "Suitcase Carry"],
  },
};
const STRESS_MAP = new Map<string, Partial<Record<Region, number>>>();
for (const r of REGIONS) for (const lv of [1, 2, 3] as const) for (const n of STRESS[r][lv]) {
  const m = STRESS_MAP.get(n) ?? {};
  m[r] = Math.max(m[r] ?? 0, lv);
  STRESS_MAP.set(n, m);
}
export const stress = (name: string, r: Region) => STRESS_MAP.get(name)?.[r] ?? 0;

// Warm-up, cardio and cool-down exercises are not in any group, so their stress is listed here.
export const OTHER_STRESS: Record<string, Partial<Record<Region, number>>> = {
  "Arm Circles": { shoulder: 2 }, "Scapular Wall Slide": { shoulder: 2 }, "Band Pull-apart": { shoulder: 2, elbow: 1, wrist: 1 },
  Inchworm: { shoulder: 2, wrist: 2, elbow: 1, lowback: 1 }, "World's Greatest Stretch": { wrist: 1, shoulder: 1, hip: 2 },
  "Rowing Machine": { shoulder: 2, elbow: 2, wrist: 2, lowback: 1 }, "Air Bike": { shoulder: 2, elbow: 2, wrist: 2, knee: 1 },
  Elliptical: { shoulder: 1, elbow: 1, wrist: 1 }, "Battle Rope Waves": { shoulder: 2, elbow: 2, wrist: 2 }, "Child's Pose": { shoulder: 1, wrist: 1 },
  "Cat-Cow": { wrist: 1 }, "Pull Through": { wrist: 2, elbow: 1 }, "Smith Machine Squat": { shoulder: 2, wrist: 1 }, "Smith Single-Leg Split Squat": { shoulder: 2, wrist: 1 }, "Leg Swings": { hip: 1 }, "Jumping Jacks": { shoulder: 1 },
  // core work on the hands or forearms carries body weight through the shoulder and arm
  Plank: { shoulder: 2, elbow: 1 }, "Side Plank": { shoulder: 2, elbow: 1 }, "Knee Plank": { shoulder: 1, elbow: 1 }, "Bear Crawl": { shoulder: 2 },
  "Ab Wheel Rollout": { shoulder: 3, wrist: 2, elbow: 1 }, "Mountain Climber": { shoulder: 2 }, Burpee: { shoulder: 2, elbow: 1 },
  "Copenhagen Plank": { shoulder: 2, elbow: 1 }, "Pallof Press": { shoulder: 1, wrist: 1 }, Superman: { shoulder: 1 }, "Bird Dog": { wrist: 1, shoulder: 1 },
};
for (const [n, v] of Object.entries(OTHER_STRESS)) {
  const m = STRESS_MAP.get(n) ?? {};
  for (const [r, lv] of Object.entries(v) as [Region, number][]) m[r] = Math.max(m[r] ?? 0, lv);
  STRESS_MAP.set(n, m);
}

/** Every exercise with a listed stress, groups or not (warm-up, cardio). */
export const STRESS_NAMES = () => [...STRESS_MAP.keys()];

// Least stress of every exercise in a group: pressing, pulling and arm work always load the shoulder,
// elbow and wrist, so a variant that is not listed above still counts.
const UPPER = (sh: number, el: number, wr: number) => ({ shoulder: sh, elbow: el, wrist: wr });
const POOL_STRESS: Record<string, Partial<Record<Region, number>>> = {
  hpush: UPPER(2, 2, 2), hpushB: UPPER(2, 2, 2), inclinePush: UPPER(2, 2, 2), vpush: UPPER(3, 2, 2), chestIso: UPPER(2, 1, 1),
  hpull: UPPER(2, 2, 2), vpull: UPPER(2, 2, 2), latIso: UPPER(2, 1, 1), lat: UPPER(2, 1, 1), rear: UPPER(2, 1, 1),
  biceps: UPPER(1, 2, 2), triceps: UPPER(1, 2, 1), traps: { ...UPPER(2, 1, 2), neck: 2 }, carry: UPPER(1, 2, 2),
  mbThrow: { ...UPPER(2, 2, 2), lowback: 1 }, olympic: { ...UPPER(2, 2, 2), lowback: 2, knee: 1 }, rotation: UPPER(1, 1, 1),
};
const LOWER = new Set(["squat", "squat2", "squatB", "hinge", "hingeB", "lunge", "glute", "calf"]);

/** Joint stress of an exercise from its groups and the equipment held: the least it can be, whatever its name. */
export function groupStress(pools: readonly string[], req: string, r: Region): number {
  let s = 0;
  for (const p of pools) s = Math.max(s, POOL_STRESS[p]?.[r] ?? 0);
  // Legs with a weight in the hands or on the back still load the arms: the grip loads the wrist and elbow, a bar on the back the shoulder.
  if (pools.some((p) => LOWER.has(p))) {
    const held = /\b(DB|KB|MB)\b/.test(req), bar = /\bBB\b/.test(req) && !/\b(MC|BN)\b/.test(req) || /\bHX\b/.test(req);
    if (held || bar) s = Math.max(s, { wrist: 2, elbow: 1, shoulder: bar && pools.some((p) => p.startsWith("squat") || p === "lunge") ? 2 : 1 }[r as "wrist"] ?? 0);
  }
  return s;
}

/** Gentle exercises for a region with an acute injury (only with the physiotherapist's go-ahead), best first. */
export const REHAB_SAFE: Record<Region, string[]> = {
  shoulder: ["Pendulum Swing", "Shoulder Isometrics (flexion/extension/abduction)", "Table Slide (shoulder flexion)"],
  elbow: ["Elbow Isometrics (flexion/extension)", "Elbow Flexion/Extension AROM", "Forearm Pronation/Supination"],
  wrist: ["Wrist Isometrics (flexion/extension)", "Forearm Pronation/Supination"],
  knee: ["Quad Set", "Heel Slide", "Straight Leg Raise"],
  ankle: ["Ankle Pumps", "Ankle Alphabet"],
  lowback: ["Pelvic Tilt", "Cat-Cow"],
  neck: ["Chin Tuck", "Neck Isometrics"],
  hip: ["Heel Slide", "Pelvic Tilt"],
};

/** Strengthening / prehab for a chronic or mild problem (pain up to 6/10), best first: isometrics and hip work for the knee
    (Rio 2015, Lack 2015), scapular and cuff work for the shoulder, McGill's "big 3" for the lower back, calf raises for the ankle. */
export const PREHAB: Record<Region, string[]> = {
  knee: ["Band Wall Sit", "Straight Leg Raise", "Band Clamshell", "Band Side-Lying Leg Raise"],
  shoulder: ["Band Face Pull", "Band Shoulder Mobility (Wall Slide)", "Band Shoulder Mobility (Prone Swimmer)", "Band Shoulder Mobility (Scapular Push-Up)"],
  lowback: ["Bird Dog", "Side Plank", "Dead Bug", "Glute Bridge"],
  hip: ["Band Clamshell", "Glute Bridge", "Band Hip Mobility (External Rotation)", "Band Side-Lying Leg Raise"],
  ankle: ["Standing Calf Raise", "Seated Calf Raise", "Ankle Alphabet"],
  elbow: ["Forearm Pronation/Supination", "Elbow Isometrics (flexion/extension)"],
  wrist: ["Forearm Pronation/Supination", "Wrist Isometrics (flexion/extension)"],
  neck: ["Chin Tuck", "Band Face Pull", "Neck Isometrics"],
};

// ---------------------------------------------------------------- health conditions
export const CONDITIONS = ["hypertension", "diabetes", "heart", "osteoporosis", "asthma", "pregnancy", "postpartum"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const CONDITION_LABEL: Record<Condition, string> = {
  hypertension: "Υπέρταση", diabetes: "Διαβήτης", heart: "Καρδιοπάθεια", osteoporosis: "Οστεοπόρωση", asthma: "Άσθμα", pregnancy: "Εγκυμοσύνη", postpartum: "Μετά τον τοκετό",
};

const FLEXION = ["Crunch", "Bicycle Crunch", "V-up", "Russian Twist", "Cable Crunch", "Ab Crunch Machine", "Reverse Crunch", "Hanging Leg Raise", "Lying Leg Raise", "Good Morning", "Sit-up"];
const SUPINE = ["Barbell Bench Press", "Dumbbell Bench Press", "Smith Machine Bench Press", "Close-grip Bench Press", "Dumbbell Floor Press", "Skull Crusher", "Dumbbell Fly",
  "Dumbbell Pullover", "Dead Bug", "Hollow Hold", "Crunch", "Reverse Crunch", "Lying Leg Raise", "Glute Bridge", "Single-leg Glute Bridge", "Hip Thrust", "Frog Pump",
  "Smith Machine Hip Raise", "Lying Leg Curl", "Bicycle Crunch", "V-up", "Swiss Ball Leg Curl", "Supine Marching"];
const HIGH_IMPACT = [...JUMPS, "Burpee", "Jump Rope", "Treadmill Run", "High Knees", "Plyo Push-up", "Medicine Ball Slam"];
const OLYMPIC = ["Hang Clean", "Power Clean", "Hang Snatch", "Power Snatch", "Push Press"];
const CORE_PRESSURE = ["Ab Wheel Rollout", "V-up", "Hollow Hold", "Hanging Leg Raise", "Crunch", "Bicycle Crunch", "Russian Twist", "Plank", "Side Plank", "Bear Crawl", "Mountain Climber"];

/** Exercises left out for each condition. */
export const CONDITION_AVOID: Partial<Record<Condition, string[]>> = {
  osteoporosis: [...FLEXION, "Depth Jump", "Hurdle Hops", "Tuck Jump", "Good Morning", "Zercher Squats", ...OLYMPIC],
  pregnancy: [...SUPINE, ...HIGH_IMPACT, ...OLYMPIC, "Ab Wheel Rollout", "Hanging Leg Raise", "Hanging Knee Raise", "Superman", "V-up", "Russian Twist", "Deadlift", "Back Squat", "Good Morning"],
  postpartum: [...HIGH_IMPACT, ...OLYMPIC, ...CORE_PRESSURE.filter((n) => n !== "Side Plank")],
  heart: [...HIGH_IMPACT, ...OLYMPIC],
  hypertension: ["Hollow Hold", "Wall Sit"],
};

// ---------------------------------------------------------------- painful movements, weak points, sports
/** Exercise groups of each movement that can hurt (see Injury.moves). Flags of library names add to these (J impact, O overhead, F flexion). */
export const MOVE_POOLS: Record<string, string[]> = {
  overhead: ["vpush", "lat"],
  press: ["hpush", "hpushB", "inclinePush", "vpush", "chestIso", "triceps", "mbThrow"],
  pull: ["hpull", "vpull", "latIso", "rear", "biceps", "traps"],
  grip: ["carry", "biceps", "traps", "olympic", "hpull", "vpull"],
  squat: ["squat", "squat2", "squatB", "lunge", "quadIso", "jumpV", "jumpH"],
  hinge: ["hinge", "hingeB", "olympic", "glute"],
  impact: ["jumpV", "jumpH", "olympic"],
  flexion: ["coreFlex"],
  rotation: ["rotation", "coreAntiRot"],
};
export const MOVES = Object.keys(MOVE_POOLS) as (keyof typeof MOVE_POOLS)[];
export const MOVE_LABEL: Record<string, string> = {
  overhead: "Πάνω από το κεφάλι", press: "Ώθηση / πιέσεις", pull: "Έλξη / κωπηλατικές", grip: "Κράτημα βάρους στο χέρι", squat: "Κάθισμα / λάκτισμα",
  hinge: "Κάμψη ισχίου (άρσεις)", impact: "Άλματα / κρούση", flexion: "Κάμψη κορμού (κοιλιακοί)", rotation: "Στροφή κορμού",
};

/** Muscle groups the coach can ask to bring up, and the groups that work them (in order). */
export const FOCUS_POOLS: Record<string, { pools: Pool[]; zone: "upper" | "lower" | "core" }> = {
  "Γλουτοί": { pools: ["glute", "abd"], zone: "lower" },
  "Οπίσθιοι μηριαίοι": { pools: ["hamCurl", "hinge"], zone: "lower" },
  "Τετρακέφαλοι": { pools: ["quadIso", "lunge"], zone: "lower" },
  "Γάμπες": { pools: ["calf"], zone: "lower" },
  "Στήθος": { pools: ["chestIso", "inclinePush"], zone: "upper" },
  "Πλάτη": { pools: ["latIso", "vpull", "hpull"], zone: "upper" },
  "Ώμοι": { pools: ["lat", "rear"], zone: "upper" },
  "Δικέφαλα": { pools: ["biceps"], zone: "upper" },
  "Τρικέφαλα": { pools: ["triceps"], zone: "upper" },
  "Κοιλιακοί": { pools: ["coreFlex", "coreAntiExt"], zone: "core" },
};
export const FOCUS = Object.keys(FOCUS_POOLS);

export type SportKey = "football" | "basketball" | "volleyball" | "running" | "swimming" | "racket" | "combat" | "cycling";
/** Sports the engine knows: words that recognise them, extra groups, a reason and its sources. */
export const SPORTS: Record<SportKey, { label: string; words: RegExp; slots: [Pool, "power" | "plyo" | "acc" | "iso" | "core"][]; why: string; src: string[] }> = {
  football: { label: "Ποδόσφαιρο", words: /ποδοσφ|football|soccer|futsal/i, slots: [["hamCurl", "iso"], ["coreAntiRot", "core"], ["jumpH", "plyo"]],
    why: "Ποδόσφαιρο: Nordic για τους οπίσθιους μηριαίους, προσαγωγοί (Copenhagen) και πλάγια άλματα, που μειώνουν τους τραυματισμούς.", src: ["vanderhorst2015", "haroy2019", "soligard2008"] },
  basketball: { label: "Μπάσκετ", words: /μπασκετ|καλαθοσφ|basket/i, slots: [["jumpV", "plyo"], ["calf", "iso"], ["lunge", "acc"]],
    why: "Μπάσκετ: κατακόρυφα άλματα, γάμπες και μονοποδικές ασκήσεις για προσγειώσεις και αλλαγές κατεύθυνσης.", src: ["lauersen2014", "nsca2016"] },
  volleyball: { label: "Βόλεϊ", words: /βολε|πετοσφ|volley/i, slots: [["jumpV", "plyo"], ["rear", "iso"], ["calf", "iso"]],
    why: "Βόλεϊ: άλματα, οπίσθιοι δελτοειδείς και περιστροφικοί του ώμου για το κάρφωμα, γάμπες για τις προσγειώσεις.", src: ["lauersen2014", "nsca2016"] },
  running: { label: "Τρέξιμο", words: /τρεξ|δρομ|μαραθ|run|jog|triath/i, slots: [["calf", "iso"], ["abd", "acc"], ["lunge", "acc"]],
    why: "Τρέξιμο: γάμπες, απαγωγοί ισχίου και μονοποδικές ασκήσεις δύναμης, για οικονομία τρεξίματος και λιγότερους τραυματισμούς.", src: ["lauersen2014", "nsca2016"] },
  swimming: { label: "Κολύμβηση", words: /κολυμβ|swim/i, slots: [["rear", "iso"], ["vpull", "acc"], ["coreAntiExt", "core"]],
    why: "Κολύμβηση: έλξεις, οπίσθιος ώμος και σταθερότητα κορμού, για ισορροπία με τους έσω στροφείς του ώμου.", src: ["nsca2016"] },
  racket: { label: "Τένις / ρακέτα", words: /τενις|tenn|padel|παντελ|squash|badminton|ρακετ/i, slots: [["rotation", "core"], ["rear", "iso"], ["jumpH", "plyo"]],
    why: "Τένις/ρακέτα: στροφή κορμού, οπίσθιος ώμος και πλάγιες κινήσεις.", src: ["nsca2016"] },
  combat: { label: "Πολεμικές τέχνες", words: /πολεμικ|πυγμ|μποξ|box|mma|καρατε|karate|judo|τζουντο|ταεκβο|taekwon|παλη|wrestl|kick/i, slots: [["rotation", "core"], ["carry", "core"], ["mbThrow", "power"]],
    why: "Πολεμικές τέχνες: ισχύς από τον κορμό, ρίψεις και κράτημα.", src: ["nsca2016"] },
  cycling: { label: "Ποδηλασία", words: /ποδηλ|cycl|bike|spinning/i, slots: [["hinge", "acc"], ["coreAntiExt", "core"], ["glute", "acc"]],
    why: "Ποδηλασία: γλουτοί, οπίσθιοι και κορμός, για ισορροπία με τους τετρακέφαλους και τη στάση στο ποδήλατο.", src: ["nsca2016"] },
};
/** The sport a free-text answer names, or null. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const sportOf = (s?: string | null): SportKey | null => (s ? (Object.keys(SPORTS) as SportKey[]).find((k) => SPORTS[k].words.test(plain(s))) ?? null : null);
