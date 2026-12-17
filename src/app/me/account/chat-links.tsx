import type { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { setPreferredChannel, unlinkChat } from "../actions";

type Db = Awaited<ReturnType<typeof createClient>>;
type Links = { token: string; preferred: string | null; telegram: boolean; viber: boolean; whatsapp: boolean; email: boolean };

const card = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";
const btn = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white";

/** Where the member gets reminders: connect Telegram / Viber and pick the preferred channel. */
export async function ChatLinks({ supabase }: { supabase: Db }) {
  const { t } = await getI18n();
  const [{ data: rows, error }, { data: bots }, { count: devices }] = await Promise.all([
    supabase.rpc("my_chat_links"),
    supabase.from("messaging_bots").select("channel, username, uri"),
    // Phones with the app's notifications on (before the push SQL runs the table is missing: count stays null)
    supabase.from("push_tokens").select("id", { count: "exact", head: true }),
  ]);
  // Before the new SQL is run the function does not exist: show nothing.
  const me = (rows as Links[] | null)?.[0];
  if (error || !me) return null;
  const telegramBot = bots?.find((b) => b.channel === "telegram")?.username;
  const viberUri = bots?.find((b) => b.channel === "viber")?.uri;
  const options = [
    (devices ?? 0) > 0 && ["push", t("Εφαρμογή (ειδοποιήσεις)")],
    me.whatsapp && ["whatsapp", "WhatsApp"],
    me.telegram && ["telegram", "Telegram"],
    me.viber && ["viber", "Viber"],
    me.email && ["email", "Email"],
  ].filter(Boolean) as [string, string][];

  return (
    <section className={card}>
      <h2 className="mb-1 font-semibold">{t("Πού θέλετε να παίρνετε υπενθυμίσεις")}</h2>
      <p className="mb-3 text-sm text-zinc-500">{t("Συνδέστε το Telegram ή το Viber σας με ένα πάτημα. Δωρεάν για εσάς.")}</p>

      <div className="space-y-2">
        {telegramBot && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {me.telegram ? (
              <>
                <span className="text-sm">✅ {t("Το Telegram είναι συνδεδεμένο")}</span>
                <form action={unlinkChat.bind(null, "telegram")}><button className="text-xs text-zinc-500 underline">{t("Αποσύνδεση")}</button></form>
              </>
            ) : (
              <a className={`${btn} bg-[#229ED9]`} href={`https://t.me/${telegramBot}?start=${me.token}`} target="_blank" rel="noopener noreferrer">
                {t("Σύνδεση με Telegram")}
              </a>
            )}
          </div>
        )}
        {viberUri && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {me.viber ? (
              <>
                <span className="text-sm">✅ {t("Το Viber είναι συνδεδεμένο")}</span>
                <form action={unlinkChat.bind(null, "viber")}><button className="text-xs text-zinc-500 underline">{t("Αποσύνδεση")}</button></form>
              </>
            ) : (
              <a className={`${btn} bg-[#7360F2]`} href={`viber://pa?chatURI=${encodeURIComponent(viberUri)}&context=${me.token}`}>
                {t("Σύνδεση με Viber")}
              </a>
            )}
          </div>
        )}
        {(telegramBot || viberUri) && !me.telegram && !me.viber && (
          <p className="text-xs text-zinc-500">{t("Μετά το πάτημα, πατήστε Start (Telegram) ή «Ενεργοποίηση» (Viber) και επιστρέψτε εδώ.")}</p>
        )}
      </div>

      {options.length > 1 && (
        <form action={setPreferredChannel} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">{t("Προτιμώ μηνύματα στο")}</span>
            <select key={me.preferred ?? ""} name="channel" defaultValue={me.preferred ?? ""} className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950">
              <option value="">{t("Όπου επιλέγει το γυμναστήριο")}</option>
              {options.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <button className={`${btn} bg-emerald-600`}>{t("Αποθήκευση")}</button>
        </form>
      )}
    </section>
  );
}
