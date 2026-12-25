import { getI18n } from "@/lib/i18n/server";
import { nowIn, openState, type Hours } from "@/lib/hours";

const dayName = (d: number, locale: string, style: "long" | "short") =>
  new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, d))); // 1 Jan 2024 was a Monday

/** "Open now · until 22:00" or when it opens next. */
export async function OpenNow({ hours, tz }: { hours: Hours; tz: string }) {
  const { t, locale } = await getI18n();
  const now = nowIn(tz);
  const s = openState(hours, now);
  if (s.open) return <span className="font-medium text-emerald-700 dark:text-emerald-400">{t("Ανοιχτό τώρα, έως {time}", { time: s.until })}</span>;
  return (
    <span className="font-medium text-red-700 dark:text-red-400">
      {s.opens == null ? t("Κλειστό") : s.inDays === 0 ? t("Κλειστό, ανοίγει στις {time}", { time: s.opens }) : t("Κλειστό, ανοίγει {day} στις {time}", { day: dayName(((now.day - 1 + s.inDays) % 7) + 1, locale, "long"), time: s.opens })}
    </span>
  );
}

/** The week's opening hours, today in bold. */
export async function HoursList({ hours, tz }: { hours: Hours; tz: string }) {
  const { t, locale } = await getI18n();
  const { day } = nowIn(tz);
  return (
    <dl className="space-y-1 text-sm">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
        <div key={d} className={`flex justify-between gap-4 ${d === day ? "font-semibold" : "text-zinc-600 dark:text-zinc-400"}`}>
          <dt className="first-letter:uppercase">{dayName(d, locale, "long")}</dt>
          <dd className="tabular-nums">{hours[d] ? `${hours[d]![0]} – ${hours[d]![1]}` : t("Κλειστό")}</dd>
        </div>
      ))}
    </dl>
  );
}
