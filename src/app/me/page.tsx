import { io } from "next/cache";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPlan, dayLabel, planProgress, reassessment, requireMember, type MemberRow } from "@/lib/member";
import { today } from "@/lib/format";
import { exerciseName } from "@/lib/i18n/core";
import { newRecords, recordMsg, render } from "@/lib/engine";
import { historyByExercise, type LogRow } from "@/lib/progress";
import { NotLinked } from "./not-linked";

export default async function TodayPage({ searchParams }: PageProps<"/me">) {
  const { done } = await searchParams;
  const { t, date, time } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  await io(); // the time of the request (classes from now on)

  const [plan, { data: last }, { data: membership }, { count: weekCount }, { data: request }, { data: nextClass }] = await Promise.all([
    currentPlan(supabase, member.id),
    supabase.from("workout_sessions").select("program_day_id, title, performed_on").eq("member_id", member.id).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("memberships").select("ends_on, sessions_left, packages(name)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("workout_sessions").select("id", { count: "exact", head: true }).eq("member_id", member.id).gte("performed_on", weekStart()),
    // Before the new SQL is run this table does not exist: then there is simply no questionnaire card.
    supabase.from("profile_requests").select("status, created_at").eq("member_id", member.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    // The member's next booked class
    supabase.from("bookings").select("status, class_sessions!inner(title, starts_at)").eq("member_id", member.id).in("status", ["booked", "waitlisted"])
      .gte("class_sessions.starts_at", new Date().toISOString()).order("starts_at", { referencedTable: "class_sessions", ascending: true }).limit(20),
  ]);
  const upcoming = (nextClass ?? [])
    .map((b) => ({ status: b.status, ...(b.class_sessions as unknown as { title: string; starts_at: string }) }))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const check = reassessment(plan, request, today());
  const { data: planSessions } = plan
    ? await supabase.from("workout_sessions").select("program_day_id, performed_on").eq("member_id", member.id).in("program_day_id", plan.days.map((d) => d.id))
        .order("performed_on", { ascending: false }).order("created_at", { ascending: false })
    : { data: null };
  const progress = plan ? planProgress(plan, planSessions ?? []) : null;
  const next = progress?.next ?? null;
  const records = typeof done === "string" && /^[0-9a-f-]{36}$/.test(done) ? await sessionRecords(supabase, member, done) : [];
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
          {records.slice(0, 3).map((r) => (
            <span key={r.name} className="mt-1 block font-medium">🏆 {r.name}: {render(r.msg, t)}</span>
          ))}
          {records.length > 3 && <span className="mt-1 block">{t("και {n} ακόμα ρεκόρ στο Ιστορικό", { n: records.length - 3 })}</span>}
        </p>
      )}

      {next && plan ? (
        <section className="rounded-2xl bg-emerald-600 p-5 text-white shadow">
          <p className="text-sm opacity-90">{doneToday ? t("Επόμενη προπόνηση") : t("Η σημερινή προπόνηση")}</p>
          <h2 className="mt-1 text-xl font-semibold">{dayLabel(next, t)}</h2>
          <p className="mt-1 text-sm opacity-90">
            {t(plan.name)} · {t("{n} ασκήσεις", { n: next.program_exercises.length })}
          </p>
          {progress && progress.weeks.length > 1 && (
            <p className="mt-1 text-sm opacity-90">
              {t("Εβδομάδα {w} από {n}", { w: next.week, n: progress.weeks.length })}
              {progress.weeks.find((x) => x.week === next.week)?.deload ? ` · 🌿 ${t("αποφόρτιση")}` : ""}
            </p>
          )}
          {progress && progress.total > 0 && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/30" aria-label={t("{done} από {total} προπονήσεις", { done: progress.done.size, total: progress.total })}>
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.round((progress.done.size / progress.total) * 100)}%` }} />
            </div>
          )}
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
          <p className="truncate text-xs text-zinc-500">{last?.title ? t(last.title) : ""}</p>
        </div>
      </div>

      {upcoming && (
        <Link href="/me/classes" className="block rounded-2xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span className="text-xs text-zinc-500">📅 {t("Επόμενο μάθημα")}</span>
          <span className="mt-0.5 block font-semibold">{upcoming.title} · {date(upcoming.starts_at)} {time(upcoming.starts_at)}</span>
          {upcoming.status === "waitlisted" && <span className="text-xs text-amber-700 dark:text-amber-400">⏳ {t("Σε αναμονή")}</span>}
        </Link>
      )}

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

type Supabase = Awaited<ReturnType<typeof requireMember>>["supabase"];

/** The records the member set in one session (heaviest kg, best estimated max, most reps), with the exercise's name. */
async function sessionRecords(supabase: Supabase, member: MemberRow, sessionId: string) {
  const { data: mine } = await supabase.from("workout_logs").select("exercise_id, exercises(name, name_en)").eq("session_id", sessionId).eq("member_id", member.id);
  const ids = [...new Set((mine ?? []).map((l) => l.exercise_id))];
  if (!ids.length) return [];
  const { data: logs } = await supabase.from("workout_logs").select("exercise_id, session_id, set_number, reps, weight_kg, duration_seconds, performed_on, created_at")
    .eq("member_id", member.id).in("exercise_id", ids).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(3000);
  const rows = (logs ?? []) as LogRow[];
  const history = historyByExercise(rows);
  const { lang } = await getI18n();
  return ids.flatMap((id) => {
    // Only when this session is the newest one of the exercise.
    if (rows.find((l) => l.exercise_id === id)?.session_id !== sessionId) return [];
    const ex = (mine ?? []).find((l) => l.exercise_id === id)?.exercises as unknown as { name: string; name_en: string | null };
    return newRecords(history.get(id) ?? []).slice(0, 1).map((r) => ({ name: exerciseName(ex, lang), msg: recordMsg(r) }));
  });
}

/** Monday of the current week (Cyprus time), as yyyy-mm-dd. */
function weekStart() {
  const d = new Date(today() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
