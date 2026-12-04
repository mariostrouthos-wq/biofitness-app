import type { SessionLog } from "@/lib/engine";

export type LogRow = {
  exercise_id: string;
  session_id: string | null;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  duration_seconds: number | null;
  performed_on: string;
  created_at: string;
  pain?: boolean | null;
};

/** The logged sessions of each exercise, newest first, for the engine's nextLoad(). Rows must come newest first. */
export function historyByExercise(rows: LogRow[]): Map<string, SessionLog[]> {
  const out = new Map<string, SessionLog[]>();
  const index = new Map<string, SessionLog>();
  for (const l of rows) {
    const key = `${l.exercise_id}:${l.session_id ?? l.performed_on}`;
    let s = index.get(key);
    if (!s) {
      s = { date: l.performed_on, sets: [] };
      index.set(key, s);
      out.set(l.exercise_id, [...(out.get(l.exercise_id) ?? []), s]);
    }
    if (l.pain) s.pain = true;
    if (l.reps != null || l.weight_kg != null || l.duration_seconds != null) s.sets.push({ reps: l.reps, kg: l.weight_kg, secs: l.duration_seconds });
  }
  return out;
}
