import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { LinkedText } from "@/lib/library";
import { currentPlan, dayLabel, requireMember } from "@/lib/member";
import { NotLinked } from "../not-linked";
import { ExerciseInfo } from "../exercise-info";

export default async function ProgramPage() {
  const { t } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const plan = await currentPlan(supabase, member.id);
  if (!plan) return <p className="text-sm text-zinc-500">{t("Ο προπονητής σας δεν σας έχει δώσει πρόγραμμα ακόμα.")}</p>;
  const weeks = new Set(plan.days.map((d) => d.week)).size;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-semibold">{t(plan.name)}</h1>
          <Link href={`/print/program/${plan.id}`} className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">🖨️ PDF</Link>
        </div>
        {plan.days_per_week && plan.duration_weeks && (
          <p className="mt-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("{d} ημέρες/εβδομάδα · {w} εβδομάδες", { d: plan.days_per_week, w: plan.duration_weeks })}</p>
        )}
        {plan.description && <LinkedText text={t(plan.description)} className="mt-1 text-sm text-zinc-600 dark:text-zinc-400" />}
        {plan.notes && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">⚠️ {t(plan.notes)}</p>}
      </div>
      {plan.days.map((d) => (
        <details key={d.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <summary className="flex cursor-pointer items-center justify-between gap-2">
            <span className="font-semibold">
              {weeks > 1 && <span className="text-zinc-400">{t("Εβδ. {n}", { n: d.week })} · </span>}
              {dayLabel(d, t)}
              <span className="ml-2 text-sm font-normal text-zinc-500">{t("{n} ασκήσεις", { n: d.program_exercises.length })}</span>
            </span>
          </summary>
          <div className="mt-3 space-y-4">
            {d.program_exercises.map((r, i) => <ExerciseInfo key={r.id} row={r} index={i + 1} />)}
            <Link href={`/me/workout/${d.id}`} className="block rounded-xl bg-emerald-600 py-2.5 text-center font-semibold text-white">
              {t("Ξεκίνα αυτή την προπόνηση")}
            </Link>
          </div>
        </details>
      ))}
    </div>
  );
}
