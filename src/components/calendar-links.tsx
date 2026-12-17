import { getI18n } from "@/lib/i18n/server";
import { subscribeLinks } from "@/lib/calendar";

/**
 * "Add to my calendar": one link that the phone's calendar keeps up to date by itself
 * (new bookings, changes and cancellations appear without doing anything again).
 */
export async function CalendarLinks({ base, token, query = "" }: { base: string; token: string; query?: string }) {
  const { t } = await getI18n();
  const l = subscribeLinks(base, token);
  const btn = "rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <a className={btn} href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(l.webcal + query)}`} target="_blank" rel="noreferrer">📅 Google Calendar</a>
        <a className={btn} href={l.webcal + query}>🍎 {t("iPhone / Outlook")}</a>
      </div>
      <label className="block">
        <span className="text-xs text-zinc-500">{t("Ή αντιγράψτε τον σύνδεσμο (Google Calendar → Άλλα ημερολόγια → + → Από URL):")}</span>
        <input readOnly value={l.https + query} className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
      </label>
      <p className="text-xs text-zinc-500">{t("Το ημερολόγιο ενημερώνεται μόνο του. Το Google Calendar ελέγχει για αλλαγές κάθε λίγες ώρες.")}</p>
    </div>
  );
}
