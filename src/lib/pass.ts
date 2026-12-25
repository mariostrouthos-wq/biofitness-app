import type { T } from "@/lib/i18n/core";
import type { PassLabels } from "@/components/member/pass-card";

export type PassMembership = { starts_on: string; ends_on: string | null; sessions_left: number | null; packages: unknown };
type Pkg = { name: string; session_count?: number | null } | null;

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** The membership in force today: one that has started and not ended (the one that lasts longest), else the newest. */
export function currentMembership<M extends PassMembership>(list: M[], today: string): M | null {
  const live = list.filter((m) => m.starts_on <= today && (!m.ends_on || m.ends_on >= today) && (m.sessions_left == null || m.sessions_left > 0));
  const end = (m: M) => m.ends_on ?? "9999";
  return live.sort((a, b) => end(b).localeCompare(end(a)))[0] ?? [...list].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ?? null;
}

/** Everything the pass card shows about a membership. */
export function passView(m: PassMembership, today: string, t: T, date: (d: string) => string): { tone: "ok" | "soon" | "ended"; share: number | null; labels: Omit<PassLabels, "details" | "checkIn"> } {
  const pkg = m.packages as Pkg;
  const left = m.ends_on ? days(today, m.ends_on) + 1 : null; // the last day counts
  const visits = m.sessions_left;
  const waits = m.starts_on > today;
  const ended = !waits && ((left != null && left <= 0) || visits === 0);
  const soon = !ended && !waits && ((left != null && left <= 7) || (visits != null && visits <= 2));
  const byVisits = visits != null;
  const big = ended ? "0" : byVisits ? String(visits) : left != null ? String(left) : "∞";
  const small = byVisits ? (visits === 1 ? t("επίσκεψη") : t("επισκέψεις")) : left === 1 ? t("ημέρα") : left != null ? t("ημέρες") : t("χωρίς λήξη");
  const total = m.ends_on ? days(m.starts_on, m.ends_on) + 1 : null;
  const share = ended ? 0 : byVisits ? (pkg?.session_count ? visits / pkg.session_count : 1) : left != null && total ? left / total : null;
  return {
    tone: ended ? "ended" : soon ? "soon" : "ok",
    share,
    labels: {
      status: ended ? t("Έληξε") : waits ? t("Ξεκινά {date}", { date: date(m.starts_on) }) : soon ? t("Τελειώνει σύντομα") : t("Ενεργή"),
      package: pkg?.name ?? t("Συνδρομή"),
      until: m.ends_on ? (left != null && left <= 0 ? t("Έληξε στις {date}", { date: date(m.ends_on) }) : t("Έως {date}", { date: date(m.ends_on) })) : t("Χωρίς λήξη"),
      big, small,
    },
  };
}
