// Weekly visits, streak and badges for the client app (pure functions, dates as yyyy-mm-dd).

/** Monday of the week of `day`. */
export function mondayOf(day: string) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const shift = (day: string, days: number) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The 7 days (Mon..Sun) of the current week, each with whether the member trained or checked in. */
export function weekDays(visits: Set<string>, today: string) {
  const mon = mondayOf(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = shift(mon, i);
    return { day, visited: visits.has(day), isToday: day === today, future: day > today };
  });
}

/** Number of visit days per week (key = Monday). */
function perWeek(visits: Set<string>) {
  const weeks = new Map<string, number>();
  for (const d of visits) weeks.set(mondayOf(d), (weeks.get(mondayOf(d)) ?? 0) + 1);
  return weeks;
}

/**
 * Weeks in a row that reached the weekly goal. The current week counts once it is reached;
 * until then the streak is kept from last week (the week is not over yet).
 */
export function weekStreak(visits: Set<string>, today: string, goal: number) {
  const weeks = perWeek(visits);
  let mon = mondayOf(today);
  let n = 0;
  if ((weeks.get(mon) ?? 0) >= goal) n++;
  for (;;) {
    mon = shift(mon, -7);
    if ((weeks.get(mon) ?? 0) >= goal) n++;
    else break;
  }
  return n;
}

/** Longest run of weeks in a row that reached the goal. */
export function bestStreak(visits: Set<string>, goal: number) {
  const ok = [...perWeek(visits).entries()].filter(([, n]) => n >= goal).map(([w]) => w).sort();
  let best = 0, run = 0, prev = "";
  for (const w of ok) {
    run = prev && shift(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return best;
}

export type Badge = { id: string; icon: string; label: string; vars?: Record<string, number>; earned: boolean; progress: number };

/** Milestones: workouts logged, weeks in a row, months as a member. Labels are Greek keys for t(). */
export function badges({ workouts, visits = 0, best, monthsMember }: { workouts: number; visits?: number; best: number; monthsMember: number }): Badge[] {
  const rows: [id: string, icon: string, label: string, have: number, need: number][] = [
    ["w1", "🎯", "Πρώτη προπόνηση", workouts, 1],
    ["v10", "🚪", "{n} επισκέψεις", visits, 10],
    ["w10", "💪", "{n} προπονήσεις", workouts, 10],
    ["w25", "🏅", "{n} προπονήσεις", workouts, 25],
    ["w50", "🥈", "{n} προπονήσεις", workouts, 50],
    ["w100", "🥇", "{n} προπονήσεις", workouts, 100],
    ["s4", "🔥", "{n} εβδομάδες στη σειρά", best, 4],
    ["s12", "⚡", "{n} εβδομάδες στη σειρά", best, 12],
    ["m3", "🗓️", "{n} μήνες μέλος", monthsMember, 3],
    ["m12", "👑", "{n} μήνες μέλος", monthsMember, 12],
  ];
  return rows.map(([id, icon, label, have, need]) => ({ id, icon, label, vars: { n: need }, earned: have >= need, progress: Math.min(have / need, 1) }));
}

/** Whole months between two days. */
export function monthsBetween(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}
