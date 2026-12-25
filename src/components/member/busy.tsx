import { getI18n } from "@/lib/i18n/server";
import type { createClient } from "@/lib/supabase/server";
import { nowIn, openState, type Hours } from "@/lib/hours";

/**
 * How busy the gym usually is today, hour by hour (average check-ins of the last 6 weeks), with the hour of now marked.
 * Nothing before the SQL runs or while the gym has too few check-ins to say anything true.
 */
export async function BusyToday({ supabase, tz, hours: open, card }: { supabase: Awaited<ReturnType<typeof createClient>>; tz: string; hours: Hours | null; card: string }) {
  const { t } = await getI18n();
  const now = nowIn(tz);
  const { data } = await supabase.rpc("gym_busy", { p_dow: now.day });
  const rows = ((data ?? []) as { hour: number; avg_visits: number }[]).map((r) => ({ hour: r.hour, n: Number(r.avg_visits) }));
  if (rows.length < 3) return null;
  // Only the opening hours of today when the gym has filled them in (closing after midnight: up to midnight)
  const today = open?.[now.day];
  if (open && !today) return null;
  const from = today ? Number(today[0].slice(0, 2)) : Math.min(...rows.map((r) => r.hour));
  const to = !today ? Math.max(...rows.map((r) => r.hour)) : today[1] <= today[0] ? 23 : Number(today[1].slice(0, 2)) - (today[1].endsWith(":00") ? 1 : 0);
  const isOpen = open ? openState(open, now).open : true;
  const at = new Map(rows.map((r) => [r.hour, r.n]));
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const max = Math.max(...hours.map((h) => at.get(h) ?? 0));
  if (!max) return null;
  const hourNow = Number(now.time.slice(0, 2));
  const level = (h: number) => (at.get(h) ?? 0) / max;
  const word = (x: number) => (x >= 0.7 ? t("συνήθως έχει πολύ κόσμο") : x >= 0.35 ? t("συνήθως έχει μέτρια κίνηση") : t("συνήθως έχει ησυχία"));
  const calm = hours.find((h) => h > hourNow && h < to && level(h) < 0.35);

  return (
    <section className={card}>
      <h2 className="font-semibold">{t("Πόσο κόσμο έχει σήμερα")}</h2>
      <p className="mt-0.5 text-sm text-zinc-500">
        {isOpen && hourNow >= from && hourNow <= to ? <>{t("Τώρα")}: {word(level(hourNow))}. </> : null}
        {isOpen && calm != null && level(hourNow) >= 0.35 ? t("Πιο ήσυχα γύρω στις {h}:00.", { h: calm }) : ""}
      </p>
      <div className="mt-3 flex h-20 items-end gap-1" role="img" aria-label={hours.map((h) => `${h}:00 ${word(level(h))}`).join(", ")}>
        {hours.map((h) => (
          <span key={h} className={`flex-1 rounded-t ${h === hourNow ? "bg-emerald-600" : "bg-emerald-200 dark:bg-emerald-900"}`} style={{ height: `${Math.max(level(h) * 100, 4)}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-zinc-500"><span>{from}:00</span><span>{Math.round((from + to) / 2)}:00</span><span>{to}:00</span></div>
      <p className="mt-2 text-xs text-zinc-500">{t("Ο μέσος όρος των τελευταίων 6 εβδομάδων.")}</p>
    </section>
  );
}
