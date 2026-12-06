import Link from "next/link";
import { Card } from "@/components/ui";
import { addDays, today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { attendance, render } from "@/lib/engine";
import { daysBetween, REASSESS_DAYS } from "@/lib/member";
import type { requireStaff } from "@/lib/auth";
import { dismissAlert } from "./alert-actions";

type Staff = Awaited<ReturnType<typeof requireStaff>>;
type Alert = { key: string; icon: string; member: { id: string; name: string }; text: string; href: string; date: string; tone: "red" | "amber" | "sky" | "zinc" };

const TONE = {
  red: "border-l-red-500",
  amber: "border-l-amber-500",
  sky: "border-l-sky-500",
  zinc: "border-l-zinc-300 dark:border-l-zinc-700",
};

const SWAP_REASON: Record<string, string> = {
  pain: "πόνος", equipment: "χωρίς εξοπλισμό", hard: "πολύ δύσκολη", easy: "πολύ εύκολη", dislike: "δεν του αρέσει", other: "άλλο",
};

/**
 * What needs the coach's attention: new questionnaires, pain, exercise swaps, workout notes, low attendance and
 * reassessments that are due. Trainers see their own members (and members with no trainer); admins see all.
 * Each alert can be marked as seen. Tables that do not exist yet (before the new SQL) simply give no alerts.
 */
export async function CoachAlerts({ staff }: { staff: Staff }) {
  const { t, lang, date } = await getI18n();
  const { supabase, profile } = staff;
  const day = today();
  const d14 = addDays(day, -14);
  const d21 = addDays(day, -21);

  let membersQ = supabase.from("members").select("id, full_name, trainer_id");
  if (profile.role === "trainer") membersQ = membersQ.or(`trainer_id.eq.${profile.id},trainer_id.is.null`);
  const [{ data: members }, requests, pains, swaps, notes, programs, sessions, dismissed] = await Promise.all([
    membersQ.range(0, 9999),
    supabase.from("profile_requests").select("id, member_id, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    supabase.from("workout_logs").select("session_id, member_id, exercise_id, performed_on, exercises(name, name_en)").eq("pain", true).gte("performed_on", d14).order("performed_on", { ascending: false }).limit(100),
    supabase.from("exercise_swaps").select("id, member_id, reason, created_at, from:exercises!exercise_swaps_from_exercise_id_fkey(name, name_en), to:exercises!exercise_swaps_to_exercise_id_fkey(name, name_en)").gte("created_at", d14).order("created_at", { ascending: false }).limit(50),
    supabase.from("workout_sessions").select("id, member_id, note, performed_on").not("note", "is", null).gte("performed_on", addDays(day, -7)).order("performed_on", { ascending: false }).limit(50),
    supabase.from("programs").select("id, member_id, created_at, duration_weeks, days_per_week").eq("is_template", false).not("member_id", "is", null).order("created_at", { ascending: false }).range(0, 4999),
    supabase.from("workout_sessions").select("member_id, performed_on").gte("performed_on", addDays(day, -60)).order("performed_on", { ascending: false }).range(0, 9999),
    supabase.from("alert_dismissals").select("key").gte("dismissed_at", addDays(day, -120)).range(0, 9999),
  ]);

  const mine = new Map((members ?? []).map((m) => [m.id, { id: m.id, name: m.full_name }]));
  const seen = new Set((dismissed.data ?? []).map((x) => x.key));
  const exName = (e: unknown) => {
    const x = e as { name: string; name_en: string | null } | null;
    return x ? exerciseName(x, lang) : "—";
  };
  const out: Alert[] = [];
  const push = (a: Omit<Alert, "member"> & { memberId: string }) => {
    const member = mine.get(a.memberId);
    if (member && !seen.has(a.key)) out.push({ ...a, member });
  };

  const pending = new Set<string>();
  for (const r of requests.data ?? []) {
    pending.add(r.member_id);
    push({ key: `q:${r.id}`, icon: "📝", memberId: r.member_id, text: t("Συμπλήρωσε το ερωτηματολόγιο: ελέγξτε το και φτιάξτε το πρόγραμμα."), href: `/members/${r.member_id}/generate`, date: r.created_at.slice(0, 10), tone: "sky" });
  }
  const painSeen = new Set<string>();
  for (const p of pains.data ?? []) {
    const key = `pain:${p.session_id ?? p.performed_on}:${p.exercise_id}`;
    if (painSeen.has(key)) continue;
    painSeen.add(key);
    push({ key, icon: "🩹", memberId: p.member_id, text: t("Ανέφερε πόνο στην άσκηση {exercise}.", { exercise: exName(p.exercises) }), href: `/members/${p.member_id}`, date: p.performed_on, tone: "red" });
  }
  for (const s of swaps.data ?? []) {
    push({
      key: `swap:${s.id}`, icon: "🔄", memberId: s.member_id,
      text: t("Άλλαξε την άσκηση {from} σε {to} (λόγος: {reason}).", { from: exName(s.from), to: exName(s.to), reason: t(SWAP_REASON[s.reason] ?? "άλλο") }),
      href: `/members/${s.member_id}`, date: s.created_at.slice(0, 10), tone: s.reason === "pain" ? "red" : "amber",
    });
  }
  for (const n of notes.data ?? []) {
    push({ key: `note:${n.id}`, icon: "💬", memberId: n.member_id, text: t("Σχόλιο στην προπόνηση: «{note}»", { note: (n.note ?? "").slice(0, 140) }), href: `/members/${n.member_id}`, date: n.performed_on, tone: "zinc" });
  }

  // Latest program per member: attendance and reassessment.
  const latest = new Map<string, NonNullable<typeof programs.data>[number]>();
  for (const p of programs.data ?? []) if (p.member_id && !latest.has(p.member_id)) latest.set(p.member_id, p);
  const dates = new Map<string, string[]>();
  const lastSession = new Map<string, string>();
  for (const s of sessions.data ?? []) {
    if (!lastSession.has(s.member_id)) lastSession.set(s.member_id, s.performed_on);
    if (s.performed_on >= d21) dates.set(s.member_id, [...(dates.get(s.member_id) ?? []), s.performed_on]);
  }
  const monday = addDays(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7));
  for (const [memberId, p] of latest) {
    const age = daysBetween(p.created_at, day);
    const done = dates.get(memberId) ?? [];
    // Attendance only once the program has run two full weeks, and only for members who use the app.
    if (age >= 14 && done.length && p.days_per_week) {
      const msg = attendance(p.days_per_week, done, day);
      if (msg) push({ key: `att:${memberId}:${monday}`, icon: "📉", memberId, text: render(msg, t), href: `/members/${memberId}/generate`, date: day, tone: "amber" });
    }
    const ended = p.duration_weeks && age >= p.duration_weeks * 7;
    const start = p.created_at.slice(0, 10);
    const last = lastSession.get(memberId);
    // Ends within 10 days: time to prepare the next one.
    if (p.duration_weeks && !ended && age >= p.duration_weeks * 7 - 10) {
      const end = addDays(start, p.duration_weeks * 7);
      push({ key: `end:${p.id}`, icon: "⏳", memberId, text: t("Το πρόγραμμα τελειώνει στις {date}: ετοιμάστε το επόμενο.", { date: date(end) }), href: `/members/${memberId}/generate`, date: day, tone: "sky" });
    }
    // Trained with this program before, but nothing for 14+ days.
    if (last && last >= start && last < d14) {
      push({ key: `idle:${memberId}:${last}`, icon: "💤", memberId, text: t("Καμία προπόνηση από τις {date}.", { date: date(last) }), href: `/members/${memberId}`, date: last, tone: "amber" });
    }
    if (!pending.has(memberId) && (age >= REASSESS_DAYS || ended)) {
      push({
        key: `re:${p.id}`, icon: "📅", memberId,
        text: ended ? t("Το πρόγραμμα τελείωσε: ώρα για επανεκτίμηση και νέο πρόγραμμα.") : t("Πέρασαν {weeks} εβδομάδες από το πρόγραμμα: ώρα για επανεκτίμηση.", { weeks: Math.floor(age / 7) }),
        href: `/members/${memberId}/generate`, date: day, tone: "sky",
      });
    }
  }

  const order = { red: 0, sky: 1, amber: 2, zinc: 3 };
  out.sort((a, b) => order[a.tone] - order[b.tone] || b.date.localeCompare(a.date));
  const shown = out.slice(0, 30);

  return (
    <Card title={t("Ειδοποιήσεις προπονητή · {n}", { n: out.length })}>
      {!shown.length && <p className="text-sm text-zinc-500">{t("Τίποτα καινούργιο. Εδώ θα βλέπετε νέα ερωτηματολόγια, πόνο, αλλαγές ασκήσεων, χαμηλή συμμετοχή και επανεκτιμήσεις.")}</p>}
      <ul className="space-y-2">
        {shown.map((a) => (
          <li key={a.key} className={`flex items-start gap-2 rounded-lg border-l-4 bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-950 ${TONE[a.tone]}`}>
            <span aria-hidden>{a.icon}</span>
            <div className="min-w-0 flex-1">
              <Link href={a.href} className="font-medium underline">{a.member.name}</Link>
              <span className="text-zinc-500"> · {date(a.date)}</span>
              <p>{a.text}</p>
            </div>
            <form action={dismissAlert.bind(null, a.key)}>
              <button className="text-xs text-zinc-500 underline" title={t("Το είδα")}>✓ {t("Το είδα")}</button>
            </form>
          </li>
        ))}
      </ul>
      {out.length > shown.length && <p className="mt-2 text-xs text-zinc-500">{t("Και {n} ακόμα.", { n: out.length - shown.length })}</p>}
    </Card>
  );
}
