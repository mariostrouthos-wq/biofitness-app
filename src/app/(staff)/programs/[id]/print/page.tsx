import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym } from "@/lib/gym";
import { exerciseName } from "@/lib/i18n/core";
import { youtubeSearchUrl } from "@/lib/library";
import { prescriptionParts, type Prescription } from "../prescription";
import { PrintButton } from "./print-button";

type Row = Prescription & { id: string; position: number; exercises: { name: string; name_en: string | null; youtube_url: string | null } };
type Day = { id: string; week: number; day: number; title: string | null; program_exercises: Row[] };

/** A clean page of the program to print or save as PDF, with boxes to write the kg of each set. */
export default async function PrintProgram({ params, searchParams }: PageProps<"/programs/[id]/print">) {
  const { t, lang } = await getI18n();
  const gym = await getMyGym();
  const { id } = await params;
  const { w } = await searchParams;
  const { supabase } = await requireStaff();
  const { data: program } = await supabase
    .from("programs")
    .select("id, name, days_per_week, duration_weeks, notes, members(full_name), program_days(id, week, day, title, program_exercises(id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset, exercises(name, name_en, youtube_url)))")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();
  const member = program.members as unknown as { full_name: string } | null;
  const all = (program.program_days as unknown as Day[]).sort((a, b) => a.week - b.week || a.day - b.day);
  for (const d of all) d.program_exercises.sort((a, b) => a.position - b.position);
  const weeks = [...new Set(all.map((d) => d.week))];
  const chosen = w === "all" ? null : weeks.includes(Number(w)) ? Number(w) : weeks[0];
  const days = chosen == null ? all : all.filter((d) => d.week === chosen);
  const boxes = (r: Row) => Math.min(Math.max(r.sets ?? 1, 1), 6);

  return (
    <div className="mx-auto max-w-3xl text-sm text-black print:text-[11px] dark:text-zinc-100 print:dark:text-black">
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/programs/${id}`} className="text-zinc-500 underline">← {t("Πίσω στο πρόγραμμα")}</Link>
        {weeks.length > 1 && (
          <span className="ml-2 flex flex-wrap gap-1">
            {weeks.map((x) => (
              <Link key={x} href={`?w=${x}`} className={`rounded border px-2 py-1 ${x === chosen ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300"}`}>{t("Εβδ. {n}", { n: x })}</Link>
            ))}
            <Link href="?w=all" className={`rounded border px-2 py-1 ${chosen == null ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300"}`}>{t("Όλες")}</Link>
          </span>
        )}
        <span className="ml-auto"><PrintButton label={t("🖨 Εκτύπωση / PDF")} /></span>
      </div>

      <header className="mb-3 border-b border-zinc-400 pb-2">
        <p className="text-xs font-bold text-emerald-700">{gym.name}</p>
        <h1 className="text-xl font-semibold">{t(program.name)}</h1>
        <p className="text-zinc-600 print:text-zinc-700">
          {[member?.full_name, program.days_per_week ? t("{n} φορές/εβδομάδα", { n: program.days_per_week }) : null, program.duration_weeks ? t("{n} εβδομάδες", { n: program.duration_weeks }) : null].filter(Boolean).join(" · ")}
        </p>
        {program.notes && <p className="mt-1">⚠️ {t(program.notes)}</p>}
      </header>

      {days.map((d) => (
        <section key={d.id} className="mb-4 break-inside-avoid">
          <h2 className="mb-1 font-semibold">
            {weeks.length > 1 && <span className="text-zinc-500">{t("Εβδ. {n}", { n: d.week })} · </span>}
            {d.title ? t(d.title) : t("Ημέρα {n}", { n: d.day })}
          </h2>
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr className="border-b border-zinc-400 text-left text-xs text-zinc-600">
                <th className="w-6 py-1 font-normal">#</th>
                <th className="w-[38%] py-1 font-normal">{t("Άσκηση")}</th>
                <th className="w-[30%] py-1 font-normal">{t("Τι κάνω")}</th>
                <th className="py-1 font-normal">{t("kg / επαν. ανά σετ")}</th>
              </tr>
            </thead>
            <tbody>
              {d.program_exercises.map((r, i) => (
                <tr key={r.id} className="border-b border-zinc-200 align-top">
                  <td className="py-1 text-zinc-500">{r.superset ? `${r.superset}${i + 1}` : i + 1}</td>
                  <td className="py-1 pr-2 font-medium"><a href={r.exercises.youtube_url || youtubeSearchUrl(r.exercises.name, r.exercises.name_en)} className="text-inherit no-underline">{exerciseName(r.exercises, lang)} <span className="text-xs text-red-600">▶</span></a>{r.note && <span className="block text-xs font-normal text-zinc-500">{t(r.note)}</span>}</td>
                  <td className="py-1 pr-2">{prescriptionParts(r, t).join(" · ")}</td>
                  <td className="py-1">
                    <span className="flex flex-wrap gap-1">
                      {(r.reps || r.duration) && Array.from({ length: boxes(r) }, (_, s) => <span key={s} className="inline-block h-5 w-10 rounded-sm border border-zinc-400" />)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
