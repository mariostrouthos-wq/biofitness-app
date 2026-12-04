// Checks the program engine (src/lib/engine): every exercise it can write exists in the seed files,
// and thousands of random profiles give sensible days (3+ exercises, no repeats, health rules kept).
// Run: npm run engine:check
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = mkdtempSync(join(tmpdir(), "engine-"));
execFileSync("npx", ["tsc", "src/lib/engine/generate.ts", "--outDir", out, "--module", "commonjs", "--target", "es2022", "--strict", "--skipLibCheck", "--moduleResolution", "node"], { stdio: "inherit" });
const require = createRequire(import.meta.url);
const { generate, ENGINE_EXERCISES } = require(join(out, "generate.js"));
const { stress, CONDITION_AVOID } = require(join(out, "pools.js"));
rmSync(out, { recursive: true, force: true });

// Exercises that the seed files put in the database (same sources as scripts/gen-catalog-sql.mjs)
const seed = new URL("../supabase/seed/", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, seed), "utf8");
const names = (text) => text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|")[0].trim().toLowerCase());
const known = new Set([...names(read("exercises.txt")), ...names(read("catalog/exercises.txt"))]);
for (const f of readdirSync(new URL("rehab/", seed)).filter((f) => /^exercises-.*\.txt$/.test(f))) names(read(`rehab/${f}`)).forEach((n) => known.add(n));
for (const m of read("fedb.sql").matchAll(/^ {2}\('(?:[^']|'')*', '((?:[^']|'')*)'/gm)) known.add(m[1].replace(/''/g, "'").toLowerCase());

const errors = [];
for (const n of ENGINE_EXERCISES) if (!known.has(n.toLowerCase())) errors.push(`Unknown exercise: ${n}`);

let s = 1;
const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rand() * a.length)];
const some = (a, p) => a.filter(() => rand() < p);
const regions = ["knee", "shoulder", "lowback", "neck", "hip", "ankle", "elbow", "wrist"];
const conditions = ["hypertension", "diabetes", "heart", "osteoporosis", "asthma", "pregnancy", "postpartum"];
const RUNS = 5000;
for (let i = 0; i < RUNS && errors.length < 20; i++) {
  const p = {
    goal: pick(["hyp", "str", "fat", "fit", "end", "pow", "ath", "mob", "health"]), level: pick(["b", "i", "a", "e", null]),
    days: 1 + Math.floor(rand() * 6), minutes: pick([20, 30, 45, 60, 75, 90, 120]), place: pick(["gym", "home", "outdoor"]),
    equipment: some(["barbell", "dumbbells", "bench", "kettlebell", "bands", "pullup", "dip", "machines", "cables", "cardio", "box", "medball", "ball", "trx", "rope", "wheel"], 0.3),
    injuries: some(regions, 0.15).map((region) => ({ region, status: pick(["active", "chronic", "healed"]), pain: Math.floor(rand() * 11), surgery: rand() < 0.2 })),
    conditions: some(conditions, 0.1), age: pick([null, 12, 15, 25, 40, 65, 80]), sleep_hours: pick([null, 5, 8]), stress: pick([null, 2, 5]),
    job: pick([null, "sedentary"]), style: pick(["normal", "supersets", "circuit"]), parq_yes: rand() < 0.1,
  };
  const r = generate({ profile: p, catalog: known, variant: i % 3, today: "2026-12-04" });
  const tag = JSON.stringify(p);
  if (r.days.length !== p.days) errors.push(`${r.days.length} days instead of ${p.days}: ${tag}`);
  for (const d of r.days) {
    const work = d.items.filter((x) => !["warm", "cond", "cool"].includes(x.role));
    if (work.length < 3) errors.push(`Only ${work.length} exercises on "${d.title}": ${tag}`);
    const ns = work.map((x) => x.ex);
    if (new Set(ns).size !== ns.length) errors.push(`Repeated exercise on "${d.title}": ${tag}`);
    for (const x of work) {
      for (const inj of p.injuries) {
        if (inj.status === "active" && stress(x.ex, inj.region) >= 2) errors.push(`${x.ex} with an active ${inj.region} injury: ${tag}`);
      }
      for (const c of p.conditions) if ((CONDITION_AVOID[c] ?? []).includes(x.ex)) errors.push(`${x.ex} with ${c}: ${tag}`);
    }
  }
}
if (errors.length) {
  console.log(errors.slice(0, 20).join("\n"));
  process.exit(1);
}
console.log(`OK: ${ENGINE_EXERCISES.length} exercises exist, ${RUNS} random profiles passed.`);
