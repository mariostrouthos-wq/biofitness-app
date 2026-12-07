// Checks the nutrition planner (src/lib/nutrition): thousands of random clients give safe targets
// (floor, ranges, health rules) and weekly meal plans close to the targets with only allowed foods.
// Run: npm run nutrition:check
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = mkdtempSync(join(tmpdir(), "nutrition-"));
execFileSync("npx", ["tsc", "src/lib/nutrition/index.ts", "--outDir", out, "--module", "commonjs", "--target", "es2022", "--strict", "--skipLibCheck", "--moduleResolution", "node"], { stdio: "inherit" });
const require = createRequire(import.meta.url);
const N = require(join(out, "index.js"));
rmSync(out, { recursive: true, force: true });

let fails = 0;
const fail = (msg, s) => { if (fails++ < 15) console.log("FAIL:", msg, JSON.stringify(s)); };
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const worst = { kcal: 0, p: 0 };
let meals = 0, near = 0;
for (let i = 0; i < 3000; i++) {
  const sex = pick(["m", "f"]);
  const raw = {
    sex, age: 14 + Math.floor(rnd() * 70), height_cm: 150 + rnd() * 45, weight_kg: 45 + rnd() * 90,
    body_fat: rnd() < 0.3 ? 8 + rnd() * 35 : null, activity: pick([1, 2, 3, 4]), sessions: Math.floor(rnd() * 7), minutes: pick([30, 45, 60, 90, 120]),
    train_type: pick(["strength", "mixed", "endurance"]), sport: rnd() < 0.8 ? pick(N.SPORTS).id : undefined,
    extra: rnd() < 0.3 ? [{ sport: pick(N.SPORTS).id, sessions: 1 + Math.floor(rnd() * 3), minutes: pick([30, 60, 90]) }] : [], train_days: [0, 2, 4, 5].filter(() => rnd() < 0.6), train_time: pick(["morning", "midday", "evening", "varies"]),
    goal: pick(["lose", "maintain", "gain", "recomp"]), pace: pick(["slow", "normal", "fast"]),
    custom_kcal: rnd() < 0.15 ? 900 + rnd() * 3500 : null, protein_gkg: rnd() < 0.2 ? 1 + rnd() * 2 : null, fat_pct: rnd() < 0.2 ? 18 + rnd() * 25 : null,
    meals: 3 + Math.floor(rnd() * 4), diet: pick(["omnivore", "omnivore", "pescatarian", "vegetarian", "vegan"]), fasting: rnd() < 0.1,
    allergies: ["gluten", "dairy", "egg", "nuts", "fish"].filter(() => rnd() < 0.12), budget: pick([1, 2, 3]),
    health: { pregnant: sex === "f" && rnd() < 0.05, diabetes: rnd() < 0.05, kidney: rnd() < 0.03, hypertension: rnd() < 0.05, ed_history: rnd() < 0.02 },
    seed: Math.floor(rnd() * 1000) + 1,
  };
  const s = N.sanitizeSettings(raw);
  const t = N.calcTargets(s);
  if (!t) { fail("no targets", s); continue; }
  const floor = s.sex === "f" ? 1200 : 1500;
  if (t.kcal < floor - 5) fail(`kcal ${t.kcal} under floor`, s);
  if (t.c < 0 || t.f < 0 || t.p < 0) fail("negative macro", { t, s });
  if (Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) > 15) fail("macros do not add up", t);
  if (s.health.kidney && t.pPerKg > 0.85) fail("kidney protein", t);
  if ((s.health.pregnant || s.age < 18) && t.kcal < t.tdee - 30 && s.custom_kcal == null) fail("deficit for pregnant/minor", { t, s });
  if ((s.health.ed_history || s.health.kidney) && !t.blocked) fail("ED not blocked", s);
  if (s.goal === "lose" && s.custom_kcal == null && t.kcal < t.tdee * 0.74 && t.kcal > t.floor + 5) fail("deficit > 25%", t);
  const wk = Math.abs((t.train.c * s.train_days.length + t.rest.c * (7 - s.train_days.length)) / 7 - t.c);
  if (wk > 2) fail("carb cycling changes weekly carbs", t);

  if (!N.SPORT[s.sport] || s.train_type !== N.SPORT[s.sport].kind) fail("sport not valid", s);
  if (s.train_days.length && s.sessions !== s.train_days.length) fail("sessions differ from training days", s);
  if (t.exercise < 0 || t.exercise > t.bmr * 1.5) fail(`training energy ${t.exercise} out of range`, s);

  if (t.blocked) continue;
  const allowed = new Set(N.allowedFoods(s).map((f) => f.id));
  const week = N.buildWeek(s, t);
  for (const d of week) {
    for (const m of d.meals) for (const it of m.items) if (!allowed.has(it.id)) fail(`food ${it.id} not allowed`, s);
    const e = Math.abs(d.total.kcal - d.target.kcal) / d.target.kcal;
    // Protein: not more than 15% short; a little over is fine (not with kidney disease).
    const over = (d.total.p - d.target.p) / d.target.p, ep = over < 0 ? -over : over > (s.health.kidney ? 0.15 : 0.3) ? over : 0;
    worst.kcal = Math.max(worst.kcal, e); worst.p = Math.max(worst.p, ep);
    meals++; if (e <= 0.1 && ep <= 0.15) near++; else if (process.env.DEBUG && rnd() < 0.01) console.log("far", (e*100).toFixed(0), (ep*100).toFixed(0), JSON.stringify(d.target), JSON.stringify(d.total), s.diet, s.meals, s.health.kidney ? "kidney" : "", d.meals.map((m) => m.items.map((i) => i.id + ":" + i.g).join(",")).join(" | "));
  }
  N.shoppingList(week);
}
const share = near / meals;
console.log(`Days within 10% kcal and protein -15%/+30%: ${(share * 100).toFixed(1)}% (worst kcal ${(worst.kcal * 100).toFixed(0)}%, protein ${(worst.p * 100).toFixed(0)}%)`);
if (share < 0.9) fail("too many days far from target", { share });

// 2-week check
const s = N.sanitizeSettings({ sex: "m", age: 30, height_cm: 180, weight_kg: 90, goal: "lose" });
const flat = [0, 4, 8, 12, 16].map((d) => ({ on: `2026-11-${String(10 + d).padStart(2, "0")}`, kg: 90 }));
const c = N.checkProgress(s, flat, "2026-11-10", "2026-11-27");
if (!(c.change < 0)) fail("stalled weight loss should lower calories", c);
const ok = [0, 4, 8, 12, 16].map((d) => ({ on: `2026-11-${String(10 + d).padStart(2, "0")}`, kg: 90 - d * 0.0964 }));
if (N.checkProgress(s, ok, "2026-11-10", "2026-11-27").change !== 0) fail("on-track should not change", ok);

// Every sport has Greek and English names and a Compendium MET value.
for (const x of N.SPORTS) if (!x.el || !x.en || !(x.met >= 1.5 && x.met <= 20) || !N.SPORT_GROUPS.some((g) => g.id === x.group)) fail("bad sport", x);
if (new Set(N.SPORTS.map((x) => x.id)).size !== N.SPORTS.length) fail("duplicate sport id", {});
// The 2-week check expects exactly the weight change the plan's calories give.
for (const goal of ["lose", "gain", "recomp"]) for (const pace of ["slow", "normal", "fast"]) {
  const g = N.sanitizeSettings({ sex: "f", age: 40, height_cm: 165, weight_kg: 75, goal, pace });
  const t = N.calcTargets(g);
  const want = ((Math.max(t.goalKcal, t.floor) - t.tdee) * 7) / 7700;
  if (Math.abs(N.expectedWeekly(g) - want) > 0.01) fail("2-week check expects another pace than the calories", { goal, pace });
}
// Older saved plans (type only, no sport) still work.
if (N.sanitizeSettings({ train_type: "endurance" }).sport !== "jogging") fail("old plan without sport", {});
console.log(`${N.SPORTS.length} sports in ${N.SPORT_GROUPS.length} groups.`);

if (fails) { console.log(`${fails} problem(s).`); process.exit(1); }
console.log("OK: nutrition planner checks passed.");
