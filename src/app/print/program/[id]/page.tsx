import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym } from "@/lib/gym";
import { exerciseName } from "@/lib/i18n/core";
import { youtubeSearchUrl } from "@/lib/library";
import { PrintButton } from "@/components/print-button";
import { prescriptionParts } from "@/app/(staff)/programs/[id]/prescription";

type Row = {
  id: string; position: number; sets: number | null; reps: string | null; duration: string | null; distance: string | null; load: string | null;
  tempo: string | null; rest_seconds: number | null; superset: string | null; note: string | null; exercises: { name: string; name_en: string | null; youtube_url: string | null } | null;
};
type Day = { id: string; week: number; day: number; title: string | null; program_exercises: Row[] };

/**
 * A program laid out for printing or "Save as PDF": every week, one compact table per day.
 * Staff can print any program; a member only their own (the database rules decide).
 */
export default function PrintPage({ params }: PageProps<"/print/program/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
      <PrintProgram params={params} />
    </Suspense>
  );
}

async function PrintProgram({ params }: { params: PageProps<"/print/program/[id]">["params"] }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const { t, lang, date } = await getI18n();
  const gym = await getMyGym();
  const supabase = await createClient();
  const { data: program } = await supabase
    .from("programs")
    .select("id, name, description, notes, created_at, days_per_week, duration_weeks, members(full_name), program_days(id, week, day, title, program_exercises(id, position, sets, reps, duration, distance, load, tempo, rest_seconds, superset, note, exercises(name, name_en, youtube_url)))")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();
  const days = (program.program_days as unknown as Day[]).sort((a, b) => a.week - b.week || a.day - b.day);
  for (const d of days) d.program_exercises.sort((a, b) => a.position - b.position);
  const weeks = [...new Set(days.map((d) => d.week))];
  const member = (program.members as unknown as { full_name: string } | null)?.full_name;
  const back = profile.role === "client" ? "/me/program" : `/programs/${id}`;

  return (
    <div className="mx-auto max-w-4xl bg-white p-6 text-sm text-zinc-900 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href={back} className="text-zinc-500 underline">← {t("Πίσω")}</Link>
        <PrintButton label={t("🖨️ Εκτύπωση / Αποθήκευση PDF")} />
      </div>
      <header className="mb-4 border-b-2 border-emerald-600 pb-2">
        <p className="text-xs font-bold tracking-wide text-emerald-700">{gym.name}</p>
        <h1 className="text-xl font-bold">{t(program.name)}</h1>
        <p className="text-zinc-600">
          {member && <>{member} · </>}
          {program.days_per_week && program.duration_weeks ? t("{d} ημέρες/εβδομάδα · {w} εβδομάδες", { d: program.days_per_week, w: program.duration_weeks }) + " · " : ""}
          {date(program.created_at.slice(0, 10))}
        </p>
        {program.notes && <p className="mt-1 text-amber-800">⚠️ {t(program.notes)}</p>}
      </header>
      {weeks.map((w) => (
        <section key={w} className="mb-5 break-inside-avoid-page">
          {weeks.length > 1 && <h2 className="mb-2 text-base font-bold">{t("Εβδομάδα {n}", { n: w })}</h2>}
          <div className="grid gap-3 md:grid-cols-2 print:grid-cols-2">
            {days.filter((d) => d.week === w).map((d) => (
              <div key={d.id} className="break-inside-avoid rounded border border-zinc-300 p-2">
                <p className="mb-1 font-semibold">{d.title ? t(d.title) : t("Ημέρα {n}", { n: d.day })}</p>
                <table className="w-full text-xs">
                  <tbody>
                    {d.program_exercises.map((r, i) => (
                      <tr key={r.id} className="border-t border-zinc-200 align-top">
                        <td className="w-5 py-0.5 text-zinc-500">{r.superset ?? i + 1}</td>
                        <td className="py-0.5 pr-2 font-medium">{r.exercises ? <a href={r.exercises.youtube_url || youtubeSearchUrl(r.exercises.name, r.exercises.name_en)} className="text-inherit no-underline">{exerciseName(r.exercises, lang)} <span className="text-xs text-red-600">▶</span></a> : "—"}</td>
                        <td className="py-0.5 text-zinc-700">{prescriptionParts(r, t).join(" · ")}</td>
                        <td className="w-14 py-0.5 text-right text-zinc-400">____</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </section>
      ))}
      {program.description && (
        <details className="mt-4 print:block" open>
          <summary className="cursor-pointer font-semibold print:list-none">{t("Γιατί έτσι και πηγές")}</summary>
          <p className="mt-1 text-xs whitespace-pre-line text-zinc-700">{t(program.description)}</p>
        </details>
      )}
      <p className="mt-4 text-[10px] text-zinc-500">{t("Η στήλη ____ είναι για να γράφετε τα κιλά ή τις επαναλήψεις σας.")}</p>
    </div>
  );
}
