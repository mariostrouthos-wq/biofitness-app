// Writes src/lib/engine/library.json: tags for the ~10.000 exercise variants (supabase/seed/variants/),
// so the program engine can choose from the whole library and not only from its hand-picked groups.
// Each variant takes its movement group, equipment and level from its family; joint stress and health
// rules come from a hand-picked "model" exercise of the engine (rep) plus flags read from the name.
// Only variants that the SQL files put in the database are listed (same rows as variants-NN.sql).
// Use: node scripts/gen-engine-library.mjs          (writes the file)
//      node scripts/gen-engine-library.mjs --check  (checks only, prints statistics)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { variants } from "../supabase/seed/variants/index.mjs";

const check = process.argv.includes("--check");

// family → [engine groups, model exercise of the engine (same joint stress and health rules)]
// Families not listed (yoga, pilates, reformer, combat, swimming, strongman, skills, foam roller…) are left out:
// the engine does not build those sessions.
const FAMILY = {
  bench: [["hpush"], "Barbell Bench Press"], floorpress: [["hpush", "hpushB"], "Dumbbell Floor Press"], cpress: [["hpush", "hpushB"], "Chest Press Machine"],
  pushup: [["hpush", "hpushB"], "Push-up"], dip: [["hpush"], "Chest Dip"], fly: [["chestIso"], "Dumbbell Fly"], svend: [["chestIso"], "Svend Press"],
  bentrow: [["hpull"], "Barbell Row"], onearmrow: [["hpull"], "One-arm Dumbbell Row"], chestrow: [["hpull"], "Chest-supported Row"],
  cablerow: [["hpull"], "Seated Cable Row"], tbarrow: [["hpull"], "T-bar Row"], invrow: [["hpull", "vpull"], "Inverted Row"],
  pulldown: [["vpull"], "Lat Pulldown"], pullup: [["vpull"], "Pull-up"], chinup: [["vpull"], "Chin-up"],
  straightarm: [["latIso"], "Straight-arm Pulldown"], pullover: [["latIso"], "Dumbbell Pullover"],
  facepull: [["rear"], "Face Pull"], revfly: [["rear"], "Rear Delt Fly"], ytw: [["rear"], "Y-T-W Raise"], shrug: [["traps"], "Barbell Shrug"],
  ohp: [["vpush"], "Overhead Press"], pushpress: [["olympic"], "Push Press"], lateral: [["lat"], "Lateral Raise"], upright: [["lat"], "Upright Row"],
  curl: [["biceps"], "Dumbbell Curl"], pushdown: [["triceps"], "Triceps Pushdown"], ohext: [["triceps"], "Overhead Triceps Extension"],
  skull: [["triceps"], "Skull Crusher"], kickback: [["triceps"], "Dumbbell Kickback"], cgbench: [["triceps"], "Close-grip Bench Press"], benchdip: [["triceps"], "Bench Dip"],
  backsquat: [["squat"], "Back Squat"], frontsquat: [["squat", "squat2"], "Front Squat"], goblet: [["squat", "squat2", "squatB"], "Goblet Squat"],
  bwsquat: [["squat", "squat2", "squatB"], "Bodyweight Squat"], machsquat: [["squat", "squat2", "squatB"], "Hack Squat"], specialsquat: [["squat"], "Zercher Squats"],
  legpress: [["squat", "squat2", "squatB"], "Leg Press"], sts: [["squatB"], "Sit-to-Stand"], wallsit: [["quadIso"], "Wall Sit"], legext: [["quadIso"], "Leg Extension"],
  revlunge: [["lunge"], "Reverse Lunge"], fwdlunge: [["lunge"], "Forward Lunge"], walklunge: [["lunge"], "Walking Lunge"], latlunge: [["lunge"], "Lateral Lunge"],
  curtsy: [["lunge"], "Reverse Lunge"], splitsquat: [["lunge"], "Split Squat"], stepup: [["lunge"], "Step-up"],
  deadlift: [["hinge", "hingeB"], "Deadlift"], rdl: [["hinge", "hingeB"], "Romanian Deadlift"], goodmorning: [["hinge"], "Good Morning"],
  pullthrough: [["hinge", "hingeB"], "Pull Through"], backext: [["hinge", "hingeB"], "Back Extension"], swing: [["hingeB", "olympic"], "Kettlebell Swing"],
  hipthrust: [["glute"], "Hip Thrust"], bridge: [["glute"], "Glute Bridge"], kickbackglute: [["glute"], "Cable Kickback"], glutemini: [["glute", "abd"], "Clamshell"],
  revhyper: [["glute"], "Back Extension"], abduct: [["abd"], "Hip Abduction Machine"], monster: [["abd"], "Monster Walk"],
  legcurl: [["hamCurl"], "Lying Leg Curl"], nordic: [["hamCurl"], "Nordic Hamstring Curl"], slidercurl: [["hamCurl"], "Swiss Ball Leg Curl"], calf: [["calf"], "Standing Calf Raise"],
  plank: [["coreAntiExt"], "Plank"], hollow: [["coreAntiExt"], "Hollow Hold"], deadbug: [["coreAntiExt", "coreFlex"], "Dead Bug"], rollout: [["coreAntiExt"], "Ab Wheel Rollout"],
  sideplank: [["coreAntiRot"], "Side Plank"], birddog: [["coreAntiRot"], "Bird Dog"], pallof: [["coreAntiRot"], "Pallof Press"], copen: [["coreAntiRot"], "Copenhagen Plank"],
  crunch: [["coreFlex"], "Crunch"], situp: [["coreFlex"], "Crunch"], revcrunch: [["coreFlex"], "Reverse Crunch"], legraise: [["coreFlex"], "Lying Leg Raise"], vup: [["coreFlex"], "V-up"],
  chop: [["rotation"], "Woodchopper"], rotation: [["rotation"], "Russian Twist"], carry: [["carry"], "Farmer's Walk"],
  clean: [["olympic"], "Power Clean"], snatch: [["olympic"], "Power Snatch"],
  jump: [["jumpV"], "Jump Squat"], boxjump: [["jumpV"], "Box Jump"], depth: [["jumpV"], "Depth Jump"], bound: [["jumpH"], "Lateral Bound"],
  mbthrow: [["mbThrow"], "Medicine Ball Chest Pass"], plyoupper: [["mbThrow"], "Plyo Push-up"],
  balance: [["balance"], "Single-leg Stand"], tandem: [["balance"], "Tandem Walk"],
  "st-ham": [["mobility"], "Hamstring Stretch"], "st-hipflex": [["mobility"], "Hip Flexor Stretch"], "st-glute": [["mobility"], "Pigeon Stretch"],
  "st-quad": [["mobility"], null], "st-adductor": [["mobility"], null], "st-calf": [["mobility"], null], "st-chest": [["mobility"], null], "st-lat": [["mobility"], null],
  "st-shoulder": [["mobility"], null], "st-spine": [["mobility"], null], "mob-hip": [["mobility"], "Hip 90/90"], "mob-shoulder": [["mobility"], "Scapular Wall Slide"],
  "mob-tspine": [["mobility"], "Open Book"], "mob-ankle": [["mobility"], "Ankle Dorsiflexion Mobilization"], "mob-spine": [["mobility"], "Cat-Cow"],
};
// A more precise model when the name says so (first match wins).
const REP_BY_NAME = [
  [/^(bench|cgbench)$/, /incline/i, "Incline Barbell Bench Press", ["inclinePush"]],
  [/^bench$/, /decline/i, "Barbell Bench Press", ["hpush"]],
  [/^(bench|floorpress)$/, /dumbbell|kettlebell/i, "Dumbbell Bench Press", ["hpush", "hpushB"]],
  [/^ohp$/, /landmine/i, "Landmine Press", ["vpush", "inclinePush"]],
  [/^ohp$/, /dumbbell|kettlebell/i, "Seated Dumbbell Shoulder Press", ["vpush"]],
  [/^ohp$/, /machine|smith/i, "Machine Shoulder Press", ["vpush"]],
  [/^splitsquat$/, /bulgarian|rear-foot|elevated/i, "Bulgarian Split Squat", ["lunge"]],
  [/^legraise$/, /hanging/i, "Hanging Leg Raise", ["coreFlex"]],
  [/^calf$/, /seated/i, "Seated Calf Raise", ["calf"]],
  [/^calf$/, /single-leg/i, "Single-leg Calf Raise", ["calf"]],
  [/^legcurl$/, /seated/i, "Seated Leg Curl", ["hamCurl"]],
  [/^pushup$/, /knee|kneeling/i, "Knee Push-up", ["hpushB"]],
  [/^pushup$/, /incline|wall/i, "Incline Push-up", ["hpushB"]],
  [/^pushup$/, /decline/i, "Decline Push-up", ["hpush", "inclinePush"]],
  [/^pushup$/, /diamond/i, "Diamond Push-up", ["hpush", "triceps"]],
  [/^pushup$/, /plyo|clap/i, "Plyo Push-up", ["mbThrow"]],
  [/^(backsquat|frontsquat)$/, /box/i, "Box Squat", ["squat", "squat2"]],
  [/^(backsquat|frontsquat|machsquat)$/, /smith/i, "Smith Machine Squat", ["squat", "squat2"]],
  [/^deadlift$/, /trap bar/i, "Trap Bar Deadlift", ["hinge", "hingeB"]],
  [/^rdl$/, /dumbbell|kettlebell/i, "Dumbbell Romanian Deadlift", ["hinge", "hingeB"]],
  [/^rdl$/, /single-leg/i, "Kettlebell One-Legged Deadlift", ["hinge"]],
  [/^bentrow$/, /pendlay/i, "Pendlay Row", ["hpull"]],
  [/^pulldown$/, /straight-arm/i, "Straight-arm Pulldown", ["latIso"]],
  [/^curl$/, /preacher/i, "Preacher Curl", ["biceps"]],
  [/^curl$/, /barbell|ez-bar/i, "EZ-bar Curl", ["biceps"]],
  [/^curl$/, /hammer/i, "Hammer Curl", ["biceps"]],
];

// Equipment tokens (src/lib/engine/pools.ts) for each implement of the variant generator.
const IMP = { bw: "BW", bx: "BOX", sl: "SL", bb: "BB", db: "DB", kb: "KB", cb: "CB", bd: "BD", mc: "MC", sm: "MC", lm: "BB LM", ez: "BB", tb: "HX", ssb: "BB RACK", trx: "TRX", mb: "MB", pl: "BB", fb: "BALL" };
// Implements the engine cannot offer at home or in a typical gym list (rings, sandbag): left out.
const RACK = new Set(["bench", "backsquat", "frontsquat", "ohp", "cgbench", "specialsquat"]);
const BENCH = new Set(["bench", "cgbench", "skull", "fly", "chestrow", "onearmrow", "pullover", "hipthrust", "svend"]);
function req(v) {
  const base = IMP[v.imp];
  if (!base) return null;
  const t = new Set(base.split(" "));
  const n = v.en;
  if (RACK.has(v.family) && (v.imp === "bb" || v.imp === "ssb") && !/floor|landmine|seated.*smith/i.test(n)) t.add("RACK");
  if (BENCH.has(v.family) && v.imp !== "mc" && v.imp !== "sm" && v.imp !== "cb" && !/floor|stability ball|standing|kneeling|bent-over/i.test(n)) t.add("BN");
  if (v.family === "pullup" || v.family === "chinup") t.add("PU");
  if (v.family === "dip") t.add("DP");
  if (v.family === "benchdip") t.add("BN");
  if (v.family === "backext" || v.family === "revhyper") t.add("MC|GHD");
  if (v.family === "invrow" && !/trx|suspension/i.test(n)) t.add("PU|TRX");
  if ((v.family === "boxjump" || v.family === "depth") || /\bbox\b/i.test(n)) t.add("BOX");
  if (v.family === "stepup" && !/\bbox\b/i.test(n)) t.add("BOX|BN");
  if (/incline bench|bench-supported|on bench|bench /i.test(n) && !t.has("BN") && v.imp !== "mc" && v.imp !== "sm") t.add("BN");
  if (/stability ball|swiss ball/i.test(n)) t.add("BALL");
  if (/\bTRX\b|suspension/i.test(n)) t.add("TRX");
  if (/\bring\b|\brings\b/i.test(n)) return null;
  if (t.size > 1) t.delete("BW");
  return [...t].join(" ");
}

// Flags read from the name, on top of the model exercise's rules:
// J impact/jumps, O overhead, S lying on the back, F spinal flexion, N behind the neck, D deficit/deep range.
function flags(n) {
  let f = "";
  if (/jump|hop\b|hops\b|bound|plyo|clap|depth|skater|sprint/i.test(n)) f += "J";
  if (/overhead|z-press|behind-the-neck|snatch|jerk/i.test(n)) f += "O";
  if (/lying|supine|floor press|bench press|decline|bridge|hip thrust|skull|pullover/i.test(n)) f += "S";
  if (/crunch|sit-up|v-up|toe touch|jackknife|russian twist|leg raise|knee raise/i.test(n)) f += "F";
  if (/behind-the-neck|behind the neck/i.test(n)) f += "N";
  if (/deficit|deep|full range|ass-to-grass|atg/i.test(n)) f += "D";
  return f;
}

// Rows that the variant SQL files put in the database.
const sqlDir = new URL("../supabase/seed/variants/sql/", import.meta.url);
const inDb = new Set();
for (const f of readdirSync(sqlDir).filter((f) => f.endsWith(".sql"))) {
  const body = readFileSync(new URL(f, sqlDir), "utf8").split("$variants$")[1];
  for (const r of JSON.parse(body)) inDb.add(r.e);
}

const LV = { b: 0, i: 1, a: 2 };
const out = [];
const skipped = { family: 0, equipment: 0, notInDb: 0 };
for (const v of variants()) {
  if (!inDb.has(v.en)) { skipped.notInDb++; continue; }
  const fam = FAMILY[v.family];
  if (!fam) { skipped.family++; continue; }
  const r = req(v);
  if (!r) { skipped.equipment++; continue; }
  let [pools, rep] = fam;
  for (const [famRe, nameRe, rep2, pools2] of REP_BY_NAME) if (famRe.test(v.family) && nameRe.test(v.en)) { rep = rep2; pools = pools2; break; }
  const e = { n: v.en, p: pools, l: LV[v.level], r, w: v.weight };
  if (rep) e.m = rep;
  const f = flags(v.en);
  if (f) e.f = f;
  out.push(e);
}
out.sort((a, b) => a.p[0].localeCompare(b.p[0]) || a.w - b.w || a.n.localeCompare(b.n));

const byPool = {};
for (const e of out) for (const p of e.p) byPool[p] = (byPool[p] ?? 0) + 1;
console.log(`${out.length} tagged exercises; left out: ${JSON.stringify(skipped)}`);
console.log(JSON.stringify(byPool));
if (check) process.exit(0);
writeFileSync(new URL("../src/lib/engine/library.json", import.meta.url), "[\n" + out.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
console.log("src/lib/engine/library.json written");
