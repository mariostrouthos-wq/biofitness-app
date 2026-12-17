import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { ErrorNote } from "@/components/ui";
import { NotLinked } from "../not-linked";
import { sendMessage } from "../actions";
import { getMyGym } from "@/lib/gym";

export default async function MessagesPage({ searchParams }: PageProps<"/me/messages">) {
  const { error } = await searchParams;
  const { t, dateTime } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const { data } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const messages = (data ?? []).reverse();
  const gym = await getMyGym();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">{t("Μηνύματα")}</h1>
      <p className="mb-4 text-sm text-zinc-500">{t("Γράψτε στον προπονητή σας.")}</p>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <ul className="mb-4 space-y-2">
        {messages.map((m) => {
          const mine = m.sender_id === profile.id;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-emerald-600 text-white" : "bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:ring-zinc-800 dark:bg-zinc-900"}`}>
                {!mine && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{gym.name}</p>}
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? "text-emerald-100" : "text-zinc-400"}`}>{dateTime(m.created_at)}</p>
              </div>
            </li>
          );
        })}
        {!messages.length && <li className="text-sm text-zinc-500">{t("Δεν υπάρχουν μηνύματα ακόμα.")}</li>}
      </ul>
      <form action={sendMessage} className="flex gap-2">
        <textarea name="body" required rows={2} maxLength={4000} placeholder={t("Γράψτε μήνυμα…")} className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950" />
        <button type="submit" className="self-end rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white">{t("Αποστολή")}</button>
      </form>
    </div>
  );
}
