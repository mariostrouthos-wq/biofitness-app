import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Badge, categories, levelLabel, levels, muscleGroups, searchTerms } from "@/lib/library";
import { Card, ErrorNote, PageTitle } from "@/components/ui";
import { YouTubeThumb } from "@/components/youtube";
import { createExercise } from "./actions";
import { ExerciseForm } from "./exercise-form";
import { getI18n } from "@/lib/i18n/server";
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
    supabase.from("exercises").select("muscle_group, equipment").range(0, 4999),
  ]);

  const groupCount = new Map<string, number>();
  const equipCount = new Map<string, number>();
  for (const f of facets ?? []) {
    if (f.muscle_group) groupCount.set(f.muscle_group, (groupCount.get(f.muscle_group) ?? 0) + 1);
    if (f.equipment) equipCount.set(f.equipment, (equipCount.get(f.equipment) ?? 0) + 1);
  }
  const groups = [...new Set([...muscleGroups, ...groupCount.keys()])].filter((g) => groupCount.has(g));
  const equipmentList = [...equipCount.entries()].sort((a, b) => b[1] - a[1]).map(([e]) => e);

  const params = (over: Record<string, string>) => {
    const p = new URLSearchParams({ q: search, group, equipment, level, category, ...over });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const s = p.toString();
    return s ? `/exercises?${s}` : "/exercises";
  };
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const select = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <>
      <PageTitle>{t("Ασκησιολόγιο")}</PageTitle>
      <ErrorNote message={one(sp.error) || null} />

      <form className="mb-3 flex flex-wrap gap-2">
        <input name="q" defaultValue={search} placeholder={t("Αναζήτηση: π.χ. καθίσματα, πλάτη, squat, λάστιχο…")} className="min-w-64 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
        {group && <input type="hidden" name="group" value={group} />}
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
          <Link href="/exercises" className="self-center text-sm text-zinc-500 underline">{t("Καθαρισμός")}</Link>
        )}
      </form>

      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label={t("Μυϊκές ομάδες")}>
        <Link href={params({ group: "", page: "" })} className={`rounded-full px-3 py-1 text-sm ${!group ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "border border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"}`}>
          {t("Όλες")} ({facets?.length ?? 0})
        </Link>
        {groups.map((g) => (
          <Link key={g} href={params({ group: g === group ? "" : g, page: "" })} className={`rounded-full px-3 py-1 text-sm ${g === group ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}>
            {t(g)} <span className="text-zinc-400">{groupCount.get(g)}</span>
          </Link>
        ))}
      </nav>

      <p className="mb-3 text-sm text-zinc-500">{t(total === 1 ? "{n} άσκηση" : "{n} ασκήσεις", { n: total })}{group ? t(" για {group}", { group: t(group) }) : ""}</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {exercises?.map((e) => (
          <Link key={e.id} href={`/exercises/${e.id}`} className="flex flex-col rounded-xl border border-zinc-200 bg-white p-3 hover:shadow dark:border-zinc-800 dark:bg-zinc-900">
            <YouTubeThumb url={e.youtube_url} title={e.name} image={(e.image_urls as string[] | null)?.[0]} />
            <p className="mt-2 font-medium leading-snug">{exerciseName(e, lang)}</p>
            {e.name_en && <p className="text-xs text-zinc-500">{lang === "en" ? e.name : e.name_en}</p>}
            <div className="mt-2 flex flex-wrap gap-1">
              {e.muscle_group && <Badge tone="emerald">{t(e.muscle_group)}</Badge>}
              {e.equipment && <Badge>{t(e.equipment)}</Badge>}
              {levelLabel(e.level) && <Badge tone="sky">{t(levelLabel(e.level))}</Badge>}
            </div>
          </Link>
        ))}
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
