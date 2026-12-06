// Weekly meal plan: real foods in grams that hit each meal's protein, carbs and fat.
import { FOOD, FOODS, type Food, type MealKind, type Role } from "./foods";
import type { Macro, Settings, Targets } from "./calc";

export type Item = { id: string; g: number };
export type Meal = { kind: MealKind; tag: "pre" | "post" | null; items: Item[]; target: Macro; total: Macro };
export type Day = { day: number; train: boolean; meals: Meal[]; total: Macro; target: Macro };

/** Foods this client can eat. */
export function allowedFoods(s: Settings): Food[] {
  const no = new Set<string>(s.allergies);
  if (s.diet !== "omnivore") no.add("meat");
  if (s.diet === "vegetarian" || s.diet === "vegan") { no.add("fish"); no.add("shellfish"); }
  if (s.diet === "vegan") { no.add("dairy"); no.add("egg"); }
  if (s.fasting) { no.add("meat"); no.add("fish"); no.add("dairy"); no.add("egg"); }
  const dislikes = s.dislikes;
  return FOODS.filter((f) =>
    !f.flags.some((x) => no.has(x)) &&
    (s.budget > 1 || f.cost < 3) &&
    !(s.diet === "vegan" && f.id === "honey") &&
    !dislikes.some((d) => f.name.toLowerCase().includes(d) || f.id === d));
}

/** Meal order and size for 3–6 meals. Shares: [kcal-ish share for carbs/fat, protein share]. */
const LAYOUT: Record<number, MealKind[]> = {
  3: ["b", "m", "m"],
  4: ["b", "m", "s", "m"],
  5: ["b", "s", "m", "s", "m"],
  6: ["b", "s", "m", "s", "m", "s"],
};
const SHARE: Record<MealKind, { e: number; p: number }> = { b: { e: 1, p: 1 }, m: { e: 1.35, p: 1.2 }, s: { e: 0.55, p: 0.8 } };

/** Which meal is before / after training (by time of day). */
function trainSlots(kinds: MealKind[], time: Settings["train_time"]): [number, number] | null {
  const n = kinds.length;
  if (time === "varies") return null;
  if (time === "morning") return [0, 1];
  if (time === "midday") { const i = kinds.indexOf("m"); return [Math.max(i - 1, 0), i]; }
  return [n - 2, n - 1];
}

const add = (a: Macro, b: Macro): Macro => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f });
const zero = (): Macro => ({ kcal: 0, p: 0, c: 0, f: 0 });
export const macrosOf = (id: string, g: number): Macro & { fib: number } => {
  const f = FOOD[id];
  if (!f) return { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
  const k = g / 100;
  return { kcal: f.kcal * k, p: f.p * k, c: f.c * k, f: f.f * k, fib: f.fib * k };
};
const round = (m: Macro): Macro => ({ kcal: Math.round(m.kcal), p: Math.round(m.p), c: Math.round(m.c), f: Math.round(m.f) });

/** Grams of each food so the meal is as close as possible to the target (box-constrained least squares, in kcal). */
export function solve(foods: Food[], target: Macro, fixed: Macro = zero()): number[] {
  const W = [4, 4, 9];
  const t = [target.p - fixed.p, target.c - fixed.c, target.f - fixed.f];
  const A = foods.map((f) => [f.p / 100, f.c / 100, f.f / 100]);
  const x = foods.map((f) => (f.min + f.max) / 4);
  for (let it = 0; it < 200; it++) {
    for (let j = 0; j < foods.length; j++) {
      // residual without food j
      let num = 0, den = 0;
      for (let k = 0; k < 3; k++) {
        let r = t[k];
        for (let i = 0; i < foods.length; i++) if (i !== j) r -= A[i][k] * x[i];
        num += W[k] * W[k] * A[j][k] * r;
        den += W[k] * W[k] * A[j][k] * A[j][k];
      }
      const lo = foods[j].role === "fat" ? 0 : foods[j].min * 0.4;
      x[j] = den > 0 ? Math.min(Math.max(num / den, lo), foods[j].max) : lo;
    }
  }
  return x.map((g, j) => {
    const step = foods[j].step ?? (g >= 100 ? 10 : 5);
    return Math.round(g / step) * step;
  });
}

// Small deterministic random generator so the same seed gives the same week.
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

function pick(list: Food[], rand: () => number, avoid: Set<string>): Food | null {
  const fresh = list.filter((f) => !avoid.has(f.id));
  const from = fresh.length ? fresh : list;
  return from.length ? from[Math.floor(rand() * from.length)] : null;
}

function buildMeal(kind: MealKind, tag: Meal["tag"], target: Macro, foods: Food[], rand: () => number, used: Set<string>): Meal {
  const of = (role: Role | Role[]) => foods.filter((f) => f.meals.includes(kind) && ([] as Role[]).concat(role).includes(f.role));
  const chosen: Food[] = [];
  const fixed: Item[] = [];
  const protein = pick(of("protein"), rand, used);
  if (protein) chosen.push(protein);
  // Main meals: a starch; legumes already bring carbs, so a lighter starch (bread/pitta) or none.
  const carbRole: Role[] = kind === "m" ? ["carb"] : ["carb", "fruit"];
  let carbs = of(carbRole);
  if (tag === "pre") carbs = carbs.filter((f) => f.fib < 5) .length ? carbs.filter((f) => f.fib < 5) : carbs; // easy to digest before training
  const carb = pick(carbs, rand, used);
  if (carb) chosen.push(carb);
  const fat = pick(of("fat").filter((f) => !(tag === "pre" && f.f > 40)), rand, used);
  if (fat) chosen.push(fat);
  if (kind === "m") {
    const veg = pick(of("veg"), rand, used);
    if (veg) fixed.push({ id: veg.id, g: 200 });
  }
  if (kind === "b") {
    const fruit = pick(of("fruit").filter((f) => f.id !== "honey" && f.id !== carb?.id), rand, used);
    if (fruit) fixed.push({ id: fruit.id, g: fruit.id === "banana" ? 100 : 120 });
  }
  const fixedM = fixed.reduce((a, i) => add(a, macrosOf(i.id, i.g)), zero());
  let grams = solve(chosen, target, fixedM);
  // Still short (e.g. legumes, big eaters)? Add one more food for that nutrient and solve again.
  const sumOf = (k: "p" | "c" | "f", g: number[]) => chosen.reduce((a, f, i) => a + (f[k] * g[i]) / 100, fixedM[k]);
  const boosters: [ "p" | "c" | "f", (f: Food) => boolean ][] = [
    ["p", (f) => f.role === "protein" && (f.p * 4) / f.kcal > 0.6 && (f.meals.includes(kind) || ["yog0", "whites", "pea", "whey"].includes(f.id))],
    ["c", (f) => (f.role === "carb" || f.role === "fruit") && f.id !== "honey" && (f.meals.includes(kind) || f.id === "bread")],
    ["f", (f) => f.role === "fat" && f.meals.includes(kind)],
  ];
  for (const [k, ok] of [...boosters, ...boosters]) {
    if (sumOf(k, grams) >= target[k] * 0.88 || target[k] - sumOf(k, grams) < 6) continue;
    const extra = pick(foods.filter((f) => ok(f) && !chosen.includes(f) && !fixed.some((x) => x.id === f.id)), rand, used);
    if (extra) { chosen.push(extra); grams = solve(chosen, target, fixedM); }
  }
  const items = [...chosen.map((f, i) => ({ id: f.id, g: grams[i] })), ...fixed].filter((i) => i.g > 0);
  for (const i of items) used.add(i.id);
  const total = round(items.reduce((a, i) => add(a, macrosOf(i.id, i.g)), zero()));
  return { kind, tag, items, target: round(target), total };
}

/** Seven days (Monday first). */
export function buildWeek(s: Settings, t: Targets): Day[] {
  const foods = allowedFoods(s);
  const kinds = LAYOUT[s.meals] ?? LAYOUT[4];
  const slots = trainSlots(kinds, s.train_time);
  const rand = rng(s.seed * 7919 + 17);
  const days: Day[] = [];
  for (let d = 0; d < 7; d++) {
    const train = s.train_days.includes(d);
    const dayT = train ? t.train : t.rest;
    // Per-meal weights; around training: more carbs, less fat before; more protein and carbs after.
    const wE = kinds.map((k) => SHARE[k].e), wP = kinds.map((k) => SHARE[k].p);
    const wC = [...wE], wF = [...wE];
    if (train && slots && !s.health.diabetes) {
      const [pre, post] = slots;
      wC[pre] *= 1.3; wF[pre] *= 0.5;
      wC[post] *= 1.3; wP[post] *= 1.25; wF[post] *= 0.8;
    }
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    const used = new Set<string>();
    const meals = kinds.map((k, i) => {
      const target: Macro = {
        p: (dayT.p * wP[i]) / sum(wP), c: (dayT.c * wC[i]) / sum(wC), f: (dayT.f * wF[i]) / sum(wF), kcal: 0,
      };
      target.kcal = target.p * 4 + target.c * 4 + target.f * 9;
      const tag = train && slots ? (i === slots[0] && slots[0] !== slots[1] ? "pre" : i === slots[1] ? "post" : null) : null;
      return buildMeal(k, tag, target, foods, rand, used);
    });
    days.push({ day: d, train, meals, total: meals.reduce((a, m) => add(a, m.total), zero()), target: dayT });
  }
  return days;
}

/** Swaps: other foods of the same kind, in the amount that gives the same main nutrient. */
export function swapsFor(item: Item, kind: MealKind, s: Settings, n = 3) {
  const f = FOOD[item.id];
  if (!f) return [];
  const key = f.role === "protein" ? "p" : f.role === "fat" ? "f" : f.role === "veg" ? "kcal" : "c";
  const amount = (f[key] * item.g) / 100;
  return allowedFoods(s)
    .filter((o) => o.id !== f.id && o.role === f.role && (o.meals.includes(kind) || f.role === "veg"))
    .map((o) => {
      const step = o.step ?? 5;
      const g = Math.round(Math.min(Math.max((amount / (o[key] || 1)) * 100, o.min), o.max * 1.5) / step) * step;
      return { id: o.id, g, kcal: Math.round((o.kcal * g) / 100) };
    })
    .sort((a, b) => Math.abs(a.kcal - (f.kcal * item.g) / 100) - Math.abs(b.kcal - (f.kcal * item.g) / 100))
    .slice(0, n);
}

/** Weekly shopping list (raw weights where cooking changes the weight). */
export function shoppingList(week: Day[]) {
  const total = new Map<string, number>();
  for (const d of week) for (const m of d.meals) for (const i of m.items) total.set(i.id, (total.get(i.id) ?? 0) + i.g);
  return [...total.entries()]
    .map(([id, g]) => {
      const f = FOOD[id];
      const raw = Math.round((g * (f.raw ?? 1)) / 10) * 10;
      return { id, role: f.role, g: raw, cooked: f.raw != null && f.raw !== 1, units: f.unit ? Math.ceil(g / f.unit.g) : null, unit: f.unit?.name ?? null };
    })
    .sort((a, b) => a.role.localeCompare(b.role) || b.g - a.g);
}
