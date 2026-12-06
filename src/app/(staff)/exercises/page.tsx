import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Badge, categories, levelLabel, levels, muscleGroups, searchTerms } from "@/lib/library";
import { Card, ErrorNote } from "@/components/ui";
import { YouTubeThumb } from "@/components/youtube";
import { createExercise } from "./actions";
import { ExerciseForm } from "./exercise-form";
import { getI18n } from "@/lib/i18n/server";
import { TrainingTabs } from "@/components/training-tabs";
import { addFromLibrary, libraryTarget } from "../programs/actions";
import { exerciseName } from "@/lib/i18n/core";

const PER_PAGE = 48;
const one = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : "");

export default async function ExercisesPage({ searchParams }: PageProps<"/exercises">) {
  const { t, lang } = await getI18n();
  const { supabase } = await requireStaff();
  const sp = await searchParams;
  const search = one(sp.q);
  const group = one(sp.group);
  const equipment = one(sp.equipment);
  const level = one(sp.level);
  const category = one(sp.category);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  // «Add to day» mode, opened from a day of a program: every exercise gets a one-tap «+ Προσθήκη» button.
  const to = one(sp.to);
  const target = to ? await libraryTarget(to) : null;

  let query = supabase
    .from("exercises")
    .select("id, name, name_en, muscle_group, equipment, level, category, youtube_url, image_urls", { count: "exact" })
    .order("name");
  for (const t of searchTerms(search)) query = query.like("search", `%${t}%`);
  if (group) {
    const g = group.replace(/["{},()\\]/g, "");
    query = query.or(`muscle_group.eq."${g}",secondary_muscles.cs.{"${g}"}`);
  }
  if (equipment) query = query.eq("equipment", equipment);
  if (level) query = query.eq("level", level);
  if (category) query = query.eq("category", category);

  const [{ data: exercises, count }, { data: facets }] = await Promise.all([
    query.range((page - 1) * PER_PAGE, page * PER_PAGE - 1),
    supabase.rpc("exercise_facets"),
  ]);

  const groupCount = new Map<string, number>();
  const equipCount = new Map<string, number>();
  let all = 0;
  for (const f of (facets ?? []) as { kind: string; value: string | null; n: number }[]) {
    if (f.kind === "all") all = Number(f.n);
    else if (f.value) (f.kind === "group" ? groupCount : equipCount).set(f.value, Number(f.n));
  }
  const groups = [...new Set([...muscleGroups, ...groupCount.keys()])].filter((g) => groupCount.has(g));
  const equipmentList = [...equipCount.entries()].sort((a, b) => b[1] - a[1]).map(([e]) => e);

  const params = (over: Record<string, string>) => {
    const p = new URLSearchParams({ q: search, group, equipment, level, category, page: page > 1 ? String(page) : "", to: target ? to : "", ...over });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const s = p.toString();
    return s ? `/exercises?${s}` : "/exercises";
  };
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const select = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <>
      <TrainingTabs active="exercises" />
      {target && (
        <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm shadow-sm dark:border-emerald-800 dark:bg-emerald-950">
          <span>
            {t("Προσθέτεις ασκήσεις στο")} <b>{t(target.programName)}</b> · {t("Εβδομάδα {n}", { n: target.week })} · {target.title ? t(target.title) : t("Ημέρα {n}", { n: target.day })}
            <span className="text-zinc-500"> · {t(target.exerciseIds.size === 1 ? "{n} άσκηση" : "{n} ασκήσεις", { n: target.exerciseIds.size })}</span>
          </span>
          <span className="text-xs text-zinc-500">{t("Πάτα «+ Προσθήκη» σε όσες θέλεις. Μπαίνουν με 3 × 10 και τα αλλάζεις μετά στο πρόγραμμα.")}</span>
          <Link href={`/programs/${target.programId}`} className="ml-auto rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">{t("Τέλος, πίσω στο πρόγραμμα")}</Link>
        </div>
      )}
      <ErrorNote message={one(sp.error) || null} />

      <form className="mb-3 flex flex-wrap gap-2">
        <input name="q" defaultValue={search} placeholder={t("Αναζήτηση: π.χ. καθίσματα, πλάτη, squat, λάστιχο…")} className="min-w-64 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
        {group && <input type="hidden" name="group" value={group} />}
        {target && <input type="hidden" name="to" value={to} />}
        <select name="equipment" defaultValue={equipment} className={select}>
          <option value="">{t("Κάθε εξοπλισμός")}</option>
          {equipmentList.map((e) => <option key={e} value={e}>{t(e)}</option>)}
        </select>
        <select name="level" defaultValue={level} className={select}>
          <option value="">{t("Κάθε επίπεδο")}</option>
          {Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </select>
        <select name="category" defaultValue={category} className={select}>
          <option value="">{t("Κάθε κατηγορία")}</option>
          {categories.map((c) => <option key={c} value={c}>{t(c)}</option>)}
        </select>
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">{t("Αναζήτηση")}</button>
        {(search || group || equipment || level || category) && (
          <Link href={target ? `/exercises?to=${to}` : "/exercises"} className="self-center text-sm text-zinc-500 underline">{t("Καθαρισμός")}</Link>
        )}
      </form>

      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label={t("Μυϊκές ομάδες")}>
        <Link href={params({ group: "", page: "" })} className={`rounded-full px-3 py-1 text-sm ${!group ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "border border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"}`}>
          {t("Όλες")} ({all})
        </Link>
        {groups.map((g) => (
          <Link key={g} href={params({ group: g === group ? "" : g, page: "" })} className={`rounded-full px-3 py-1 text-sm ${g === group ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}>
            {t(g)} <span className="text-zinc-400">{groupCount.get(g)}</span>
          </Link>
        ))}
      </nav>

      <p className="mb-3 text-sm text-zinc-500">{t(total === 1 ? "{n} άσκηση" : "{n} ασκήσεις", { n: total })}{group ? t(" για {group}", { group: t(group) }) : ""}</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {exercises?.map((e) => {
          const inDay = target?.exerciseIds.has(e.id);
          return (
            <div key={e.id} className={`flex flex-col rounded-xl border bg-white p-3 hover:shadow dark:bg-zinc-900 ${inDay ? "border-emerald-400 dark:border-emerald-700" : "border-zinc-200 dark:border-zinc-800"}`}>
              <Link href={target ? `/exercises/${e.id}?to=${to}` : `/exercises/${e.id}`} className="flex flex-1 flex-col">
                <YouTubeThumb url={e.youtube_url} title={e.name} image={(e.image_urls as string[] | null)?.[0]} />
                <p className="mt-2 font-medium leading-snug">{exerciseName(e, lang)}</p>
                {e.name_en && <p className="text-xs text-zinc-500">{lang === "en" ? e.name : e.name_en}</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  {e.muscle_group && <Badge tone="emerald">{t(e.muscle_group)}</Badge>}
                  {e.equipment && <Badge>{t(e.equipment)}</Badge>}
                  {levelLabel(e.level) && <Badge tone="sky">{t(levelLabel(e.level))}</Badge>}
                </div>
              </Link>
              {target && (
                <form action={addFromLibrary.bind(null, target.dayId, e.id, params({}))} className="mt-3">
                  <button className={`w-full rounded-lg px-3 py-2 text-sm font-medium ${inDay ? "border border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>
                    {inDay ? t("✓ Μπήκε · + ξανά") : t("+ Προσθήκη")}
                  </button>
                </form>
              )}
            </div>
          );
        })}
        {!exercises?.length && <p className="text-sm text-zinc-500">{t("Δεν βρέθηκαν ασκήσεις. Δοκίμασε άλλη λέξη ή καθάρισε τα φίλτρα.")}</p>}
      </div>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link className="underline" href={params({ page: String(page - 1) })}>{t("← Προηγούμενη")}</Link>}
          <span className="text-zinc-500">{t("Σελίδα {page} από {pages}", { page, pages })}</span>
          {page < pages && <Link className="underline" href={params({ page: String(page + 1) })}>{t("Επόμενη →")}</Link>}
        </nav>
      )}

      <details className="mt-6">
        <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("+ Νέα άσκηση")}</summary>
        <div className="mt-3"><Card><ExerciseForm action={createExercise} /></Card></div>
      </details>
    </>
  );
}
