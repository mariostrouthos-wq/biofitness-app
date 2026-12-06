// Automatic adjustment from what the member logged: next load per exercise, attendance, easier variants after pain.
// Pure functions: the apps read the logs and show the suggestions.
import { POOLS, type PoolItem } from "./pools";
import type { LibraryEntry, Msg } from "./types";
import { e1rm } from "./records";

export type SetLog = { reps: number | null; kg: number | null; secs: number | null };
/** One session of one exercise. pain = the member reported pain in it. */
export type SessionLog = { date: string; sets: SetLog[]; pain?: boolean };
export type Action = "up" | "reps" | "hold" | "down" | "pain";
export type Suggestion = { action: Action; kg: number | null; msg: Msg };

const range = (reps: string | null) => {
  const m = reps?.match(/^(\d+)(?:-(\d+))?/);
  return m ? { lo: +m[1], hi: +(m[2] ?? m[1]) } : null;
};
/** Rounded to 0.5 kg. */
const round = (kg: number) => Math.round(kg * 2) / 2;
const topKg = (s: SessionLog) => Math.max(0, ...s.sets.map((x) => x.kg ?? 0));

/**
 * What to do next time, from the prescription and the sessions of the exercise (newest first).
 * All sets at the top of the range → +2.5% (at least +1 kg). Below the range in the last two sessions → −5%.
 * Pain last time → easier variant. Null when there is nothing to go on (no logs, timed exercise).
 */
export function nextLoad(rx: { sets: number | null; reps: string | null }, history: SessionLog[]): Suggestion | null {
  const last = history[0];
  if (!last) return null;
  const kg = topKg(last) || null;
  if (last.pain) return { action: "pain", kg, msg: { k: "Ανέφερε πόνο την τελευταία φορά: ελαφρύτερα ή ευκολότερη παραλλαγή, και ενημερώστε τον προπονητή." } };
  const r = range(rx.reps);
  const work = last.sets.filter((x) => x.reps != null);
  if (!r || !work.length) return null;
  const planned = rx.sets ?? work.length;
  const below = (s: SessionLog) => s.sets.some((x) => x.reps != null && x.reps < r.lo);
  if (work.length >= planned && work.every((x) => x.reps! >= r.hi)) {
    if (!kg) return { action: "reps", kg: null, msg: { k: "Όλα τα σετ στο πάνω όριο: δυσκολότερη παραλλαγή ή πιο αργό tempo." } };
    const next = Math.max(round(kg * 1.025), kg + 1);
    return { action: "up", kg: next, msg: { k: "Όλα τα σετ στο πάνω όριο: ανεβείτε στα {kg} kg.", v: { kg: next } } };
  }
  if (below(last)) {
    const prev = history[1];
    if (kg && prev && below(prev) && topKg(prev) <= kg) {
      const next = round(kg * 0.95);
      return { action: "down", kg: next, msg: { k: "Κάτω από τις επαναλήψεις στόχο δύο φορές: κατεβείτε στα {kg} kg.", v: { kg: next } } };
    }
    return { action: "hold", kg, msg: kg ? { k: "Μείνετε στα {kg} kg μέχρι να βγαίνουν όλες οι επαναλήψεις.", v: { kg } } : { k: "Μείνετε στην ίδια δυσκολία μέχρι να βγαίνουν όλες οι επαναλήψεις." } };
  }
  return { action: "hold", kg, msg: kg ? { k: "Ίδιο βάρος ({kg} kg), +1 επανάληψη ανά σετ.", v: { kg } } : { k: "+1 επανάληψη ανά σετ." } };
}

/**
 * Attendance over the last two full weeks against the days the program asks for. sessionDates are yyyy-mm-dd,
 * today too. Returns a message when the member did under 60% of them (then a program with fewer days fits better).
 */
export function attendance(daysPerWeek: number, sessionDates: string[], today: string): Msg | null {
  if (daysPerWeek < 2) return null;
  const d = new Date(today + "T00:00:00Z");
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const from = new Date(monday);
  from.setUTCDate(monday.getUTCDate() - 14);
  const [a, b] = [from.toISOString().slice(0, 10), monday.toISOString().slice(0, 10)];
  const done = new Set(sessionDates.filter((x) => x >= a && x < b)).size;
  const planned = daysPerWeek * 2;
  if (done >= planned * 0.6) return null;
  const fits = Math.max(Math.round(done / 2), 1);
  return { k: "Τις 2 τελευταίες εβδομάδες έκανε {done} από τις {planned} προπονήσεις. Ταιριάζει καλύτερα πρόγραμμα με {fits} ημέρες την εβδομάδα.", v: { done, planned, fits: Math.min(fits, daysPerWeek - 1) } };
}

/**
 * Up to n easier exercises from the same movement groups (same or lower level, in order of preference).
 * A library exercise that is not in the groups uses its model exercise.
 */
export function easierVariants(exercise: string, n = 3, library: readonly LibraryEntry[] = []): string[] {
  const inPools = (x: string) => (Object.values(POOLS) as PoolItem[][]).some((l) => l.some((y) => y.name === x));
  const model = inPools(exercise) ? undefined : library.find((e) => e.n.toLowerCase() === exercise.toLowerCase())?.m;
  const name = model ?? exercise;
  const out: string[] = [];
  for (const list of Object.values(POOLS) as PoolItem[][]) {
    const me = list.find((x) => x.name === name);
    if (!me) continue;
    for (const x of list) if (x.name !== exercise && x.lvl <= me.lvl && !out.includes(x.name)) out.push(x.name);
  }
  // Lower level first, then the groups' own order.
  const lvl = (x: string) => Math.min(...(Object.values(POOLS) as PoolItem[][]).flatMap((l) => l.filter((y) => y.name === x).map((y) => y.lvl)));
  return out.map((x, i) => ({ x, i, l: lvl(x) })).sort((a, b) => a.l - b.l || a.i - b.i).slice(0, n).map((y) => y.x);
}

/**
 * Working weight from a strength test, for a prescription like "8-12" with "RIR 2-3".
 * Conservative: the top of the rep range plus the most reps in reserve (kg = e1RM / (1 + (reps + RIR) / 30)).
 * Rounded to 2.5 kg above 20 kg, else to 1 kg. Null when the test or the prescription gives nothing to go on.
 */
export function loadFromTest(test: { kg: number; reps: number }, reps: string | null, load: string | null): number | null {
  const max = e1rm(test.kg, test.reps);
  const r = range(reps);
  if (!max || !r || r.hi > 20) return null;
  const rir = load?.match(/RIR\s*(\d+)(?:-(\d+))?/);
  const reserve = rir ? +(rir[2] ?? rir[1]) : 2;
  const kg = max / (1 + (r.hi + reserve) / 30);
  const step = kg > 20 ? 2.5 : 1;
  const out = Math.round(kg / step) * step;
  return out > 0 ? out : null;
}

/**
 * Exercises the member may swap to, from the same movement groups: easier first.
 * hard/pain: only the same level or easier. Otherwise up to one level harder too.
 */
export function swapOptions(exercise: string, reason: string, library: readonly LibraryEntry[] = [], n = 5): string[] {
  const lists = Object.values(POOLS) as PoolItem[][];
  const inPools = (x: string) => lists.some((l) => l.some((y) => y.name === x));
  const name = inPools(exercise) ? exercise : library.find((e) => e.n.toLowerCase() === exercise.toLowerCase())?.m ?? exercise;
  const easier = reason === "hard" || reason === "pain";
  const mine = lists.flatMap((l) => l.filter((x) => x.name === name).map((x) => x.lvl));
  const lvl = mine.length ? Math.min(...mine) : 1;
  // After pain or "too hard" a candidate counts at its highest level in any group (the cautious reading).
  const top = (x: string) => Math.max(...lists.flatMap((l) => l.filter((y) => y.name === x).map((y) => y.lvl)));
  const found = new Map<string, number>();
  for (const list of lists) {
    if (!list.some((x) => x.name === name)) continue;
    list.forEach((x, i) => {
      if (x.name === exercise || (x.name === name && name !== exercise)) return;
      if ((easier ? top(x.name) : x.lvl) > lvl + (easier ? 0 : 1)) return;
      // Easier first after pain or "too hard"; otherwise the closest level first.
      const rank = (easier ? x.lvl - lvl : Math.abs(x.lvl - lvl)) * 100 + i;
      found.set(x.name, Math.min(found.get(x.name) ?? Infinity, rank));
    });
  }
  // The model exercise itself is a good option when swapping a library variant.
  if (name !== exercise && inPools(name)) found.set(name, -1000);
  return [...found.entries()].sort((a, b) => a[1] - b[1]).slice(0, n).map(([x]) => x);
}

export type Learned = {
  /** Exercises the member swapped away from, with the reason ("pain", "dislike", ...). */
  swappedFrom?: { name: string; reason: string }[];
  /** Exercises the member chose instead. */
  swappedTo?: string[];
  /** Exercises where the member reported pain. */
  pain?: string[];
  /** Exercises where the member missed the target reps twice in a row. */
  stalled?: string[];
  /** The gym's own preferences (coach settings), −3…3. */
  gym?: Record<string, number>;
  /** Preferences already in the profile (they win last). */
  own?: Record<string, number>;
};

/**
 * Preferences for the next program, learned from what the member did: swapped away (−2, −3 after pain),
 * chosen instead (+1), pain (−2), stalled (−1), plus the gym's settings. Clamped to −3…3.
 * The engine's score() uses them (Profile.prefs) without ever overriding the safety rules.
 */
export function learnPrefs(x: Learned): { prefs: Record<string, number>; msgs: Msg[] } {
  const score = new Map<string, number>();
  const add = (name: string, v: number) => score.set(name, (score.get(name) ?? 0) + v);
  for (const [k, v] of Object.entries(x.gym ?? {})) add(k, v);
  for (const s of x.swappedFrom ?? []) add(s.name, s.reason === "pain" ? -3 : -2);
  for (const n of x.swappedTo ?? []) add(n, 1);
  for (const n of new Set(x.pain ?? [])) add(n, -2);
  for (const n of new Set(x.stalled ?? [])) add(n, -1);
  for (const [k, v] of Object.entries(x.own ?? {})) score.set(k, v);
  const prefs: Record<string, number> = {};
  for (const [k, v] of score) if (v) prefs[k] = Math.max(-3, Math.min(3, v));
  const msgs: Msg[] = [];
  const avoided = [...new Set([...(x.swappedFrom ?? []).map((s) => s.name), ...(x.pain ?? [])])].filter((n) => (prefs[n] ?? 0) < 0);
  const liked = [...new Set(x.swappedTo ?? [])].filter((n) => (prefs[n] ?? 0) > 0);
  if (avoided.length) msgs.push({ k: "Από τα αποτελέσματα του μέλους: λιγότερο {list} (αλλαγή ή πόνος).", exList: { list: avoided.slice(0, 6) } });
  if (liked.length) msgs.push({ k: "Από τις επιλογές του μέλους: προτίμηση σε {list}.", exList: { list: liked.slice(0, 6) } });
  if (x.stalled?.length) msgs.push({ k: "Στασιμότητα σε {list}: προτιμάται άλλη παραλλαγή.", exList: { list: [...new Set(x.stalled)].slice(0, 6) } });
  return { prefs, msgs };
}

/** How the member feels before the workout: 1 = bad, 2 = so-so, 3 = good. */
export type Readiness = { sleep: number; soreness: number; energy: number };
export type ReadinessPlan = { level: "low" | "normal" | "high"; setsDelta: number; kgFactor: number; msg: Msg };

/**
 * Today's adjustment from a quick check before the workout (autoregulation, RIR/RPE based).
 * Low (two or more answers bad): one set less per exercise and about 10% less weight.
 * High (all good): the plan as written, with one more rep on the last set if it goes well.
 */
export function readiness(r: Readiness): ReadinessPlan {
  const v = [r.sleep, r.soreness, r.energy].map((x) => Math.min(Math.max(Math.round(x) || 2, 1), 3));
  const bad = v.filter((x) => x === 1).length, sum = v.reduce((a, b) => a + b, 0);
  if (bad >= 2 || sum <= 4) {
    return { level: "low", setsDelta: -1, kgFactor: 0.9, msg: { k: "Δύσκολη μέρα: ένα σετ λιγότερο σε κάθε άσκηση και περίπου 10% λιγότερο βάρος. Η προπόνηση μετράει κι έτσι.", src: ["helms2016"] } };
  }
  if (sum === 9) return { level: "high", setsDelta: 0, kgFactor: 1, msg: { k: "Νιώθετε καλά: κάντε το πρόγραμμα όπως είναι· αν το τελευταίο σετ βγαίνει άνετα, +1 επανάληψη.", src: ["helms2016"] } };
  return { level: "normal", setsDelta: 0, kgFactor: 1, msg: { k: "Κανονική μέρα: το πρόγραμμα όπως είναι.", src: ["helms2016"] } };
}
