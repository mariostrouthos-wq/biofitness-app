import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPlan, dayLabel, nextDay, reassessment, requireMember } from "@/lib/member";
import { today } from "@/lib/format";
import { NotLinked } from "./not-linked";

export default async function TodayPage({ searchParams }: PageProps<"/me">) {
  const { done } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;

  const [plan, { data: last }, { data: membership }, { count: weekCount }, { data: request }] = await Promise.all([
    currentPlan(supabase, member.id),
    supabase.from("workout_sessions").select("program_day_id, title, performed_on").eq("member_id", member.id).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("memberships").select("ends_on, sessions_left, packages(name)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("workout_sessions").select("id", { count: "exact", head: true }).eq("member_id", member.id).gte("performed_on", weekStart()),
    // Before the new SQL is run this table does not exist: then there is simply no questionnaire card.
    supabase.from("profile_requests").select("status, created_at").eq("member_id", member.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const check = reassessment(plan, request, today());
  const next = plan ? nextDay(plan, last?.program_day_id ?? null) : null;
  const doneToday = last?.performed_on === today();
  const firstName = member.full_name.split(/\s+/)[0];
  const ends = membership?.ends_on;
  const daysLeft = ends ? Math.round((Date.parse(ends) - Date.parse(today())) / 86400000) : null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Γεια σου, {name}!", { name: firstName })}</h1>
      {done && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          🎉 {t("Μπράβο! Η προπόνηση αποθηκεύτηκε.")}
        </p>
      )}

      {next && plan ? (
        <section className="rounded-2xl bg-emerald-600 p-5 text-white shadow">
          <p className="text-sm opacity-90">{doneToday ? t("Επόμενη προπόνηση") : t("Η σημερινή προπόνηση")}</p>
          <h2 className="mt-1 text-xl font-semibold">{dayLabel(next, t)}</h2>
          <p className="mt-1 text-sm opacity-90">
            {plan.name} · {t("{n} ασκήσεις", { n: next.program_exercises.length })}
          </p>
          <Link href={`/me/workout/${next.id}`} className="mt-4 inline-block rounded-xl bg-white px-5 py-2.5 font-semibold text-emerald-700">
            {t("Ξεκίνα")} →
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          {t("Ο προπονητής σας δεν σας έχει δώσει πρόγραμμα ακόμα.")}
        </section>
      )}

      {check && (
        <Link href="/me/check" className={`block rounded-2xl border p-4 text-sm ${check === "pending" ? "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200" : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"}`}>
          <span className="font-semibold">
            {check === "pending" ? "⏳ " + t("Ο προπονητής ελέγχει το ερωτηματολόγιό σου") : check === "first" ? "📝 " + t("Συμπλήρωσε το ερωτηματολόγιο") : "📝 " + t("Ώρα για επανεκτίμηση")}
          </span>
          <span className="mt-1 block">
            {check === "pending"
              ? t("Θα σε ενημερώσει μόλις είναι έτοιμο το πρόγραμμα.")
              : check === "first"
                ? t("Λίγες ερωτήσεις για τον στόχο, τον χρόνο και την υγεία σου, για να σου φτιάξει ο προπονητής το σωστό πρόγραμμα.")
                : t("Πέρασαν μερικές εβδομάδες. Απάντησε ξανά τις ερωτήσεις και κάνε τα τεστ δύναμης, για να προσαρμοστεί το πρόγραμμα.")}
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">{t("Αυτή την εβδομάδα")}</p>
          <p className="text-2xl font-semibold">{weekCount ?? 0}</p>
          <p className="text-xs text-zinc-500">{t("προπονήσεις")}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">{t("Τελευταία")}</p>
          <p className="text-base font-semibold">{last ? date(last.performed_on) : "—"}</p>
          <p className="truncate text-xs text-zinc-500">{last?.title ?? ""}</p>
        </div>
      </div>

      {membership && (
        <Link href="/me/account" className={`block rounded-2xl border p-4 text-sm ${daysLeft != null && daysLeft <= 7 ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}>
          <span className="font-medium">{(membership.packages as unknown as { name: string } | null)?.name ?? t("Συνδρομή")}</span>
          {" · "}
          {ends ? (daysLeft != null && daysLeft < 0 ? t("Έληξε στις {date}", { date: date(ends) }) : t("Λήγει {date}", { date: date(ends) })) : t("Χωρίς λήξη")}
          {membership.sessions_left != null && " · " + t("{n} συνεδρίες", { n: membership.sessions_left })}
        </Link>
      )}
    </div>
  );
}

/** Monday of the current week (Cyprus time), as yyyy-mm-dd. */
function weekStart() {
  const d = new Date(today() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
