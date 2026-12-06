// Checks the program engine (src/lib/engine): every exercise it can write exists in the seed files
// (hand-picked groups and the tagged library), and thousands of random profiles give sensible days
// (3+ exercises, no repeats, health rules kept), with and without the library. Also checks the week-by-week
// plan (weeks.ts) and the automatic adjustment (adjust.ts).
// Run: npm run engine:check
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = mkdtempSync(join(tmpdir(), "engine-"));
execFileSync("npx", ["tsc", "src/lib/engine/generate.ts", "src/lib/engine/weeks.ts", "src/lib/engine/adjust.ts", "src/lib/engine/records.ts", "--outDir", out, "--module", "commonjs", "--target", "es2022", "--strict", "--skipLibCheck", "--moduleResolution", "node"], { stdio: "inherit" });
const require = createRequire(import.meta.url);
const { generate, libraryStress, ENGINE_EXERCISES } = require(join(out, "generate.js"));
const { stress, groupStress, CONDITION_AVOID, POOLS } = require(join(out, "pools.js"));
const { expandWeeks } = require(join(out, "weeks.js"));
const { nextLoad, attendance, easierVariants, readiness } = require(join(out, "adjust.js"));
const { e1rm, newRecords, warmupSets } = require(join(out, "records.js"));
const LIBRARY = JSON.parse(readFileSync(new URL("../src/lib/engine/library.json", import.meta.url), "utf8"));
rmSync(out, { recursive: true, force: true });

// Exercises that the seed files put in the database (same sources as scripts/gen-catalog-sql.mjs)
const seed = new URL("../supabase/seed/", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, seed), "utf8");
const names = (text) => text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|")[0].trim().toLowerCase());
const known = new Set([...names(read("exercises.txt")), ...names(read("catalog/exercises.txt"))]);
for (const f of readdirSync(new URL("rehab/", seed)).filter((f) => /^exercises-.*\.txt$/.test(f))) names(read(`rehab/${f}`)).forEach((n) => known.add(n));
for (const m of read("fedb.sql").matchAll(/^ {2}\('(?:[^']|'')*', '((?:[^']|'')*)'/gm)) known.add(m[1].replace(/''/g, "'").toLowerCase());

// Library variants: the rows of supabase/seed/variants/sql/variants-NN.sql
const variantsDir = new URL("variants/sql/", seed);
const inVariants = new Set();
for (const f of readdirSync(variantsDir).filter((f) => f.endsWith(".sql"))) {
  for (const r of JSON.parse(readFileSync(new URL(f, variantsDir), "utf8").split("$variants$")[1])) inVariants.add(r.e.toLowerCase());
}

const errors = [];
const checkStats = {};
const unsourced = new Set();
for (const n of ENGINE_EXERCISES) if (!known.has(n.toLowerCase())) errors.push(`Unknown exercise: ${n}`);
const curated = new Set(Object.values(POOLS).flatMap((l) => l.map((x) => x.name)));
const libByName = new Map();
for (const e of LIBRARY) {
  if (!inVariants.has(e.n.toLowerCase()) && !known.has(e.n.toLowerCase())) errors.push(`Library exercise not in the seed files: ${e.n}`);
  if (e.m && !curated.has(e.m)) errors.push(`Library model exercise is not in the engine's groups: ${e.m} (${e.n})`);
  for (const pool of e.p) if (!(pool in POOLS)) errors.push(`Unknown group ${pool} for ${e.n}`);
  libByName.set(e.n, e);
}
// Groups of each hand-picked exercise, so the least stress of its movement (pressing, pulling, held weights) counts too.
const groupsOf = new Map();
for (const [pool, list] of Object.entries(POOLS)) for (const x of list) { const g = groupsOf.get(x.name) ?? { pools: [], req: x.req.join(" ") }; g.pools.push(pool); groupsOf.set(x.name, g); }
const stressOf = (n, r) => {
  const lib = libByName.has(n) && !curated.has(n) ? libByName.get(n) : null;
  const g = lib ? { pools: lib.p, req: lib.r } : groupsOf.get(n);
  return Math.max(lib ? libraryStress(lib, r) : stress(n, r), g ? groupStress(g.pools, g.req, r) : 0);
};
const avoidedFor = (n, c) => (CONDITION_AVOID[c] ?? []).includes(n) || (libByName.get(n)?.m && (CONDITION_AVOID[c] ?? []).includes(libByName.get(n).m));
const FLAG_AVOID = { pregnancy: "JSF", postpartum: "J", heart: "J", osteoporosis: "JF" };

let s = 1;
const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rand() * a.length)];
const some = (a, p) => a.filter(() => rand() < p);
const regions = ["knee", "shoulder", "lowback", "neck", "hip", "ankle", "elbow", "wrist"];
const conditions = ["hypertension", "diabetes", "heart", "osteoporosis", "asthma", "pregnancy", "postpartum"];
const RUNS = 5000;
let fromLibrary = 0;
for (let i = 0; i < RUNS && errors.length < 20; i++) {
  const p = {
    goal: pick(["hyp", "str", "fat", "fit", "end", "pow", "ath", "mob", "health"]), level: pick(["b", "i", "a", "e", null]),
    days: 1 + Math.floor(rand() * 6), minutes: pick([20, 30, 45, 60, 75, 90, 120]), place: pick(["gym", "home", "outdoor"]),
    equipment: some(["barbell", "dumbbells", "bench", "kettlebell", "bands", "pullup", "dip", "machines", "cables", "cardio", "box", "medball", "ball", "trx", "rope", "wheel"], 0.3),
    injuries: some(regions, 0.15).map((region) => ({ region, status: pick(["active", "chronic", "healed"]), pain: Math.floor(rand() * 11), surgery: rand() < 0.2,
      weeks: pick([null, 2, 20]), moves: rand() < 0.3 ? some(["overhead", "press", "pull", "grip", "squat", "hinge", "impact", "flexion", "rotation"], 0.3) : [] })),
    focus: rand() < 0.3 ? some(["Γλουτοί", "Στήθος", "Πλάτη", "Ώμοι", "Δικέφαλα", "Κοιλιακοί"], 0.3) : [],
    sport: pick([null, null, "ποδόσφαιρο", "Τρέξιμο", "tennis", "κολύμβηση", "μπάσκετ"]),
    conditions: some(conditions, 0.1), age: pick([null, 12, 15, 25, 40, 65, 80]), sleep_hours: pick([null, 5, 8]), stress: pick([null, 2, 5]),
    job: pick([null, "sedentary"]), style: pick(["normal", "supersets", "circuit"]), parq_yes: rand() < 0.1,
  };
  // Half the runs with the tagged library (as the app runs it), half with the hand-picked groups only.
  const withLib = i % 2 === 0;
  const r = generate({ profile: p, ...(withLib ? { library: LIBRARY } : { catalog: known }), variant: i % 3, today: "2026-12-04" });
  const tag = JSON.stringify(p);
  for (const x of r.days.flatMap((d) => d.items)) {
    if (r.level === "b" && /\((?:[^)]*, )?(?:3-Second Eccentric|Paused|1½ Reps|Partial Range|Isometric Hold)\)\s*$/.test(x.ex)) errors.push(`Beginner got an intensity technique: ${x.ex}: ${tag}`);
    if (r.level === "b" && ["main", "sec", "acc", "iso"].includes(x.role) && x.sets > (x.role === "main" ? 4 : 3) + 1) errors.push(`Beginner got ${x.sets} sets of ${x.ex}: ${tag}`);
  }
  const weeks = expandWeeks(r);
  if (weeks.length !== r.weeks || !weeks.some((w) => w.phase === "deload") && r.weeks >= 6) errors.push(`Weeks: ${weeks.map((w) => w.phase)} for ${r.weeks} (${r.model}): ${tag}`);
  for (const w of weeks) for (const [di, d] of w.days.entries()) for (const [xi, x] of d.items.entries()) {
    const base = r.days[di].items[xi];
    if (x.ex !== base.ex && !(base.alt ?? []).includes(x.ex)) errors.push(`Week ${w.week} changed the exercise ${base.ex} to ${x.ex}: ${tag}`);
    if (x.ex !== base.ex && w.week <= 4) errors.push(`Week ${w.week} changed ${base.ex} before the 2nd block: ${tag}`);
    if (x.ex !== base.ex && ["main", "sec", "power", "plyo"].includes(x.role)) errors.push(`Main exercise ${base.ex} changed in week ${w.week}: ${tag}`);
    for (const inj of p.injuries) if (inj.status === "active" && x.ex !== base.ex && stressOf(x.ex, inj.region) >= (inj.moves?.length && inj.pain != null && inj.pain <= 3 ? 3 : 2)) errors.push(`Alternative ${x.ex} with an active ${inj.region} injury: ${tag}`);
    if (base.sets != null && (x.sets < 1 || x.sets > base.sets)) errors.push(`Week ${w.week} (${w.phase}): ${x.sets} sets of ${x.ex} (base ${base.sets}): ${tag}`);
    if (w.phase === "deload" && base.sets > 1 && ["main", "sec", "acc", "iso"].includes(x.role) && x.sets >= base.sets) errors.push(`Deload week ${w.week} kept ${x.sets} sets of ${x.ex}: ${tag}`);
    if (base.reps && !x.reps) errors.push(`Week ${w.week} lost the reps of ${x.ex}: ${tag}`);
  }
  for (const w of weeks) for (const d of w.days) {
    const ns = d.items.filter((x) => !["warm", "cond", "cool"].includes(x.role)).map((x) => x.ex);
    if (new Set(ns).size !== ns.length) errors.push(`Week ${w.week}: repeated exercise on "${d.title}": ${tag}`);
  }
  for (const c of r.checks ?? []) { const ck = c.status + " " + c.msg.k.slice(0, 30); checkStats[ck] = (checkStats[ck] ?? 0) + 1; if (/ασφάλειας/.test(c.msg.k) && c.status === "warn") errors.push(`Safety check failed: ${tag}`); }
  for (const msg of [...r.reasons, ...r.progression]) if (!msg.src?.length && !/^\{|^ηλικία/.test(msg.k)) unsourced.add(msg.k.slice(0, 60));
  if (r.days.length !== p.days) errors.push(`${r.days.length} days instead of ${p.days}: ${tag}`);
  for (const d of r.days) {
    const work = d.items.filter((x) => !["warm", "cond", "cool"].includes(x.role));
    if (work.length < 3) errors.push(`Only ${work.length} exercises on "${d.title}": ${tag}`);
    const ns = work.map((x) => x.ex);
    if (new Set(ns).size !== ns.length) errors.push(`Repeated exercise on "${d.title}": ${tag}`);
    // Every item, warm-up and cardio too, must spare an area with an active injury.
    for (const x of d.items) for (const inj of p.injuries) {
      const mild = inj.moves?.length && inj.pain != null && inj.pain <= 3 && inj.pain < 7;
      if (inj.status === "active" && stressOf(x.ex, inj.region) >= (mild ? 3 : 2)) errors.push(`${x.ex} with an active ${inj.region} injury: ${tag}`);
    }
    for (const x of work) {
      if (!curated.has(x.ex) && libByName.has(x.ex)) fromLibrary++;
      for (const c of p.conditions) {
        if (avoidedFor(x.ex, c)) errors.push(`${x.ex} with ${c}: ${tag}`);
        const f = libByName.get(x.ex)?.f ?? "";
        if (!curated.has(x.ex) && [...(FLAG_AVOID[c] ?? "")].some((k) => f.includes(k))) errors.push(`${x.ex} (flags ${f}) with ${c}: ${tag}`);
      }
    }
  }
}
// Automatic adjustment: fixed cases.
const S = (reps, kg, pain) => ({ date: "2026-12-01", sets: reps.map((n) => ({ reps: n, kg, secs: null })), pain });
const expect = (name, got, action, kg) => { if (got?.action !== action || (kg !== undefined && got?.kg !== kg)) errors.push(`nextLoad ${name}: ${JSON.stringify(got)}`); };
const rx = { sets: 3, reps: "8-12" };
expect("top of range", nextLoad(rx, [S([12, 12, 12], 60)]), "up", 61.5);
expect("top of range, light", nextLoad(rx, [S([12, 12, 12], 10)]), "up", 11);
expect("bodyweight", nextLoad(rx, [S([12, 12, 12], null)]), "reps");
expect("one set short", nextLoad(rx, [S([12, 12], 60)]), "hold", 60);
expect("in range", nextLoad(rx, [S([10, 9, 8], 60)]), "hold", 60);
expect("missed once", nextLoad(rx, [S([8, 7, 6], 60)]), "hold", 60);
expect("missed twice", nextLoad(rx, [S([8, 7, 6], 60), S([8, 7, 7], 60)]), "down", 57);
expect("missed after going up", nextLoad(rx, [S([8, 7, 6], 60), S([12, 12, 7], 70)]), "hold", 60);
expect("pain", nextLoad(rx, [S([], null, true)]), "pain");
if (nextLoad(rx, []) !== null) errors.push("nextLoad without logs");
if (nextLoad({ sets: 3, reps: null }, [S([10], 20)]) !== null) errors.push("nextLoad without reps");
if (attendance(4, ["2026-11-17", "2026-11-19", "2026-11-24"], "2026-12-04")?.v?.fits !== 2) errors.push(`attendance low: ${JSON.stringify(attendance(4, ["2026-11-17", "2026-11-19", "2026-11-24"], "2026-12-04"))}`);
if (attendance(3, ["2026-11-16", "2026-11-18", "2026-11-20", "2026-11-23", "2026-11-25"], "2026-12-04") !== null) errors.push("attendance ok");
for (const n of ["Back Squat", "Barbell Bench Press", "Deadlift"]) {
  const e = easierVariants(n);
  if (!e.length || e.includes(n)) errors.push(`easierVariants ${n}: ${e}`);
}
const libOnly = LIBRARY.find((e) => e.m && !curated.has(e.n));
if (!easierVariants(libOnly.n, 3, LIBRARY).length) errors.push(`easierVariants of a library exercise (${libOnly.n})`);

// Records and warm-ups (records.ts)
if (e1rm(100, 1) !== 100 || e1rm(100, 10) !== 133.5 || e1rm(100, 15) !== null || e1rm(null, 5) !== null) errors.push("e1rm");
const rec = (h) => newRecords(h).map((r) => `${r.kind}:${r.value}`).join(",");
if (rec([S([8, 8, 8], 62.5), S([10, 10, 10], 60)]) !== "kg:62.5") errors.push(`newRecords kg: ${rec([S([8, 8, 8], 62.5), S([10, 10, 10], 60)])}`);
if (rec([S([12, 10], 60), S([8, 8], 60)]) !== "e1rm:84") errors.push(`newRecords e1rm: ${rec([S([12, 10], 60), S([8, 8], 60)])}`);
if (rec([S([15, 12], null), S([12, 10], null)]) !== "reps:15") errors.push("newRecords reps");
if (rec([S([8, 8], 60)]) !== "" || rec([S([6, 6], 55), S([8, 8], 60)]) !== "") errors.push("newRecords none");
if (JSON.stringify(warmupSets(100)) !== '[{"kg":40,"reps":8},{"kg":60,"reps":5},{"kg":80,"reps":3}]') errors.push(`warmupSets 100: ${JSON.stringify(warmupSets(100))}`);
if (warmupSets(15).length || warmupSets(null).length || warmupSets(40).some((w) => w.kg >= 40)) errors.push("warmupSets light");

if (readiness({ sleep: 1, soreness: 1, energy: 3 }).level !== "low" || readiness({ sleep: 2, soreness: 1, energy: 1 }).level !== "low" || readiness({ sleep: 2, soreness: 2, energy: 2 }).level !== "normal" || readiness({ sleep: 3, soreness: 3, energy: 3 }).level !== "high") errors.push("readiness");

if (errors.length) {
  console.log(errors.slice(0, 20).join("\n"));
  process.exit(1);
}
if (unsourced.size) { console.log("Rules without a source:\n" + [...unsourced].join("\n")); process.exit(1); }
console.log("Week checks:", JSON.stringify(checkStats));
if (!fromLibrary) { console.log("The library was never used."); process.exit(1); }
console.log(`OK: ${ENGINE_EXERCISES.length} hand-picked and ${LIBRARY.length} library exercises exist, ${RUNS} random profiles passed (${fromLibrary} library exercises chosen).`);
