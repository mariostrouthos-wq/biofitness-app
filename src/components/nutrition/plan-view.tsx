// Read-only pieces of a nutrition plan, shared by the coach's builder (client), the member's app and the print page.
// No hooks: they render the same on the server and in the browser.
import type { ReactNode } from "react";
import { SHOP_LABEL, citedSources, shoppingList, tr, type Meal, type Msg, type Plan, type PlanDay, type Targets } from "@/lib/nutrition/engine";
import { UI } from "@/lib/nutrition/ui-text";

type Lang = "el" | "en";
const n = (v: number, lang: Lang) => v.toLocaleString(lang === "en" ? "en-GB" : "el-GR");

export function TargetsCard({ t, lang, compact = false }: { t: Targets; lang: Lang; compact?: boolean }) {
  const cell = (label: string, value: ReactNode, sub?: string) => (
    <div className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800/60 print:bg-transparent print:px-1">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
      {sub && <div className="text-[11px] text-zinc-500">{sub}</div>}
    </div>
  );
  const pct = (g: number, k: number) => `${Math.round(((g * k) / t.kcal) * 100)}%`;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cell(UI.kcal[lang], <span className="text-emerald-700 dark:text-emerald-400">{n(t.kcal, lang)}</span>, "kcal")}
        {cell(UI.protein[lang], `${t.protein} g`, `${pct(t.protein, 4)} · ${String(t.protein_gkg).replace(".", lang === "el" ? "," : ".")} g/kg`)}
        {cell(UI.carbs[lang], `${t.carbs} g`, pct(t.carbs, 4))}
        {cell(UI.fat[lang], `${t.fat} g`, pct(t.fat, 9))}
      </div>
      {!compact && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {cell(UI.fiber[lang], `≥ ${t.fiber} g`)}
          {cell(UI.water[lang], `${n(t.water_l, lang)} ${UI.litres[lang]}`)}
          {cell(UI.bmr[lang], `${n(t.bmr, lang)}`, "kcal")}
          {cell(UI.tdee[lang], `${n(t.tdee, lang)}`, "kcal")}
          {cell(UI.bmi[lang], n(t.bmi, lang))}
        </div>
      )}
    </div>
  );
}

function amount(x: Meal["items"][number], lang: Lang) {
  const unit = x.unit && x.count ? `${n(x.count, lang)} ${tr(x.unit, lang)} · ` : "";
  return `${unit}${x.g} g`;
}

export function MealCard({ meal, lang, action }: { meal: Meal; lang: Lang; action?: ReactNode }) {
  return (
    <div className="break-inside-avoid rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-semibold">{tr(meal.name, lang)}</h4>
        <span className="text-xs text-zinc-500">{meal.totals.kcal} kcal · P {meal.totals.p} · C {meal.totals.c} · F {meal.totals.f}</span>
      </div>
      <ul className="space-y-0.5 text-sm">
        {meal.items.map((x, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{tr(x.name, lang)}</span>
            <span className="shrink-0 tabular-nums text-zinc-600 dark:text-zinc-400">{amount(x, lang)}</span>
          </li>
        ))}
      </ul>
      {action && <div className="mt-2 print:hidden">{action}</div>}
    </div>
  );
}

export function DayTotals({ day, t, lang, label }: { day: PlanDay | Plan["avg"]; t: Targets; lang: Lang; label?: string }) {
  const tot = "totals" in day ? day.totals : day;
  const bar = (v: number, target: number) => {
    const off = Math.abs(v - target) / (target || 1);
    return off <= 0.07 ? "text-emerald-700 dark:text-emerald-400" : off <= 0.15 ? "text-amber-700 dark:text-amber-400" : "text-red-700 dark:text-red-400";
  };
  return (
    <p className="text-sm">
      <span className="font-medium">{label ?? UI.total[lang]}:</span>{" "}
      <span className={bar(tot.kcal, t.kcal)}>{tot.kcal}/{t.kcal} kcal</span> ·{" "}
      <span className={bar(tot.p, t.protein)}>P {tot.p}/{t.protein}</span> ·{" "}
      <span className={bar(tot.c, t.carbs)}>C {tot.c}/{t.carbs}</span> ·{" "}
      <span className={bar(tot.f, t.fat)}>F {tot.f}/{t.fat}</span> ·{" "}
      <span className="text-zinc-500">{UI.fiber[lang]} {tot.fb} g</span>
    </p>
  );
}

export function MsgList({ title, msgs, lang, tone = "plain" }: { title: string; msgs: Msg[]; lang: Lang; tone?: "plain" | "warn" }) {
  if (!msgs.length) return null;
  return (
    <div className={tone === "warn" ? "rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" : ""}>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {msgs.map((m, i) => <li key={i}>{tr(m, lang)}</li>)}
      </ul>
    </div>
  );
}

export function ShoppingList({ plan, lang }: { plan: Plan; lang: Lang }) {
  const list = shoppingList(plan);
  const groups = Object.groupBy(list, (x) => x.group);
  return (
    <div>
      <h3 className="mb-2 font-semibold">🛒 {UI.shopping[lang]}</h3>
      <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-3">
        {Object.entries(groups).map(([g, items]) => (
          <div key={g} className="break-inside-avoid">
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{tr(SHOP_LABEL[g as keyof typeof SHOP_LABEL], lang)}</div>
            <ul className="text-sm">
              {items!.map((x) => (
                <li key={x.food} className="flex justify-between gap-2">
                  <span>{tr(x.name, lang)}</span>
                  <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{x.count ? `${x.count} ${tr(x.unit, lang)}` : x.g >= 1000 ? `${n(Math.round(x.g / 100) / 10, lang)} kg` : `${x.g} g`}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Sources({ t, plan, lang }: { t: Targets; plan: Plan; lang: Lang }) {
  const list = citedSources([...t.reasons, ...t.warnings, ...plan.tips], lang);
  return (
    <div className="text-xs text-zinc-600 dark:text-zinc-400">
      <h3 className="mb-1 text-sm font-semibold text-zinc-800 dark:text-zinc-200">📚 {UI.sources[lang]}</h3>
      <p className="mb-1">{UI.dataNote[lang]}</p>
      <ol className="list-decimal space-y-0.5 pl-5">
        {list.map((s) => (
          <li key={s.key}>{s.cite}{s.url && <> <a href={s.url} target="_blank" rel="noreferrer" className="underline print:no-underline">{s.url.replace(/^https?:\/\//, "")}</a></>}</li>
        ))}
      </ol>
      <p className="mt-2 italic">{UI.disclaimer[lang]}</p>
    </div>
  );
}

/** The whole plan: targets, every day (or one), guidance, shopping list and references. */
export function FullPlan({ t, plan, lang, notes, only }: { t: Targets; plan: Plan; lang: Lang; notes?: string | null; only?: number }) {
  const days = only == null ? plan.days.map((d, i) => [d, i] as const) : [[plan.days[only], only] as const].filter(([d]) => d);
  return (
    <div className="space-y-5">
      <TargetsCard t={t} lang={lang} />
      {notes && <div className="whitespace-pre-line rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200"><b>{UI.coachNotes[lang]}:</b> {notes}</div>}
      <MsgList title={`⚠️ ${UI.warnings[lang]}`} msgs={t.warnings} lang={lang} tone="warn" />
      {days.map(([d, i]) => (
        <section key={i} className="space-y-2 break-inside-avoid-page">
          {plan.days.length > 1 && <h3 className="text-lg font-semibold">{UI.day[lang]} {i + 1}</h3>}
          <div className="grid gap-2 sm:grid-cols-2 print:grid-cols-2">
            {d.meals.map((m, j) => <MealCard key={j} meal={m} lang={lang} />)}
          </div>
          <DayTotals day={d} t={t} lang={lang} />
        </section>
      ))}
      <MsgList title={`💡 ${UI.tips[lang]}`} msgs={plan.tips} lang={lang} />
      <MsgList title={`🧮 ${UI.why[lang]}`} msgs={t.reasons} lang={lang} />
      <ShoppingList plan={plan} lang={lang} />
      <Sources t={t} plan={plan} lang={lang} />
    </div>
  );
}
