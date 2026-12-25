import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Badge, fold, goals, isRehabProtocol, levelLabel, programLevels } from "@/lib/library";
import { ErrorNote } from "@/components/ui";
import { TrainingTabs } from "@/components/training-tabs";
import { SubmitButton } from "@/components/submit-button";
import { createTemplateFromFilters } from "../members/[id]/generate/actions";
import { NewProgramForm } from "./new-program-form";
import { getI18n } from "@/lib/i18n/server";

type Program = {
  id: string;
  name: string;
  description: string | null;
  library_key: string | null;
  level: string | null;
  goal: string | null;
  sport: string | null;
  condition: string | null;
  days_per_week: number | null;
  duration_weeks: number | null;
  program_days: { count: number }[];
};

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : "");
const SECTIONS = [
  { key: "general", title: "Γενικά προγράμματα", test: (p: Program) => !p.sport && !p.condition },
  { key: "sport", title: "Ανά άθλημα", test: (p: Program) => !!p.sport },
  { key: "rehab", title: "Πρωτόκολλα αποκατάστασης (Mass General Brigham, Brigham and Women's, UW Health)", test: (p: Program) => isRehabProtocol(p.library_key) },
  { key: "condition", title: "Ειδικές ανάγκες, παθήσεις και ηλικίες", test: (p: Program) => !p.sport && !!p.condition && !isRehabProtocol(p.library_key) },
];

export default async function ProgramsPage({ searchParams }: PageProps<"/programs">) {
  const { t } = await getI18n();
  const { supabase } = await requireStaff();
  const sp = await searchParams;
  const q = one(sp.q);
  const level = one(sp.level);
  const goal = one(sp.goal);
  const kind = one(sp.kind);
  const sport = one(sp.sport);
  const days = Number(one(sp.days)) || 0;
  const page = Math.max(1, Number(one(sp.page)) || 1);
  // The library holds 1,000+ templates: ask for more than PostgREST's default 1,000 rows.
  const { data } = await supabase
    .from("programs")
    .select("id, name, description, library_key, level, goal, sport, condition, days_per_week, duration_weeks, program_days(count)")
    .eq("is_template", true)
    .order("name")
    .range(0, 4999);
  const all = (data ?? []) as unknown as Program[];
  const sports = [...new Set(all.map((p) => p.sport).filter(Boolean) as string[])].sort((a, b) => t(a).localeCompare(t(b)));

  const terms = fold(q).split(/\s+/).filter(Boolean);
  const filtered = all.filter((p) => {
    // Search matches both the Greek text and its English translation.
    const fields = [p.name, p.description, p.goal, p.sport, p.condition, levelLabel(p.level)].filter(Boolean) as string[];
    const hay = fold([...fields, ...fields.map((f) => t(f))].join(" "));
    return (
      terms.every((t) => hay.includes(t)) &&
      (!level || p.level === level) &&
      (!goal || p.goal === goal) &&
      (!sport || p.sport === sport) &&
      (!days || p.days_per_week === days) &&
      (!kind || SECTIONS.find((s) => s.key === kind)?.test(p))
    );
  });
  // Without a section filter each section shows a preview; with one, the full list in pages.
  const PREVIEW = 12;
  const PER_PAGE = 60;
  const params = { q, level, goal, sport, days: days ? String(days) : "", kind };
  const href = (over: Record<string, string>) => {
    const u = new URLSearchParams(Object.entries({ ...params, ...over }).filter(([, v]) => v));
    return `/programs${u.size ? `?${u}` : ""}`;
  };
  const anyFilter = !!(q || level || goal || sport || days);
  const select = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <>
      <TrainingTabs active="programs" />
      <ErrorNote message={one(sp.error) || null} />

      <details className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30" open={!!one(sp.new)}>
        <summary className="cursor-pointer font-semibold text-emerald-700 dark:text-emerald-400">{t("+ Νέο πρόγραμμα")}</summary>
        <div className="mt-3"><NewProgramForm /></div>
      </details>

      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder={t("Αναζήτηση: π.χ. ποδόσφαιρο, μέση, χιαστός, εγκυμοσύνη, αρχάριος…")} className="min-w-64 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
        <select name="kind" defaultValue={kind} className={select}>
          <option value="">{t("Όλα")}</option>
          {SECTIONS.map((s) => <option key={s.key} value={s.key}>{t(s.title)}</option>)}
        </select>
        <select name="level" defaultValue={level} className={select}>
          <option value="">{t("Κάθε επίπεδο")}</option>
          {Object.entries(programLevels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </select>
        <select name="goal" defaultValue={goal} className={select}>
          <option value="">{t("Κάθε στόχος")}</option>
          {goals.map((g) => <option key={g} value={g}>{t(g)}</option>)}
        </select>
        <select name="sport" defaultValue={sport} className={select}>
          <option value="">{t("Κάθε άθλημα")}</option>
          {sports.map((g) => <option key={g} value={g}>{t(g)}</option>)}
        </select>
        <select name="days" defaultValue={days || ""} className={select}>
          <option value="">{t("Ημέρες/εβδ.")}</option>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{t("{n} φορές/εβδ.", { n })}</option>)}
        </select>
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">{t("Αναζήτηση")}</button>
        {(q || level || goal || kind || sport || days > 0) && <Link href="/programs" className="self-center text-sm text-zinc-500 underline">{t("Καθαρισμός")}</Link>}
      </form>

      <form action={createTemplateFromFilters} className={`mb-5 rounded-xl border p-4 ${anyFilter && !filtered.length ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}>
        {Object.entries({ goal, level, days: days ? String(days) : "", sport, q }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <p className="font-semibold">
          {anyFilter && !filtered.length ? t("Δεν υπάρχει έτοιμο πρόγραμμα με αυτά τα κριτήρια: η εφαρμογή το φτιάχνει.") : t("✍️ Γράψε τι πρόγραμμα θέλεις και η εφαρμογή το φτιάχνει")}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          {t("Π.χ. «γυναίκα 45, πόνος στη μέση, 3 μέρες, απώλεια βάρους, 45 λεπτά» ή «ποδοσφαιριστής 19, προετοιμασία, δύναμη και ταχύτητα, χειρουργείο χιαστού πριν 2 χρόνια». Λαμβάνονται υπόψη φύλο, ηλικία, στόχος, επίπεδο, ημέρες, λεπτά, εβδομάδες, τραυματισμοί, παθήσεις, άθλημα, εξοπλισμός και μύες για έμφαση.")}
          {anyFilter ? " " + t("Τα φίλτρα που διάλεξες ισχύουν κι αυτά: {list}.", { list: [goal ? t(goal) : null, levelLabel(level) ? t(levelLabel(level)!) : null, days ? t("{n} φορές/εβδ.", { n: Math.min(days, 6) }) : null, sport ? t(sport) : null].filter(Boolean).join(" · ") || "—" }) : ""}
        </p>
        <textarea name="wish" rows={2} defaultValue={q && !sport ? q : ""} className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" placeholder={t("Γράψε εδώ…")} />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <SubmitButton pending={t("Δημιουργία…")}>{t("✨ Δημιούργησε το πρόγραμμα")}</SubmitButton>
          <span className="text-xs text-zinc-500">{t("Μπαίνει στα έτοιμα προγράμματα και το αλλάζεις ή το αναθέτεις όπως κάθε άλλο.")}</span>
        </div>
      </form>
      <p className="mb-4 text-sm text-zinc-500">
        {t("Ανάθεση σε μέλος γίνεται από τη σελίδα του προγράμματος ή από την καρτέλα του μέλους: κάθε μέλος παίρνει δικό του αντίγραφο που προσαρμόζεις ελεύθερα.")}
      </p>

      {SECTIONS.map((s) => {
        const found = filtered.filter(s.test);
        if (!found.length) return null;
        const pages = Math.ceil(found.length / PER_PAGE);
        const current = Math.min(page, pages);
        const list = kind ? found.slice((current - 1) * PER_PAGE, current * PER_PAGE) : found.slice(0, PREVIEW);
        return (
          <section key={s.key} className="mb-6">
            <h2 className="mb-3 text-lg font-semibold">{t(s.title)} <span className="text-sm font-normal text-zinc-400">{found.length}</span></h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <Link key={p.id} href={`/programs/${p.id}`} className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 hover:shadow dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-medium leading-snug">{t(p.name)}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {levelLabel(p.level) && <Badge tone="sky">{t(levelLabel(p.level))}</Badge>}
                    {p.goal && <Badge tone="emerald">{t(p.goal)}</Badge>}
                    {p.sport && <Badge>{t(p.sport)}</Badge>}
                    {p.condition && <Badge tone="amber">{t(p.condition)}</Badge>}
                  </div>
                  {p.description && <p className="mt-2 line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">{t(p.description)}</p>}
                  <p className="mt-auto pt-2 text-xs text-zinc-500">
                    {p.days_per_week ? t("{n} φορές/εβδ. · ", { n: p.days_per_week }) : ""}
                    {p.program_days[0]?.count ?? 0}{" "}
                    {isRehabProtocol(p.library_key) ? t("φάσεις") : p.program_days[0]?.count === 1 ? t("ημέρα") : t("ημέρες")}
                    {p.duration_weeks ? " · " + t("{n} εβδομάδες", { n: p.duration_weeks }) : ""}
                    {p.library_key ? " · " + t("έτοιμο") : ""}
                  </p>
                </Link>
              ))}
            </div>
            {!kind && found.length > PREVIEW && (
              <Link href={href({ kind: s.key })} className="mt-3 inline-block text-sm font-medium text-emerald-700 underline dark:text-emerald-400">
                {t("Δείτε όλα ({n}) →", { n: found.length })}
              </Link>
            )}
            {kind && pages > 1 && (
              <div className="mt-4 flex items-center gap-4 text-sm">
                {current > 1 && <Link href={href({ page: String(current - 1) })} className="underline">{t("← Προηγούμενη")}</Link>}
                <span className="text-zinc-500">{t("Σελίδα {page} από {pages}", { page: current, pages })}</span>
                {current < pages && <Link href={href({ page: String(current + 1) })} className="underline">{t("Επόμενη →")}</Link>}
              </div>
            )}
          </section>
        );
      })}
      {!filtered.length && <p className="text-sm text-zinc-500">{t("Δεν βρέθηκαν προγράμματα.")}</p>}

    </>
  );
}
