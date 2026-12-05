import Link from "next/link";
import { Card } from "@/components/ui";
import { addDays, today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import type { requireStaff } from "@/lib/auth";

type Supabase = Awaited<ReturnType<typeof requireStaff>>["supabase"];
type Row = { id: string; text: string; tone: "red" | "amber" | "sky" };

/**
 * Members whose program needs the coach: pain reported in the last 14 days, a program that ends
 * within 10 days (or ended without a new one), and members who stopped logging workouts.
 */
export async function ProgramAlerts({ supabase }: { supabase: Supabase }) {
  const { t, lang, date } = await getI18n();
  const day = today();
  const [pain, programs, sessions] = await Promise.all([
    // Before migration 20261205000100 there is no pain column: then there is simply nothing to show.
    supabase.from("workout_logs").select("member_id, performed_on, exercises(name, name_en)").eq("pain", true).gte("performed_on", addDays(day, -14))
      .order("performed_on", { ascending: false }).limit(200),
    supabase.from("programs").select("id, name, member_id, created_at, duration_weeks").eq("is_template", false).not("member_id", "is", null)
      .gte("created_at", addDays(day, -180)).order("created_at", { ascending: false }).limit(1000),
    supabase.from("workout_sessions").select("member_id, performed_on").gte("performed_on", addDays(day, -180))
      .order("performed_on", { ascending: false }).limit(5000),
  ]);

  const rows: Row[] = [];
  const seenPain = new Set<string>();
  for (const l of pain.error ? [] : pain.data ?? []) {
    if (seenPain.has(l.member_id)) continue;
    seenPain.add(l.member_id);
    const ex = l.exercises as unknown as { name: string; name_en: string | null } | null;
    rows.push({ id: l.member_id, tone: "red", text: t("Ανέφερε πόνο: {exercise} ({date})", { exercise: ex ? exerciseName(ex, lang) : "", date: date(l.performed_on) }) });
  }

  const lastSession = new Map<string, string>();
  for (const s of sessions.data ?? []) if (!lastSession.has(s.member_id)) lastSession.set(s.member_id, s.performed_on);
  const latest = new Map<string, NonNullable<typeof programs.data>[number]>();
  for (const p of programs.data ?? []) if (p.member_id && !latest.has(p.member_id)) latest.set(p.member_id, p);
  for (const [member, p] of latest) {
    const start = p.created_at.slice(0, 10);
    const last = lastSession.get(member);
    if (p.duration_weeks) {
      const end = addDays(start, p.duration_weeks * 7);
      if (end >= addDays(day, -21) && end <= addDays(day, 10) && last && last >= start) {
        rows.push({ id: member, tone: "sky", text: end < day ? t("Το πρόγραμμα τελείωσε στις {date}: ώρα για το επόμενο.", { date: date(end) }) : t("Το πρόγραμμα τελειώνει στις {date}: ετοιμάστε το επόμενο.", { date: date(end) }) });
        continue;
      }
    }
    // Trained with this program before, but nothing for 14+ days.
    if (last && last >= start && last < addDays(day, -14) && last >= addDays(day, -60)) {
      rows.push({ id: member, tone: "amber", text: t("Καμία προπόνηση από τις {date}.", { date: date(last) }) });
    }
  }
  if (!rows.length) return null;

  const ids = [...new Set(rows.map((r) => r.id))];
  const { data: members } = await supabase.from("members").select("id, full_name").in("id", ids);
  const nameOf = new Map((members ?? []).map((m) => [m.id, m.full_name]));
  const order = { red: 0, sky: 1, amber: 2 };
  const shown = rows.filter((r) => nameOf.has(r.id)).sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 12);
  const tone = { red: "text-red-700 dark:text-red-400", sky: "text-sky-700 dark:text-sky-400", amber: "text-amber-700 dark:text-amber-400" };

  return (
    <Card title={t("Προγράμματα: χρειάζονται προσοχή")}>
      <ul className="space-y-2 text-sm">
        {shown.map((r, i) => (
          <li key={`${r.id}-${i}`}>
            <Link className="font-medium underline" href={`/members/${r.id}`}>{nameOf.get(r.id)}</Link>
            <span className={`block ${tone[r.tone]}`}>{r.text}</span>
          </li>
        ))}
      </ul>
      {rows.length > shown.length && <p className="mt-2 text-xs text-zinc-500">{t("και {n} ακόμα", { n: rows.length - shown.length })}</p>}
    </Card>
  );
}
