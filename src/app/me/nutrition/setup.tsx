"use client";

import { useMemo, useState, useTransition } from "react";
import type { Lang } from "@/lib/i18n/core";
import { makeNT } from "@/lib/i18n/nutrition";
import { ALLERGENS, SPORT, SPORTS, SPORT_GROUPS, calcTargets, fold, missingInputs, type Settings } from "@/lib/nutrition";
import { saveSettings } from "./actions";

const box = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900 space-y-3";
const input = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * The nutrition form with a live result. The client uses it in the app (sends to the coach); the coach uses the
 * same form on the member's page (`coach`: own save action and label, result bar at the bottom of the form).
 */
export function Setup({ lang, initial, hasPlan, coach }: { lang: Lang; initial: Settings; hasPlan: boolean; coach?: { save: (json: string) => Promise<void>; label: string } }) {
  const nt = makeNT(lang);
  const [s, setS] = useState<Settings>(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => ({ ...x, [k]: v }));
  const auto = useMemo(() => calcTargets({ ...s, custom_kcal: null, protein_gkg: null, fat_pct: null }), [s]);
  const t = useMemo(() => calcTargets(s), [s]);
  const missing = missingInputs(s);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const Chips = <T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) => (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" onClick={() => onChange(v)} className={`rounded-full px-3 py-2 text-sm ${value === v ? "bg-emerald-600 font-semibold text-white" : "border border-zinc-300 dark:border-zinc-700"}`}>{nt(label)}</button>
      ))}
    </div>
  );
  const Num = ({ label, k, step = 1 }: { label: string; k: "age" | "height_cm" | "weight_kg" | "body_fat"; step?: number }) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{nt(label)}</span>
      <input className={input} inputMode="decimal" type="number" step={step} defaultValue={s[k] ?? ""} onChange={(e) => set(k, e.target.value === "" ? null : Number(e.target.value))} />
    </label>
  );
  const Check = ({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) => (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />{nt(label)}</label>
  );

  return (
    <form action={() => start(() => (coach ? coach.save : saveSettings)(JSON.stringify(s)))} className={`space-y-4 ${coach ? "" : "pb-28"}`}>
      <section className={box}>
        <h2 className="font-semibold">1. {nt("About you")}</h2>
        {Chips({ value: s.sex ?? ("" as "m"), options: [["m", "Male"], ["f", "Female"]], onChange: (v) => set("sex", v) })}
        <div className="grid grid-cols-2 gap-3">
          {Num({ label: "Age", k: "age" })}
          {Num({ label: "Height (cm)", k: "height_cm" })}
          {Num({ label: "Weight (kg)", k: "weight_kg", step: 0.1 })}
          {Num({ label: "Body fat % (optional)", k: "body_fat", step: 0.1 })}
        </div>
      </section>

      <section className={box}>
        <h2 className="font-semibold">2. {nt("Activity")}</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Daily life (without training)")}</p>
        {Chips({ value: s.activity, options: [[1, "Sitting most of the day"], [2, "Light (5–7k steps)"], [3, "Active (7–10k steps)"], [4, "Very active / physical job"]], onChange: (v) => set("activity", v) })}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Training days")}</p>
        <div className="flex gap-1.5">
          {DAYS.map((d, i) => (
            <button key={d} type="button" onClick={() => setS((x) => { const days = toggle(x.train_days, i).sort(); return { ...x, train_days: days, sessions: days.length }; })} className={`flex-1 rounded-lg py-2 text-xs ${s.train_days.includes(i) ? "bg-emerald-600 font-semibold text-white" : "border border-zinc-300 dark:border-zinc-700"}`}>{nt(d)}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">{nt("Minutes per session")}</span>
            <input className={input} type="number" inputMode="numeric" defaultValue={s.minutes} onChange={(e) => set("minutes", Number(e.target.value) || 0)} />
          </label>
        </div>
        <div className="space-y-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">{nt("Main sport / training")}</span>
          <SportSelect lang={lang} value={s.sport} onChange={(v) => setS((x) => ({ ...x, sport: v, train_type: SPORT[v].kind }))} placeholder={nt("Search sport…")} />
          {t && <p className="text-xs text-zinc-500">{nt("{met} MET · about {k} kcal per session above rest", { met: t.met, k: t.sessionKcal })}</p>}
        </div>
        <div className="space-y-2">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Other sports in the week (optional)")}</p>
          {s.extra.map((x, i) => {
            const upd = (v: Partial<typeof x>) => set("extra", s.extra.map((y, j) => (j === i ? { ...y, ...v } : y)));
            return (
              <div key={i} className="space-y-2 rounded-xl border border-zinc-200 p-2 dark:border-zinc-800">
                <SportSelect lang={lang} value={x.sport} onChange={(v) => upd({ sport: v })} placeholder={nt("Search sport…")} />
                <div className="flex items-end gap-2">
                  <label className="flex flex-1 flex-col gap-1 text-xs"><span className="text-zinc-500">{nt("Times per week")}</span>
                    <input className={input} type="number" inputMode="numeric" min={1} max={14} value={x.sessions} onChange={(e) => upd({ sessions: Math.max(1, Number(e.target.value) || 1) })} /></label>
                  <label className="flex flex-1 flex-col gap-1 text-xs"><span className="text-zinc-500">{nt("Minutes per session")}</span>
                    <input className={input} type="number" inputMode="numeric" min={10} max={300} value={x.minutes} onChange={(e) => upd({ minutes: Number(e.target.value) || 0 })} /></label>
                  <button type="button" onClick={() => set("extra", s.extra.filter((_, j) => j !== i))} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{nt("Remove")}</button>
                </div>
              </div>
            );
          })}
          {s.extra.length < 3 && (
            <button type="button" onClick={() => set("extra", [...s.extra, { sport: "football", sessions: 1, minutes: 60 }])} className="rounded-lg border border-dashed border-zinc-400 px-3 py-2 text-sm">+ {nt("Add another sport")}</button>
          )}
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Usually train in the")}</p>
        {Chips({ value: s.train_time, options: [["morning", "Morning"], ["midday", "Midday"], ["evening", "Evening"], ["varies", "It varies"]], onChange: (v) => set("train_time", v) })}
      </section>

      <section className={box}>
        <h2 className="font-semibold">3. {nt("Goal")}</h2>
        {Chips({ value: s.goal, options: [["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Build muscle"], ["recomp", "Lose fat & build muscle"]], onChange: (v) => set("goal", v) })}
        {(s.goal === "lose" || s.goal === "gain") && Chips({ value: s.pace, options: [["slow", "Slow & easy"], ["normal", "Normal"], ["fast", "Fast"]], onChange: (v) => set("pace", v) })}
      </section>

      <section className={box}>
        <h2 className="font-semibold">4. {nt("Your numbers")}</h2>
        <p className="text-xs text-zinc-500">{nt("The algorithm sets these. Move the sliders only if you want your own numbers.")}</p>
        <Slider label={nt("Calories")} unit="kcal" min={1000} max={5000} step={10} value={s.custom_kcal ?? auto?.kcal ?? 2000} auto={s.custom_kcal == null} onChange={(v) => set("custom_kcal", v)} onReset={() => set("custom_kcal", null)} nt={nt} />
        <Slider label={nt("Protein")} unit="g/kg" min={1.2} max={3} step={0.1} value={s.protein_gkg ?? auto?.pPerKg ?? 1.8} auto={s.protein_gkg == null} onChange={(v) => set("protein_gkg", v)} onReset={() => set("protein_gkg", null)} nt={nt} />
        <Slider label={nt("Fat")} unit="%" min={20} max={40} step={1} value={s.fat_pct ?? auto?.fatPct ?? 30} auto={s.fat_pct == null} onChange={(v) => set("fat_pct", v)} onReset={() => set("fat_pct", null)} nt={nt} />
        {Check({ label: "More carbs on training days, fewer on rest days", on: s.carb_cycling, onChange: (v) => set("carb_cycling", v) })}
      </section>

      <section className={box}>
        <h2 className="font-semibold">5. {nt("Food choices")}</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Meals per day")}</p>
        {Chips({ value: s.meals, options: [[3, "3"], [4, "4"], [5, "5"], [6, "6"]], onChange: (v) => set("meals", v) })}
        {Chips({ value: s.diet, options: [["omnivore", "I eat everything"], ["pescatarian", "Fish, no meat"], ["vegetarian", "Vegetarian"], ["vegan", "Vegan"]], onChange: (v) => set("diet", v) })}
        {Check({ label: "Orthodox fasting (no meat, fish, dairy, eggs)", on: s.fasting, onChange: (v) => set("fasting", v) })}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Allergies / intolerances")}</p>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <button key={a} type="button" onClick={() => set("allergies", toggle(s.allergies, a))} className={`rounded-full px-3 py-2 text-sm ${s.allergies.includes(a) ? "bg-red-600 font-semibold text-white" : "border border-zinc-300 dark:border-zinc-700"}`}>{nt(a)}</button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">{nt("Foods you don't like (comma separated, in English, e.g. tuna, broccoli)")}</span>
          <input className={input} defaultValue={s.dislikes.join(", ")} onChange={(e) => set("dislikes", e.target.value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean))} />
        </label>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{nt("Budget")}</p>
        {Chips({ value: s.budget === 1 ? 1 : 2, options: [[1, "Low cost"], [2, "Normal"]], onChange: (v) => set("budget", v) })}
      </section>

      <section className={box}>
        <h2 className="font-semibold">6. {nt("Health (private, only your coach sees it)")}</h2>
        {Check({ label: "Pregnant", on: !!s.health.pregnant, onChange: (v) => set("health", { ...s.health, pregnant: v }) })}
        {Check({ label: "Breastfeeding", on: !!s.health.breastfeeding, onChange: (v) => set("health", { ...s.health, breastfeeding: v }) })}
        {Check({ label: "Diabetes", on: !!s.health.diabetes, onChange: (v) => set("health", { ...s.health, diabetes: v }) })}
        {Check({ label: "High blood pressure", on: !!s.health.hypertension, onChange: (v) => set("health", { ...s.health, hypertension: v }) })}
        {Check({ label: "Kidney disease", on: !!s.health.kidney, onChange: (v) => set("health", { ...s.health, kidney: v }) })}
        {Check({ label: "I have had an eating disorder (anorexia, bulimia, binge eating)", on: !!s.health.ed_history, onChange: (v) => set("health", { ...s.health, ed_history: v }) })}
        {Check({ label: "I often feel I lose control over eating, or I skip meals / make myself sick to control my weight", on: !!s.health.ed_control, onChange: (v) => set("health", { ...s.health, ed_control: v }) })}
      </section>

      {/* Live result, stuck to the bottom above the tab bar */}
      <div className={`${coach ? "sticky bottom-0 rounded-xl border" : "fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] border-t"} z-20 border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95`}>
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            {missing.length ? (
              <span className="text-zinc-500">{nt("Fill in sex, age, height and weight.")}</span>
            ) : t ? (
              <>
                <span className="text-lg font-bold">{t.kcal}</span> kcal · <span className="text-sky-700 dark:text-sky-400">P {t.p}</span> · <span className="text-amber-700 dark:text-amber-400">C {t.c}</span> · <span className="text-rose-700 dark:text-rose-400">F {t.f}</span>
                {t.notes.length > 0 && <span className="block truncate text-xs text-amber-700 dark:text-amber-400">⚠️ {nt(t.notes[0].text, t.notes[0].vars)}</span>}
              </>
            ) : null}
          </div>
          <button disabled={!!missing.length || pending} className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {pending ? "…" : coach ? coach.label : hasPlan ? nt("Save & send to coach") : nt("Send to my coach")}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Every sport, grouped, with a search box (accent-free, Greek or English). */
function SportSelect({ lang, value, onChange, placeholder }: { lang: Lang; value: string; onChange: (v: string) => void; placeholder: string }) {
  const [q, setQ] = useState("");
  const label = (id: string) => (lang === "el" ? SPORT[id].el : SPORT[id].en);
  const f = fold(q.trim());
  const hits = f ? SPORTS.filter((x) => fold(`${x.el} ${x.en}`).includes(f)) : SPORTS;
  return (
    <div className="space-y-1">
      <input className={input} value={q} placeholder={placeholder} onChange={(e) => {
        setQ(e.target.value);
        const g = fold(e.target.value.trim());
        const first = g && SPORTS.find((x) => fold(`${x.el} ${x.en}`).includes(g));
        if (first && !fold(`${SPORT[value].el} ${SPORT[value].en}`).includes(g)) onChange(first.id);
      }} />
      <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
        {!hits.some((x) => x.id === value) && <option value={value}>{label(value)}</option>}
        {SPORT_GROUPS.map((g) => {
          const list = hits.filter((x) => x.group === g.id);
          return list.length ? (
            <optgroup key={g.id} label={lang === "el" ? g.el : g.en}>
              {list.map((x) => <option key={x.id} value={x.id}>{label(x.id)}</option>)}
            </optgroup>
          ) : null;
        })}
      </select>
    </div>
  );
}

function Slider({ label, unit, min, max, step, value, auto, onChange, onReset, nt }: { label: string; unit: string; min: number; max: number; step: number; value: number; auto: boolean; onChange: (v: number) => void; onReset: () => void; nt: (s: string) => string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold">
          {value} {unit} {auto ? <span className="text-xs font-normal text-emerald-600">({nt("auto")})</span> : <button type="button" onClick={onReset} className="text-xs font-normal text-emerald-700 underline">{nt("back to auto")}</button>}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-emerald-600" />
    </div>
  );
}
