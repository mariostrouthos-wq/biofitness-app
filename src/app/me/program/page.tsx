import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { LinkedText } from "@/lib/library";
import { currentPlan, dayLabel, planProgress, requireMember } from "@/lib/member";
import { NextStep } from "@/components/member/next-step";
import { NotLinked } from "../not-linked";
import { ExerciseInfo } from "../exercise-info";

export default async function ProgramPage({ searchParams }: PageProps<"/me/program">) {
  const { w } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const plan = await currentPlan(supabase, member.id);
  if (!plan) {
    // Before its SQL runs this table does not exist: then the questionnaire is simply offered
    const { data: request } = await supabase.from("profile_requests").select("status").eq("member_id", member.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const pending = request?.status === "pending";
    return (
      <NextStep
        title={pending ? t("Ο προπονητής ελέγχει το ερωτηματολόγιό σου") : t("Ο προπονητής σας δεν σας έχει δώσει πρόγραμμα ακόμα.")}
        text={pending ? t("Θα σε ενημερώσει μόλις είναι έτοιμο το πρόγραμμα.") : t("Λίγες ερωτήσεις για τον στόχο, τον χρόνο και την υγεία σου, για να σου φτιάξει ο προπονητής το σωστό πρόγραμμα.")}
        links={[...(pending ? [] : [{ href: "/me/check", label: t("Συμπλήρωσε το ερωτηματολόγιο") }]), { href: "/me/classes", label: t("Κλείσε μάθημα") }]}
      />
    );
  }
  const { data: sessions } = await supabase
    .from("workout_sessions")
    .select("program_day_id, performed_on")
    .eq("member_id", member.id)
    .in("program_day_id", plan.days.map((d) => d.id))
    .order("performed_on", { ascending: false })
    .order("created_at", { ascending: false });
  const progress = planProgress(plan, sessions ?? []);
  const asked = Number(w);
  const week = progress.weeks.find((x) => x.week === asked) ?? progress.weeks.find((x) => x.week === progress.next?.week) ?? progress.weeks[0];
  const pct = progress.total ? Math.round((progress.done.size / progress.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-semibold">{t(plan.name)}</h1>
          <Link href={`/print/program/${plan.id}`} className="shrink-0 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">🖨️ PDF</Link>
        </div>
        {plan.days_per_week && plan.duration_weeks && (
          <p className="mt-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("{d} ημέρες/εβδομάδα · {w} εβδομάδες", { d: plan.days_per_week, w: plan.duration_weeks })}</p>
        )}
        <Link href="/me/account#fitnutriplans" className="mt-1 inline-block text-sm text-emerald-700 underline dark:text-emerald-400">📱 {t("Δείτε το και στο Fit&NutriPlans")}</Link>
        {plan.notes && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">⚠️ {t(plan.notes)}</p>}
      </div>

      {progress.total > 0 && (
        <div>
          <div className="flex justify-between text-xs text-zinc-500">
            <span>{t("{done} από {total} προπονήσεις", { done: progress.done.size, total: progress.total })}</span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
          {progress.finished && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">🏁 {t("Ολοκληρώσατε όλο το πρόγραμμα! Ζητήστε από τον προπονητή το επόμενο.")}</p>}
        </div>
      )}

      {progress.weeks.length > 1 && (
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label={t("Εβδομάδες")}>
          {progress.weeks.map((x) => (
            <Link
              key={x.week}
              href={`/me/program?w=${x.week}`}
              aria-current={x.week === week.week ? "page" : undefined}
              className={`flex shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-sm ${x.week === week.week ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}
            >
              <span className="font-semibold">{x.done ? "✓ " : ""}{x.week}</span>
              <span className={`text-[10px] ${x.week === week.week ? "text-white/80" : "text-zinc-500"}`}>{x.deload ? t("Ξεκούραση") : t("Εβδ.")}</span>
            </Link>
          ))}
        </nav>
      )}

      {week?.deload && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          🌿 {t("Εβδομάδα αποφόρτισης: λιγότερα σετ για να ξεκουραστεί το σώμα και να δυναμώσει. Μην την παραλείψετε.")}
        </p>
      )}

      {week?.days.map((d) => {
        const doneOn = progress.done.get(d.id);
        const isNext = progress.next?.id === d.id;
        return (
          <details key={d.id} open={isNext} className={`rounded-2xl border bg-white p-4 dark:bg-zinc-900 ${isNext ? "border-emerald-500" : "border-zinc-200 dark:border-zinc-800"}`}>
            <summary className="flex cursor-pointer items-center justify-between gap-2">
              <span className="font-semibold">
                {doneOn && <span className="text-emerald-600">✓ </span>}
                {dayLabel(d, t)}
                <span className="ml-2 text-sm font-normal text-zinc-500">{t("{n} ασκήσεις", { n: d.program_exercises.length })}</span>
              </span>
              {isNext ? (
                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">{t("Επόμενη")}</span>
              ) : doneOn ? (
                <span className="shrink-0 text-xs text-zinc-500">{date(doneOn)}</span>
              ) : null}
            </summary>
            <div className="mt-3 space-y-4">
              {d.program_exercises.map((r, i) => <ExerciseInfo key={r.id} row={r} index={i + 1} />)}
              <Link href={`/me/workout/${d.id}`} className="block rounded-xl bg-emerald-600 py-2.5 text-center font-semibold text-white">
                {doneOn ? t("Κάνε την ξανά") : t("Ξεκίνα αυτή την προπόνηση")}
              </Link>
            </div>
          </details>
        );
      })}

      {plan.description && (
        <details className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 text-sm dark:ring-zinc-800 dark:bg-zinc-900">
          <summary className="cursor-pointer font-medium">{t("Για το πρόγραμμα")}</summary>
          <LinkedText text={t(plan.description)} className="mt-2 whitespace-pre-line text-zinc-600 dark:text-zinc-400" />
        </details>
      )}
    </div>
  );
}

