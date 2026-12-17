import Link from "next/link";
import { requireNutrition } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { contentLang } from "@/lib/i18n/core";
import { makeNT, type NT } from "@/lib/i18n/nutrition";
import { requireMember } from "@/lib/member";
import { today } from "@/lib/format";
import {
  DEFAULT_SETTINGS, FOOD, sourcesFor, buildWeek, checkProgress, planTargets, recipesFor, sanitizeSettings, shoppingList, supplements, swapsFor, timingTips,
  type Macro, type PlanRow, type Targets,
} from "@/lib/nutrition";
import { NotLinked } from "../not-linked";
import { Setup } from "./setup";
import { DiaryAdd } from "./diary-add";
import { Shopping } from "./shopping";
import { addWeight, applyCheck, deleteFoodLog, logPlannedMeal, shuffleMeals } from "./actions";

const TABS = [
  ["plan", "🍽️", "Plan"], ["diary", "📒", "Diary"], ["progress", "⚖️", "Progress"], ["shop", "🛒", "Shopping"], ["recipes", "🥘", "Recipes"], ["tips", "💡", "Tips"], ["setup", "⚙️", "Setup"],
] as const;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const card = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";
const todayIndex = () => (new Date(today() + "T00:00:00Z").getUTCDay() + 6) % 7;

export default async function NutritionPage({ searchParams }: PageProps<"/me/nutrition">) {
  await requireNutrition("/me");
  const sp = await searchParams;
  const { lang: uiLang, date } = await getI18n();
  const lang = contentLang(uiLang);
  const nt = makeNT(lang);
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;

  const [{ data: row }, { data: weights }, { data: memberRow }] = await Promise.all([
    supabase.from("nutrition_plans").select("*").eq("member_id", member.id).maybeSingle(),
    supabase.from("measurements").select("measured_on, weight_kg, body_fat_pct").eq("member_id", member.id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(40),
    supabase.from("members").select("birth_date").eq("id", member.id).maybeSingle(),
  ]);
  const plan = row as PlanRow | null;
  const tab = String(sp.tab ?? (plan ? "plan" : "setup"));
  const { settings, targets } = plan ? planTargets(plan) : { settings: sanitizeSettings(DEFAULT_SETTINGS), targets: null };
  const approved = plan?.status === "approved" && targets && !targets.blocked;
  const weighs = (weights ?? []).map((w) => ({ on: w.measured_on as string, kg: Number(w.weight_kg) }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">🥗 {nt("Nutrition")}</h1>
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map(([key, icon, label]) => (
          <Link key={key} href={`/me/nutrition?tab=${key}`} className={`shrink-0 rounded-full px-3 py-2 text-sm ${tab === key ? "bg-emerald-600 font-semibold text-white" : "border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"}`}>
            {icon} {nt(label)}
          </Link>
        ))}
      </nav>

      {sp.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{nt("Something went wrong. Check the numbers and try again.")}</p>}

      {tab === "setup" && (() => {
        const birth = memberRow?.birth_date as string | null;
        const age = birth ? Math.floor((Date.parse(today()) - Date.parse(birth)) / (365.25 * 86400000)) : null;
        const initial = plan ? settings : { ...settings, age: settings.age ?? age, weight_kg: weighs[0]?.kg ?? null, body_fat: weights?.[0]?.body_fat_pct != null ? Number(weights[0].body_fat_pct) : null };
        return <Setup lang={lang} initial={initial} hasPlan={!!plan} />;
      })()}

      {tab === "plan" && <PlanTab nt={nt} plan={plan} targets={targets} approved={!!approved} settings={settings} sp={sp} />}
      {tab === "diary" && <DiaryTab nt={nt} lang={lang} memberId={member.id} supabase={supabase} targets={approved ? targets : null} settings={settings} day={typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today()} fmt={date} />}
      {tab === "progress" && <ProgressTab nt={nt} plan={plan} settings={settings} weighs={weighs} fmt={date} applied={!!sp.applied} />}
      {tab === "shop" && (approved ? <Shopping lang={lang} items={shoppingList(buildWeek(settings, targets!))} /> : <Locked nt={nt} plan={plan} />)}
      {tab === "recipes" && <RecipesTab nt={nt} settings={settings} />}
      {tab === "tips" && targets && <TipsTab nt={nt} lang={lang} settings={settings} targets={targets} />}
      {tab === "tips" && !targets && <Locked nt={nt} plan={plan} />}

      <p className="pt-4 text-[11px] leading-snug text-zinc-400">
        {nt("This plan is general guidance based on published formulas. It is not medical advice and does not replace a registered dietitian or your doctor. If you have a medical condition, are pregnant, or have had an eating disorder, talk to a professional first.")}
      </p>
    </div>
  );
}

function Locked({ nt, plan }: { nt: NT; plan: PlanRow | null }) {
  return (
    <div className={card + " text-sm"}>
      {!plan ? (
        <p>{nt("First fill in your details.")} <Link className="font-semibold text-emerald-700 underline" href="/me/nutrition?tab=setup">{nt("Start")} →</Link></p>
      ) : plan.status === "approved" ? (
        <p>{nt("Your answers need a professional, so there is no meal plan here. Your coach will guide you.")}</p>
      ) : (
        <p>⏳ {nt("Your coach is checking your plan. You will see it here when it is approved.")}</p>
      )}
    </div>
  );
}

function Bars({ nt, target, total }: { nt: NT; target: Macro; total?: Macro }) {
  const rows: [string, keyof Macro, string, string][] = [["Calories", "kcal", "kcal", "bg-emerald-600"], ["Protein", "p", "g", "bg-sky-600"], ["Carbs", "c", "g", "bg-amber-500"], ["Fat", "f", "g", "bg-rose-500"]];
  return (
    <div className="space-y-2">
      {rows.map(([label, k, unit, color]) => {
        const v = total ? Math.round(total[k]) : null;
        const pct = v != null ? Math.min(100, (v / Math.max(target[k], 1)) * 100) : 100;
        return (
          <div key={k}>
            <div className="flex justify-between text-sm"><span>{nt(label)}</span><span className="font-semibold">{v != null ? `${v} / ` : ""}{target[k]} {unit}</span></div>
            <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800"><div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

function Notes({ nt, targets }: { nt: NT; targets: Targets }) {
  if (!targets.notes.length) return null;
  return (
    <div className="space-y-2">
      {targets.notes.map((n, i) => (
        <p key={i} className={`rounded-xl px-3 py-2 text-sm ${n.level === "stop" ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : n.level === "warn" ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}>
          {n.level === "stop" ? "⛔" : n.level === "warn" ? "⚠️" : "ℹ️"} {nt(n.text, n.vars)}
        </p>
      ))}
    </div>
  );
}

function PlanTab({ nt, plan, targets, approved, settings, sp }: { nt: NT; plan: PlanRow | null; targets: Targets | null; approved: boolean; settings: ReturnType<typeof sanitizeSettings>; sp: Record<string, string | string[] | undefined> }) {
  if (!plan || !targets) return <Locked nt={nt} plan={plan} />;
  const day = Math.min(Math.max(Number(sp.day ?? todayIndex()) || 0, 0), 6);
  const week = approved ? buildWeek(settings, targets) : [];
  const d = week[day];
  const mealName = (k: string, i: number) => ({ b: nt("Breakfast"), m: i < 2 ? nt("Lunch") : nt("Dinner"), s: nt("Snack") } as Record<string, string>)[k];
  return (
    <div className="space-y-4">
      {sp.sent && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✅ {nt("Sent to your coach.")}</p>}
      {plan.status === "pending" && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">⏳ {nt("Your coach is checking your plan. You will see your meals when it is approved.")}</p>}
      {plan.status === "changes" && (
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ✏️ {nt("Your coach asked for changes.")} {plan.coach_note && <em>“{plan.coach_note}”</em>} <Link className="font-semibold underline" href="/me/nutrition?tab=setup">{nt("Edit")}</Link>
        </div>
      )}
      {approved && plan.coach_note && <p className="rounded-xl bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-800">💬 {plan.coach_note}</p>}
      <Notes nt={nt} targets={targets} />

      <section className={card}>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">{nt("Daily targets")}</h2>
          <span className="text-xs text-zinc-500">{nt(targets.bmrFormula)} · TDEE {targets.tdee} kcal</span>
        </div>
        <Bars nt={nt} target={targets} />
        <p className="mt-3 text-xs text-zinc-500">
          {nt("Protein {p} g/kg · fat {f}% · fibre {fib} g · water {w} L", { p: targets.pPerKg, f: targets.fatPct, fib: targets.fib, w: targets.water })}
          {targets.adjust ? " · " + nt("2-week correction {n} kcal", { n: (targets.adjust > 0 ? "+" : "") + targets.adjust }) : ""}
        </p>
        {settings.carb_cycling && settings.train_days.length > 0 && settings.train_days.length < 7 && (
          <p className="mt-1 text-xs text-zinc-500">{nt("Training days: {a} kcal ({c} g carbs) · Rest days: {b} kcal ({d} g carbs)", { a: targets.train.kcal, c: targets.train.c, b: targets.rest.kcal, d: targets.rest.c })}</p>
        )}
      </section>

      {d && (
        <>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4">
            {DAYS.map((name, i) => (
              <Link key={name} href={`/me/nutrition?tab=plan&day=${i}`} className={`shrink-0 rounded-lg px-3 py-2 text-sm ${i === day ? "bg-zinc-900 font-semibold text-white dark:bg-white dark:text-zinc-900" : "bg-white dark:bg-zinc-900"}`}>
                {nt(name)}{week[i].train ? " 💪" : ""}
              </Link>
            ))}
          </div>
          <p className="text-sm text-zinc-500">{d.train ? nt("Training day") : nt("Rest day")} · {d.total.kcal} kcal · P {d.total.p} · C {d.total.c} · F {d.total.f}</p>
          {d.meals.map((m, i) => (
            <section key={i} className={card}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {mealName(m.kind, i)}
                  {m.tag === "pre" && <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-800 dark:bg-sky-950 dark:text-sky-200">{nt("before training")}</span>}
                  {m.tag === "post" && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{nt("after training")}</span>}
                </h3>
                <span className="text-xs text-zinc-500">{m.total.kcal} kcal · P {m.total.p} · C {m.total.c} · F {m.total.f}</span>
              </div>
              <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {m.items.map((it) => {
                  const f = FOOD[it.id];
                  const swaps = swapsFor(it, m.kind, settings);
                  return (
                    <li key={it.id} className="py-1.5">
                      <details>
                        <summary className="flex cursor-pointer list-none justify-between gap-2">
                          <span>{nt(f.name)}</span>
                          <span className="shrink-0 font-medium">{it.g} g{f.unit ? ` (≈${Math.max(1, Math.round(it.g / f.unit.g))} ${nt(f.unit.name)})` : ""} <span className="text-zinc-400">⇄</span></span>
                        </summary>
                        {swaps.length > 0 && (
                          <p className="mt-1 text-xs text-zinc-500">{nt("Or swap for")}: {swaps.map((s) => `${nt(FOOD[s.id].name)} ${s.g} g`).join(" · ")}</p>
                        )}
                      </details>
                    </li>
                  );
                })}
              </ul>
              <form action={logPlannedMeal.bind(null, day, i)} className="mt-2">
                <button className={`w-full rounded-lg py-2 text-sm font-medium ${String(sp.logged) === String(i) ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "border border-emerald-600 text-emerald-700 dark:text-emerald-400"}`}>
                  {String(sp.logged) === String(i) ? "✓ " + nt("Saved in your diary") : "✓ " + nt("I ate this")}
                </button>
              </form>
            </section>
          ))}
          <div className="flex gap-2">
            <form action={shuffleMeals} className="flex-1"><button className="w-full rounded-lg border border-zinc-300 py-2 text-sm dark:border-zinc-700">🔀 {nt("Other meals")}</button></form>
            <Link href="/me/nutrition/print" className="flex-1 rounded-lg border border-zinc-300 py-2 text-center text-sm dark:border-zinc-700">📄 {nt("PDF / print")}</Link>
          </div>
        </>
      )}
    </div>
  );
}

async function DiaryTab({ nt, lang, memberId, supabase, targets, settings, day, fmt }: { nt: NT; lang: "el" | "en"; memberId: string; supabase: Awaited<ReturnType<typeof requireMember>>["supabase"]; targets: Targets | null; settings: ReturnType<typeof sanitizeSettings>; day: string; fmt: (d: string) => string }) {
  const { data: logs } = await supabase.from("food_logs").select("id, name, grams, kcal, protein, carbs, fat, source").eq("member_id", memberId).eq("eaten_on", day).order("created_at");
  const total: Macro = (logs ?? []).reduce((a, l) => ({ kcal: a.kcal + Number(l.kcal), p: a.p + Number(l.protein), c: a.c + Number(l.carbs), f: a.f + Number(l.fat) }), { kcal: 0, p: 0, c: 0, f: 0 });
  const idx = (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
  const dayTarget = targets ? (settings.train_days.includes(idx) ? targets.train : targets.rest) : null;
  const shift = (n: number) => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/me/nutrition?tab=diary&date=${shift(-1)}`} className="rounded-lg px-3 py-1 text-lg">‹</Link>
        <span className="font-semibold">{day === today() ? nt("Today") : fmt(day)}</span>
        <Link href={`/me/nutrition?tab=diary&date=${shift(1)}`} className="rounded-lg px-3 py-1 text-lg">›</Link>
      </div>
      <section className={card}>
        {dayTarget ? <Bars nt={nt} target={dayTarget} total={total} /> : <p className="text-sm">{Math.round(total.kcal)} kcal · P {Math.round(total.p)} · C {Math.round(total.c)} · F {Math.round(total.f)}</p>}
      </section>
      <DiaryAdd lang={lang} date={day} />
      <section className={card}>
        {!logs?.length && <p className="text-sm text-zinc-500">{nt("Nothing logged yet. Tick a meal in your plan or add a food above.")}</p>}
        <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
          {logs?.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="block truncate">{l.source === "barcode" ? "🏷️ " : l.source === "usda" ? "🇺🇸 " : ""}{nt(l.name)}</span>
                <span className="text-xs text-zinc-500">{Number(l.grams)} g · {Math.round(Number(l.kcal))} kcal · P {Math.round(Number(l.protein))} · C {Math.round(Number(l.carbs))} · F {Math.round(Number(l.fat))}</span>
              </span>
              <form action={deleteFoodLog.bind(null, l.id, day)}><button className="px-2 text-zinc-400" aria-label={nt("Delete")}>✕</button></form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ProgressTab({ nt, plan, settings, weighs, fmt, applied }: { nt: NT; plan: PlanRow | null; settings: ReturnType<typeof sanitizeSettings>; weighs: { on: string; kg: number }[]; fmt: (d: string) => string; applied: boolean }) {
  const check = plan ? checkProgress(settings, weighs, plan.adjusted_on ?? plan.approved_at?.slice(0, 10) ?? null, today()) : null;
  const last = weighs.slice(0, 10);
  const min = Math.min(...last.map((w) => w.kg)), max = Math.max(...last.map((w) => w.kg));
  return (
    <div className="space-y-4">
      {applied && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✅ {nt("New calories saved. Your meals have been updated.")}</p>}
      <form action={addWeight} className={card + " flex items-end gap-2"}>
        <label className="flex flex-1 flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">{nt("Today's weight (kg)")}</span>
          <input name="kg" inputMode="decimal" required className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
        </label>
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">{nt("Save")}</button>
      </form>
      <p className="text-xs text-zinc-500">{nt("Weigh yourself 1–3 times a week, in the morning, after the toilet, before eating.")}</p>
      {check && (
        <section className={card + " space-y-2 text-sm"}>
          <h2 className="font-semibold">{nt("2-week check")}</h2>
          {check.weeklyKg != null && (
            <p>{nt("Your trend: {a} kg/week · planned: {b} kg/week", { a: (check.weeklyKg > 0 ? "+" : "") + check.weeklyKg.toFixed(2), b: (check.expectedKg > 0 ? "+" : "") + check.expectedKg.toFixed(2) })}</p>
          )}
          <p className="text-zinc-600 dark:text-zinc-400">{nt(check.reason)}</p>
          {check.change !== 0 && check.due && plan?.status === "approved" && (
            <form action={applyCheck}>
              <button className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white">{nt("Apply: {n} kcal a day", { n: (check.change > 0 ? "+" : "") + check.change })}</button>
            </form>
          )}
          {check.change !== 0 && !check.due && <p className="text-xs text-zinc-500">{nt("Next change possible 14 days after the last one.")}</p>}
        </section>
      )}
      {last.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{nt("Weight")}</h2>
          <ul className="space-y-1 text-sm">
            {last.map((w) => (
              <li key={w.on + w.kg} className="flex items-center gap-2">
                <span className="w-24 shrink-0 text-zinc-500">{fmt(w.on)}</span>
                <span className="h-2 flex-1 rounded-full bg-zinc-100 dark:bg-zinc-800"><span className="block h-2 rounded-full bg-emerald-500" style={{ width: `${max > min ? 15 + ((w.kg - min) / (max - min)) * 85 : 60}%` }} /></span>
                <span className="w-16 text-right font-medium">{w.kg} kg</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!plan?.adjust_log?.length && (
        <p className="text-xs text-zinc-500">{nt("Changes so far")}: {plan.adjust_log.map((l) => `${fmt(l.on)} ${l.change > 0 ? "+" : ""}${l.change}`).join(" · ")}</p>
      )}
    </div>
  );
}

function RecipesTab({ nt, settings }: { nt: NT; settings: ReturnType<typeof sanitizeSettings> }) {
  const list = recipesFor(settings);
  return (
    <div className="space-y-3">
      {!list.length && <p className="text-sm text-zinc-500">{nt("No recipes fit your choices yet.")}</p>}
      {list.map((r) => (
        <details key={r.name} className={card}>
          <summary className="flex cursor-pointer items-center justify-between gap-2">
            <span className="font-semibold">{nt(r.name)}</span>
            <span className="shrink-0 text-xs text-zinc-500">{r.kcal} kcal · P {r.p}</span>
          </summary>
          <ul className="mt-2 text-sm">{r.items.map((i) => <li key={i.id}>• {nt(FOOD[i.id].name)} – {i.g} g</li>)}</ul>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{nt(r.steps)}</p>
          <p className="mt-1 text-xs text-zinc-500">{nt("Per serving")}: {r.kcal} kcal · P {r.p} g · C {r.c} g · F {r.f} g</p>
        </details>
      ))}
    </div>
  );
}

function TipsTab({ nt, lang, settings, targets }: { nt: NT; lang: "el" | "en"; settings: ReturnType<typeof sanitizeSettings>; targets: Targets }) {
  const w = settings.weight_kg ?? 70;
  return (
    <div className="space-y-4">
      <section className={card + " space-y-2"}>
        <h2 className="font-semibold">⏱️ {nt("When to eat")}</h2>
        {timingTips(settings, targets).map((t) => (
          <p key={t.title} className="text-sm"><span className="font-medium">{nt(t.title)}:</span> {nt(t.text, t.vars)}</p>
        ))}
      </section>
      <section className={card + " space-y-3"}>
        <h2 className="font-semibold">💊 {nt("Supplements (strong evidence only)")}</h2>
        {supplements(settings).map((s) => (
          <div key={s.name} className="text-sm">
            <p className="font-medium">{nt(s.name)} <span className="text-xs font-normal text-zinc-500">· {nt(s.evidence === "strong" ? "strong evidence" : "moderate evidence")}</span></p>
            <p>{nt(s.dose, { a: Math.round(3 * w), b: Math.round(6 * w) })}</p>
            <p className="text-zinc-600 dark:text-zinc-400">{nt(s.why)}</p>
            {s.skip && <p className="text-amber-700 dark:text-amber-400">⚠️ {nt(s.skip)}</p>}
          </div>
        ))}
        <p className="text-xs text-zinc-500">{nt("Choose products tested by a third party (e.g. Informed Sport). Ask your doctor if you take medicines.")}</p>
      </section>
      <details className={card}>
        <summary className="cursor-pointer font-semibold">📚 {nt("How we calculate (sources)")}</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
          <li>{nt("Resting energy: Mifflin-St Jeor, or Katch-McArdle when body fat is known.")}</li>
          <li>{nt("Daily energy: resting × daily-life factor + training (MET of your sport from the 2024 Compendium × your resting kcal per hour).")}</li>
          <li>{nt("Goal: deficit by weekly rate (max 25%), or surplus for 0.25–0.5% body weight a week (max 20%). Never below your resting energy.")}</li>
          <li>{nt("Protein 1.6–2.2 g/kg (ISSN), fat 20–35%, carbs the rest.")}</li>
        </ol>
        <ul className="mt-3 space-y-1 text-[11px] text-zinc-500">{sourcesFor(lang).map((s) => <li key={s.id}>{s.text}</li>)}</ul>
      </details>
    </div>
  );
}
