import { requireStaff } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { RULES, SOURCES, sourceLabel } from "@/lib/engine";

const GRADE = { A: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", B: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300", C: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" };

/** Every rule of the program engine, with its sources and the grade of the evidence. */
export default async function RulesPage() {
  await requireStaff();
  const { t } = await getI18n();
  return (
    <>
      <PageTitle>{t("Κανόνες της μηχανής και πηγές")}</PageTitle>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">{t("A = θέση επιστημονικού φορέα, οδηγία ή μετα-ανάλυση · B = τυχαιοποιημένες μελέτες · C = συναίνεση ειδικών ή κλινική κρίση")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {RULES.map((g) => (
          <Card key={g.area} title={t(g.area)}>
            <ul className="space-y-2 text-sm">
              {g.rules.map((r) => (
                <li key={r.k}>
                  {t(r.k)} <span className="text-xs text-zinc-500">[{t(sourceLabel(r.src))}]</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
        <div className="lg:col-span-2">
          <Card title={t("Πηγές")}>
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              {Object.values(SOURCES).map((s) => (
                <li key={s.id}>
                  <span className={`mr-1 rounded px-1.5 text-xs font-semibold ${GRADE[s.grade]}`}>{s.grade}</span>
                  <span className="font-medium">{t(s.short)}</span>: {s.url ? <a className="underline" href={s.url} target="_blank" rel="noreferrer">{t(s.cite)}</a> : t(s.cite)}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
