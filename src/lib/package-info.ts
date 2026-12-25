import type { T } from "@/lib/i18n/core";

export type PackageInfo = {
  duration_days?: number | null; session_count?: number | null; weekly_visits?: number | null; credits?: number | null;
  off_peak_only?: boolean | null; includes?: string[] | null; kind?: string | null;
};

/** In plain words, what someone gets with a package: visits, length, limits, and what the gym wrote. */
export function packageFacts(p: PackageInfo, t: T): string[] {
  const out: string[] = [];
  if (p.session_count) out.push(p.session_count === 1 ? t("1 επίσκεψη") : t("{n} επισκέψεις", { n: p.session_count }));
  else if (p.weekly_visits) out.push(p.weekly_visits === 1 ? t("1 επίσκεψη την εβδομάδα") : t("{n} επισκέψεις την εβδομάδα", { n: p.weekly_visits }));
  else if (p.credits) out.push(t("{n} credits για μαθήματα", { n: p.credits }));
  else if (p.duration_days && p.kind !== "personal") out.push(t("Απεριόριστες επισκέψεις"));
  if (p.duration_days) {
    out.push(p.duration_days === 1 ? t("Ισχύει 1 ημέρα") : p.duration_days % 30 === 0 && p.duration_days < 360
      ? (p.duration_days === 30 ? t("Ισχύει 1 μήνα") : t("Ισχύει {n} μήνες", { n: p.duration_days / 30 }))
      : p.duration_days >= 360 && p.duration_days <= 366 ? t("Ισχύει 1 χρόνο") : t("Ισχύει {n} ημέρες", { n: p.duration_days }));
  }
  if (p.off_peak_only) out.push(t("Μόνο τις ήσυχες ώρες"));
  return [...out, ...(p.includes ?? []).filter(Boolean)];
}

/** One line of the "what it includes" box → the list saved with the package. */
export const includesList = (text: string | null) =>
  (text ?? "").split("\n").map((x) => x.replace(/^[\s•✓*-]+/, "").trim().slice(0, 100)).filter(Boolean).slice(0, 12);
