import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, PageTitle, TextButton } from "@/components/ui";
import { TrainingTabs } from "@/components/training-tabs";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { ENGINE_EXERCISES, GOAL_LABEL, type Goal } from "@/lib/engine";
import { deleteTemplate, removeGymPref, setGymPref } from "./actions";

const SCORE = [3, 2, 1, -1, -2, -3];

/** The coach's settings for the program engine: the gym's exercise preferences and ready-made profiles. */
export default async function EnginePage({ searchParams }: PageProps<"/programs/settings">) {
  const { error } = await searchParams;
  const { t, lang } = await getI18n();
  const { supabase } = await requireStaff();
  const [settings, templates, exercises] = await Promise.all([
    supabase.from("engine_settings").select("value").eq("key", "prefs").maybeSingle(),
    supabase.from("profile_templates").select("id, name, profile, created_at").order("name"),
    supabase.from("exercises").select("name, name_en").in("name_en", ENGINE_EXERCISES).order("name"),
  ]);
  const missing = settings.error?.code === "42P01" || settings.error?.code === "PGRST205";
  const prefs = Object.entries((settings.data?.value ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const byEn = new Map((exercises.data ?? []).map((e) => [e.name_en!, e]));
  const label = (en: string) => { const e = byEn.get(en); return e ? exerciseName(e, lang) : en; };
  const scoreText = (n: number) => (n > 0 ? t("Προτίμηση +{n}", { n }) : t("Αποφυγή {n}", { n }));

  return (
    <>
      <TrainingTabs active="settings" />
      <PageTitle>{t("Ρυθμίσεις προγραμμάτων")}</PageTitle>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
        {t("Εδώ προσαρμόζετε τη μηχανή στο γυμναστήριό σας. Οι κανόνες ασφαλείας (τραυματισμοί, παθήσεις) δεν αλλάζουν ποτέ.")}{" "}
        <Link className="underline" href="/rules">{t("Όλοι οι κανόνες και οι πηγές")}</Link>
      </p>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {missing && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{t("Τρέξτε το νέο SQL στο Supabase για να ενεργοποιηθούν.")}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Προτιμήσεις ασκήσεων του γυμναστηρίου")}>
          <p className="mb-3 text-sm text-zinc-500">{t("Η μηχανή διαλέγει πιο συχνά τις ασκήσεις με θετικό βαθμό (π.χ. τα μηχανήματα που έχετε) και πιο σπάνια αυτές με αρνητικό. Ισχύει για όλα τα μέλη, μαζί με όσα μαθαίνει από το καθένα.")}</p>
          <form action={setGymPref} className="mb-4 flex flex-wrap items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{t("Άσκηση")}</span>
              <input name="name" list="engine-ex" required className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
              <datalist id="engine-ex">{(exercises.data ?? []).map((e) => <option key={e.name_en} value={exerciseName(e, lang)} />)}</datalist>
            </label>
            <select name="score" defaultValue="2" className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
              {SCORE.map((n) => <option key={n} value={n}>{scoreText(n)}</option>)}
            </select>
            <Button type="submit">{t("Αποθήκευση")}</Button>
          </form>
          <ul className="space-y-1 text-sm">
            {prefs.map(([en, n]) => (
              <li key={en} className="flex items-center justify-between gap-2">
                <span>{label(en)} <span className={n > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}>· {scoreText(n)}</span></span>
                <form action={removeGymPref.bind(null, en)}><TextButton confirm={t("Σίγουρα διαγραφή;")} className="text-xs text-red-600 underline">{t("Διαγραφή")}</TextButton></form>
              </li>
            ))}
            {!prefs.length && <li className="text-zinc-500">{t("Καμία προτίμηση ακόμα.")}</li>}
          </ul>
        </Card>
        <Card title={t("Πρότυπα προφίλ")}>
          <p className="mb-3 text-sm text-zinc-500">{t("Έτοιμα προφίλ (π.χ. «Αρχάριος 3 ημέρες γυμναστήριο», «Ποδοσφαιριστής προετοιμασία»). Τα φτιάχνετε από τη σελίδα «Δημιουργία από το προφίλ» και τα φορτώνετε με ένα κλικ. Δεν κρατούν στοιχεία υγείας.")}</p>
          <ul className="space-y-1 text-sm">
            {(templates.data ?? []).map((x) => {
              const g = (x.profile as { goal?: Goal; days?: number }) ?? {};
              return (
                <li key={x.id} className="flex items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">{x.name}</span>
                    <span className="text-zinc-500"> · {g.goal ? t(GOAL_LABEL[g.goal]) : "—"}{g.days ? ` · ${t("{n} ημέρες", { n: g.days })}` : ""}</span>
                  </span>
                  <form action={deleteTemplate.bind(null, x.id)}><TextButton confirm={t("Σίγουρα διαγραφή;")} className="text-xs text-red-600 underline">{t("Διαγραφή")}</TextButton></form>
                </li>
              );
            })}
            {!templates.data?.length && <li className="text-zinc-500">{t("Κανένα πρότυπο ακόμα.")}</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
