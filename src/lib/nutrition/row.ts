import { calcTargets, sanitizeSettings } from "./calc";

export type PlanRow = {
  member_id: string; settings: unknown; status: "pending" | "approved" | "changes";
  coach_note: string | null; kcal_override: number | null; adjust_kcal: number; adjusted_on: string | null;
  adjust_log: { on: string; change: number; weekly: number | null; expected: number }[] | null;
  approved_at: string | null; updated_at: string;
};

/** Settings and targets of a saved plan: the coach's calorie number wins, then the 2-week correction is added. */
export function planTargets(row: Pick<PlanRow, "settings" | "kcal_override" | "adjust_kcal">) {
  const settings = sanitizeSettings(row.settings);
  const s = row.kcal_override ? { ...settings, custom_kcal: row.kcal_override } : settings;
  return { settings, targets: calcTargets(s, row.adjust_kcal ?? 0) };
}
