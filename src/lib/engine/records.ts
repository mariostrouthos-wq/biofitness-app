// Records and warm-ups from what the member logged. Pure functions, shared with Anatomy 3D through the bundle.
import type { Msg } from "./types";
import type { SessionLog, SetLog } from "./adjust";

/** Estimated one-rep max (Epley), rounded to 0.5 kg. Null for sets without kg or reps, or over 12 reps (too far to guess). */
export function e1rm(kg: number | null, reps: number | null): number | null {
  if (!kg || !reps || reps < 1 || reps > 12) return null;
  const v = reps === 1 ? kg : kg * (1 + reps / 30);
  return Math.round(v * 2) / 2;
}

/** The best estimated max of a session (null when no set qualifies). */
export function sessionE1rm(sets: SetLog[]): number | null {
  const v = sets.map((s) => e1rm(s.kg, s.reps)).filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
}

export type NewRecord = { kind: "kg" | "e1rm" | "reps"; value: number; before: number | null };

/**
 * The records the newest session (history[0]) set against all the older ones: heaviest kg,
 * best estimated max, most reps in one set at a bodyweight exercise. Empty for a first session.
 */
export function newRecords(history: SessionLog[]): NewRecord[] {
  const [last, ...older] = history;
  if (!last || !older.length) return [];
  const out: NewRecord[] = [];
  const maxOf = (list: SessionLog[], f: (s: SetLog) => number | null) => {
    const v = list.flatMap((x) => x.sets.map(f)).filter((n): n is number => n != null && n > 0);
    return v.length ? Math.max(...v) : null;
  };
  const kg = maxOf([last], (s) => s.kg), kgBefore = maxOf(older, (s) => s.kg);
  if (kg && kgBefore && kg > kgBefore) out.push({ kind: "kg", value: kg, before: kgBefore });
  const est = sessionE1rm(last.sets), estBefore = maxOf(older, (s) => e1rm(s.kg, s.reps));
  if (!out.length && est && estBefore && est > estBefore) out.push({ kind: "e1rm", value: est, before: estBefore });
  if (!kg) {
    const reps = maxOf([last], (s) => (s.kg ? null : s.reps)), repsBefore = maxOf(older, (s) => (s.kg ? null : s.reps));
    if (reps && repsBefore && reps > repsBefore) out.push({ kind: "reps", value: reps, before: repsBefore });
  }
  return out;
}

/** Text of a record, e.g. Νέο ρεκόρ: 62.5 kg (πριν 60 kg). */
export function recordMsg(r: NewRecord): Msg {
  if (r.kind === "kg") return { k: "Νέο ρεκόρ: {value} kg (πριν {before} kg)", v: { value: r.value, before: r.before ?? 0 } };
  if (r.kind === "e1rm") return { k: "Νέο ρεκόρ δύναμης: εκτιμώμενο μέγιστο {value} kg (πριν {before} kg)", v: { value: r.value, before: r.before ?? 0 } };
  return { k: "Νέο ρεκόρ: {value} επαναλήψεις (πριν {before})", v: { value: r.value, before: r.before ?? 0 } };
}

export type WarmupSet = { kg: number; reps: number };

/**
 * Warm-up sets before a heavy lift at workKg: about 40%, 60% and 80% of it with fewer reps each time.
 * Only for 20 kg and over; the lightest steps are left out when they round to the same load. Rounded to 2.5 kg.
 */
export function warmupSets(workKg: number | null): WarmupSet[] {
  if (!workKg || workKg < 20) return [];
  const r = (x: number) => Math.round(x / 2.5) * 2.5;
  const steps: WarmupSet[] = workKg >= 60
    ? [{ kg: r(workKg * 0.4), reps: 8 }, { kg: r(workKg * 0.6), reps: 5 }, { kg: r(workKg * 0.8), reps: 3 }]
    : [{ kg: r(workKg * 0.5), reps: 8 }, { kg: r(workKg * 0.75), reps: 4 }];
  return steps.filter((s, i) => s.kg > 0 && s.kg < workKg && (i === 0 || s.kg > steps[i - 1].kg));
}
