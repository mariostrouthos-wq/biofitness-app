import { io } from "next/cache";
import Link from "next/link";
import { ExerciseThumb } from "./exercise-thumb";
import { getI18n } from "@/lib/i18n/server";
import { currentPlan, dayLabel, planProgress, reassessment, requireMember, type MemberRow } from "@/lib/member";
import { addDays, dayStartIso, today } from "@/lib/format";
import { badges, bestStreak, monthsBetween, weekDays, weekStreak } from "@/lib/streak";
import { exerciseName } from "@/lib/i18n/core";
import { newRecords, recordMsg, render } from "@/lib/engine";
import { historyByExercise, type LogRow } from "@/lib/progress";
import { NotLinked } from "./not-linked";
import type { FnpStatus } from "@/lib/fnp";
import { getMyGym } from "@/lib/gym";
import { currentMembership, passView } from "@/lib/pass";
import { ClearWorkoutDrafts } from "./workout/[dayId]/workout-bar";
import { ShareWorkout } from "./share-workout";
import { appUrl } from "@/lib/app-url";
import { PassCard } from "@/components/member/pass-card";
import { Icon } from "@/components/icons";

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(iso));

export default async function TodayPage({ searchParams }: PageProps<"/me">) {
  const { done } = await searchParams;
  const { t, date, time, locale } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  await io(); // the time of the request (classes from now on)

  const since = addDays(today(), -182);
  const [plan, { data: last }, { data: memberships }, { data: request }, { data: nextClass }, { data: recent }, { data: visitsIn }, { count: totalWorkouts }, { data: joined }, { count: totalVisits }] = await Promise.all([
    currentPlan(supabase, member.id),
    supabase.from("workout_sessions").select("program_day_id, title, performed_on").eq("member_id", member.id).order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, packages(name, session_count)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(12),
    // Before the new SQL is run this table does not exist: then there is simply no questionnaire card.
    supabase.from("profile_requests").select("status, created_at").eq("member_id", member.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    // The member's next booked class
    supabase.from("bookings").select("status, class_sessions!inner(id, title, starts_at)").eq("member_id", member.id).in("status", ["booked", "waitlisted"])
      .gte("class_sessions.starts_at", new Date().toISOString()).order("starts_at", { referencedTable: "class_sessions", ascending: true }).limit(20),
    // Visit days of the last 6 months (workouts and front-desk check-ins) for the week card and the streak.
    supabase.from("workout_sessions").select("performed_on").eq("member_id", member.id).gte("performed_on", since).limit(1000),
    supabase.from("attendance").select("checked_in_at").eq("member_id", member.id).gte("checked_in_at", dayStartIso(since)).limit(1000),
    supabase.from("workout_sessions").select("id", { count: "exact", head: true }).eq("member_id", member.id),
    supabase.from("members").select("joined_on").eq("id", member.id).maybeSingle(),
    supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", member.id),
  ]);
  // Members the gym invited to Fit&NutriPlans see it here until they connect (before the SQL runs: nobody)
  const { data: fnpRow } = await supabase.rpc("fnp_link_status");
  const fnp = fnpRow as FnpStatus | null;
  const invitedBy = fnp?.trial && !fnp.linked ? (await getMyGym()).name : null;
  const upcoming = (nextClass ?? [])
    .map((b) => ({ status: b.status, ...(b.class_sessions as unknown as { id: string; title: string; starts_at: string }) }))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  // Place on the waiting list of the next class (before the SQL that adds it runs: no number)
  const { data: waitRows } = upcoming?.status === "waitlisted" ? await supabase.rpc("my_wait_position", { ids: [upcoming.id] }) : { data: null };
  const waitPlace = ((waitRows ?? []) as { class_id: string; place: number }[])[0]?.place;
  const check = reassessment(plan, request, today());
  const { data: planSessions } = plan
    ? await supabase.from("workout_sessions").select("program_day_id, performed_on").eq("member_id", member.id).in("program_day_id", plan.days.map((d) => d.id))
        .order("performed_on", { ascending: false }).order("created_at", { ascending: false })
    : { data: null };
  const progress = plan ? planProgress(plan, planSessions ?? []) : null;
  const next = progress?.next ?? null;
  const records = typeof done === "string" && /^[0-9a-f-]{36}$/.test(done) ? await sessionRecords(supabase, member, done) : [];
  const shared = typeof done === "string" && /^[0-9a-f-]{36}$/.test(done) ? await shareCard(supabase, member, done, records.length) : null;
  const doneToday = last?.performed_on === today();
  const firstName = member.full_name.split(/\s+/)[0];
  const membership = currentMembership(memberships ?? [], today());
  const pass = membership ? passView(membership, today(), t, date) : null;
  const visits = new Set([...(recent ?? []).map((r) => r.performed_on), ...(visitsIn ?? []).map((a) => dayKey(a.checked_in_at))]);
  const goal = Math.min(Math.max(plan?.days_per_week ?? 3, 1), 7);
  const days = weekDays(visits, today());
  const thisWeek = days.filter((d) => d.visited).length;
  const streak = weekStreak(visits, today(), goal);
  const medals = badges({ workouts: totalWorkouts ?? 0, visits: totalVisits ?? 0, best: Math.max(bestStreak(visits, goal), streak), monthsMember: joined?.joined_on ? monthsBetween(joined.joined_on, today()) : 0 });
  const earned = medals.filter((b) => b.earned);
  const nextMedal = medals.filter((b) => !b.earned).sort((a, b) => b.progress - a.progress)[0];
  const narrow = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });

  const longDate = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Nicosia" });

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-zinc-500 first-letter:uppercase">{longDate.format(new Date())}</p>
        <h1 className="text-2xl font-semibold">{t("Γεια σου, {name}!", { name: firstName })}</h1>
      </div>
      {done && <ClearWorkoutDrafts />}
      {done && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          🎉 {t("Μπράβο! Η προπόνηση αποθηκεύτηκε.")}
          {records.slice(0, 3).map((r) => (
            <span key={r.name} className="mt-1 block font-medium">🏆 {r.name}: {render(r.msg, t)}</span>
          ))}
          {records.length > 3 && <span className="mt-1 block">{t("και {n} ακόμα ρεκόρ στο Ιστορικό", { n: records.length - 3 })}</span>}
        </p>
      )}
      {shared && <ShareWorkout {...shared} />}

      {invitedBy && (
        <Link href="/me/account#fitnutriplans" className={`${card} flex items-center gap-3 active:scale-[0.99]`}>
          <span className="text-2xl" aria-hidden>🎁</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block">Fit&amp;NutriPlans</b>
            {t("Δώρο από το {gym}: ολόκληρο το Fit&NutriPlans δωρεάν για {n} μήνες.", { gym: invitedBy, n: fnp?.months ?? 3 })}
          </span>
          <span className="text-emerald-700 dark:text-emerald-400" aria-hidden>→</span>
        </Link>
      )}

      {pass ? (
        <PassCard tone={pass.tone} share={pass.share} labels={{ ...pass.labels, details: t("Τι περιλαμβάνει"), checkIn: "Check-in" }} detailsHref="/me/membership" checkInHref="/me/card" />
      ) : (
        <Link href="/me/membership" className={`${card} flex items-center gap-3`}>
          <Icon name="payments" className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          <span className="flex-1"><b className="block">{t("Χωρίς ενεργή συνδρομή")}</b><span className="text-sm text-zinc-500">{t("Δες πώς θα ξεκινήσεις")}</span></span><span aria-hidden>→</span>
        </Link>
      )}

      {upcoming && (
        <div className={`${card} flex items-center gap-3 text-sm`}>
          <Link href="/me/classes" className="min-w-0 flex-1">
            <span className="text-xs text-zinc-500">📅 {t("Επόμενο μάθημα")}</span>
            <span className="mt-0.5 block font-semibold">{upcoming.title} · {date(upcoming.starts_at)} {time(upcoming.starts_at)}</span>
            {upcoming.status === "waitlisted" && (
              <span className="text-xs text-amber-700 dark:text-amber-400">⏳ {waitPlace ? t("Σε αναμονή · είσαι {n}ος", { n: waitPlace }) : t("Σε αναμονή")}</span>
            )}
          </Link>
          {upcoming.status !== "waitlisted" && (
            <a href={`/me/classes/ics/${upcoming.id}`} className="shrink-0 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              + {t("Στο ημερολόγιο")}
            </a>
          )}
        </div>
      )}

      {next && plan ? (
        <section className={`${card} p-5`}>
          <p className="text-sm text-zinc-500">{doneToday ? t("Επόμενη προπόνηση") : t("Η σημερινή προπόνηση")}</p>
          <h2 className="mt-1 text-xl font-semibold">{dayLabel(next, t)}</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {t(plan.name)} · {t("{n} ασκήσεις", { n: next.program_exercises.length })}
          </p>
          {next.program_exercises.length > 0 && (
            <div className="mt-3 flex gap-2 overflow-hidden" aria-hidden>
              {next.program_exercises.filter((r) => !/^(ζέσταμα|αποθεραπεία)/.test(r.note ?? "")).slice(0, 5).map((r) => (
                <ExerciseThumb key={r.id} e={r.exercises} className="h-14 w-14" />
              ))}
            </div>
          )}
          {progress && progress.weeks.length > 1 && (
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {t("Εβδομάδα {w} από {n}", { w: next.week, n: progress.weeks.length })}
              {progress.weeks.find((x) => x.week === next.week)?.deload ? ` · 🌿 ${t("αποφόρτιση")}` : ""}
            </p>
          )}
          {progress && progress.total > 0 && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" aria-label={t("{done} από {total} προπονήσεις", { done: progress.done.size, total: progress.total })}>
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.round((progress.done.size / progress.total) * 100)}%` }} />
            </div>
          )}
          {progress?.finished && <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">🏁 {t("Ολοκληρώσατε όλο το πρόγραμμα! Ζητήστε από τον προπονητή το επόμενο.")}</p>}
          <Link href={`/me/workout/${next.id}`} className="mt-4 flex min-h-13 items-center justify-center rounded-xl bg-emerald-600 text-base font-semibold text-white hover:bg-emerald-700">
            {progress?.finished ? t("Κάνε την ξανά") : t("Ξεκίνα την προπόνηση")}
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl bg-white p-5 text-sm text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:ring-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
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

      <section className={card}>
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">{t("Η εβδομάδα σου")}</h2>
          <span className="text-sm text-zinc-500">{t("{done} από {goal} προπονήσεις", { done: thisWeek, goal })}</span>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1.5 text-center">
          {days.map((d) => (
            <li key={d.day} className="flex flex-col items-center gap-1">
              <span className="text-[11px] uppercase text-zinc-500">{narrow.format(new Date(d.day + "T12:00:00Z"))}</span>
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm ${d.visited ? "bg-emerald-600 font-semibold text-white" : d.isToday ? "ring-2 ring-emerald-600 text-emerald-700 dark:text-emerald-400" : d.future ? "bg-zinc-100 text-zinc-400 dark:bg-zinc-800" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}>
                {d.visited ? "✓" : Number(d.day.slice(8))}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, Math.round((thisWeek / goal) * 100))}%` }} />
        </div>
        <p className="mt-2 text-sm">
          {streak > 0
            ? <>🔥 <b>{t("{n} εβδομάδες στη σειρά", { n: streak })}</b> {t("με τον στόχο σου")}</>
            : <span className="text-zinc-500">{t("Πέτυχε τον στόχο της εβδομάδας για να ξεκινήσει το σερί σου.")}</span>}
        </p>
      </section>

      <section className={card}>
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">{t("Παράσημα")}</h2>
          <span className="text-sm text-zinc-500">{earned.length} / {medals.length}</span>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {medals.map((b) => (
            <li key={b.id} title={t(b.label, b.vars)} className={`flex h-11 w-11 items-center justify-center rounded-2xl text-xl ${b.earned ? "bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-950 dark:ring-amber-900" : "bg-zinc-100 opacity-40 grayscale dark:bg-zinc-800"}`}>
              <span aria-hidden>{b.icon}</span>
              <span className="sr-only">{t(b.label, b.vars)}</span>
            </li>
          ))}
        </ul>
        {nextMedal && (
          <div className="mt-3 text-sm">
            <p className="text-zinc-600 dark:text-zinc-400">{t("Επόμενο")}: {nextMedal.icon} <b>{t(nextMedal.label, nextMedal.vars)}</b></p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.round(nextMedal.progress * 100)}%` }} />
            </div>
          </div>
        )}
      </section>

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

/** What the "share my workout" picture shows: numbers of this workout only, never pain, notes or body data. */
async function shareCard(supabase: Supabase, member: MemberRow, sessionId: string, records: number) {
  const [{ data: session }, { data: logs }, me, gym, { t, date, locale }] = await Promise.all([
    supabase.from("workout_sessions").select("title, performed_on").eq("id", sessionId).eq("member_id", member.id).maybeSingle(),
    supabase.from("workout_logs").select("exercise_id, reps, weight_kg").eq("session_id", sessionId).eq("member_id", member.id),
    supabase.from("members").select("*").eq("id", member.id).maybeSingle(),
    getMyGym(),
    getI18n(),
  ]);
  if (!session || !logs?.length) return null;
  const kg = Math.round(logs.reduce((sum, l) => sum + (Number(l.weight_kg) || 0) * (l.reps ?? 0), 0));
  const referral = (me.data as { referral_code?: string } | null)?.referral_code;
  const link = `${await appUrl()}/lead/${gym.code}${referral ? `?ref=${referral}` : ""}`;
  const number = new Intl.NumberFormat(locale);
  return {
    card: {
      gym: gym.name,
      color: /^#[0-9a-fA-F]{6}$/.test(gym.color) ? gym.color : "#059669",
      logo: gym.logo_url,
      date: date(session.performed_on),
      title: session.title ? t(session.title) : t("Προπόνηση"),
      stats: [
        { value: String(new Set(logs.map((l) => l.exercise_id)).size), label: t("ασκήσεις") },
        { value: String(logs.length), label: t("σετ") },
        ...(kg > 0 ? [{ value: number.format(kg), label: t("κιλά συνολικά") }] : []),
        ...(records > 0 ? [{ value: String(records), label: t("νέα ρεκόρ") }] : []),
      ],
      footer: "BioZeus",
    },
    message: t("Μόλις τελείωσα προπόνηση στο {gym}. Έλα για μια δωρεάν δοκιμή:", { gym: gym.name }) + ` ${link}`,
    labels: { open: t("Μοιράσου την προπόνηση"), share: t("Κοινοποίηση"), alt: t("Εικόνα με τα νούμερα της προπόνησης"), hold: t("Κράτα πατημένη την εικόνα για να την αποθηκεύσεις.") },
  };
}
