// Every 2 weeks: compare the real weight trend with the expected one and correct calories.
import { calcTargets, type Settings } from "./calc";

export type Weigh = { on: string; kg: number };
export type Check = {
  due: boolean;
  enough: boolean;
  weeklyKg: number | null;
  expectedKg: number;
  change: number; // kcal/day to add (negative = eat less)
  reason: string;
};

const DAY = 86400000;

/** Slope of weight over time (kg/week) by least squares. */
export function trend(points: Weigh[]): number | null {
  if (points.length < 3) return null;
  const xs = points.map((p) => Date.parse(p.on) / DAY), ys = points.map((p) => p.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  if (den === 0) return null;
  return (num / den) * 7;
}

/**
 * Expected weight change per week from the plan itself: (goal calories − TDEE) × 7 / 7,700.
 * Before, losing used the pace without the 25 % cap and the calorie floor, and gaining used a different
 * pace than the calorie surplus, so the check could ask for changes when the client was on track.
 */
export function expectedWeekly(s: Settings) {
  if (s.goal === "maintain") return 0;
  const t = calcTargets({ ...s, custom_kcal: null });
  if (!t) return 0;
  return ((Math.max(t.goalKcal, t.floor) - t.tdee) * 7) / 7700;
}

/** `since` = date of the last calorie change (yyyy-mm-dd). Uses weigh-ins of the last 3 weeks. */
export function checkProgress(s: Settings, weighs: Weigh[], since: string | null, today: string): Check {
  const expectedKg = Math.round(expectedWeekly(s) * 100) / 100;
  const days = since ? (Date.parse(today) - Date.parse(since)) / DAY : 99;
  const from = Date.parse(today) - 21 * DAY;
  const recent = weighs.filter((w) => Date.parse(w.on) >= from).sort((a, b) => a.on.localeCompare(b.on));
  const span = recent.length ? (Date.parse(recent[recent.length - 1].on) - Date.parse(recent[0].on)) / DAY : 0;
  const enough = recent.length >= 3 && span >= 10;
  const weeklyKg = enough ? trend(recent) : null;
  const due = days >= 14;
  if (!enough || weeklyKg == null) return { due, enough: false, weeklyKg: null, expectedKg, change: 0, reason: "Weigh yourself at least once a week (same time, morning, after the toilet) for 2 weeks." };
  const w = s.weight_kg ?? 70;
  const diff = weeklyKg - expectedKg; // kg/week too high (+) or too low (−)
  // Small differences are normal water changes: act only above 0.15% of body weight per week.
  if (Math.abs(diff) < 0.0015 * w) return { due, enough, weeklyKg, expectedKg, change: 0, reason: "You are on track. No change needed." };
  // 7,700 kcal ≈ 1 kg body mass; correct half of the gap (bodies adapt), max 250 kcal per step.
  const raw = (-diff * 7700) / 7 / 2;
  const change = Math.round(Math.max(-250, Math.min(250, raw)) / 10) * 10;
  return { due, enough, weeklyKg, expectedKg, change, reason: change < 0 ? "Weight is going down slower (or up faster) than planned." : "Weight is going down faster (or up slower) than planned." };
}
