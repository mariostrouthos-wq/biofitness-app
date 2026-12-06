"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { box, Chips, Label, numOrNull, Section } from "@/components/form-bits";
import { DayTotals, MealCard, MsgList, ShoppingList, Sources, TargetsCard } from "@/components/nutrition/plan-view";
import {
  AVOID_LABEL, CONDITION_LABEL, DIET_LABEL, FOODS, GOAL_LABEL, JOB_LABEL, PACE_LABEL, TRAIN_LABEL,
  buildPlan, calcTargets, sanitizeInput, tr, type Avoid, type Condition, type Input,
} from "@/lib/nutrition/engine";
import { UI } from "@/lib/nutrition/ui-text";
import { saveNutritionPlan } from "./actions";

type Lang = "el" | "en";

/** The coach's form with a live preview: the engine runs in the browser, so every change shows at once. */
export function NutritionBuilder({ memberId, memberName, initial, lang, canSave }: { memberId: string; memberName: string; initial: Input; lang: Lang; canSave: boolean }) {
  const u = (k: keyof typeof UI) => UI[k][lang];
  const router = useRouter();
  const [inp, setInp] = useState<Input>(initial);
  const [day, setDay] = useState(0);
  const [name, setName] = useState(`${u("title")} · ${memberName}`);
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const set = <K extends keyof Input>(k: K, v: Input[K]) => { setInp((x) => ({ ...x, [k]: v })); setMsg(null); };
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const { targets, plan } = useMemo(() => {
    const clean = sanitizeInput(inp);
    const targets = calcTargets(clean);
    return { targets, plan: buildPlan(clean, targets) };
  }, [inp]);
  const shown = Math.min(day, plan.days.length - 1);
  const opts = <T extends string>(labels: Record<T, { el: string; en: string }>) =>
    (Object.keys(labels) as T[]).map((k) => ({ value: k, label: tr(labels[k], lang) }));
  const numField = (k: "age" | "height_cm" | "weight_kg" | "train_minutes", label: string) => (
    <Label text={label}>
      <input className={box} inputMode="decimal" defaultValue={inp[k]} onChange={(e) => { const v = numOrNull(e.target.value); if (v != null && !Number.isNaN(v)) set(k, v); }} />
    </Label>
  );

  const save = () => start(async () => {
    const r = await saveNutritionPlan(memberId, inp, name, notes);
    setMsg(r.ok ? { ok: true, text: u("saved") } : { ok: false, text: r.error ?? "" });
    if (r.ok) router.refresh();
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="space-y-3">
        <Section title={u("person")}>
          <Label text={u("sex")} wide><Chips value={inp.sex} options={[{ value: "m", label: u("male") }, { value: "f", label: u("female") }]} onChange={(v) => set("sex", v)} /></Label>
          {numField("age", u("age"))}
          {numField("height_cm", u("height"))}
          {numField("weight_kg", u("weight"))}
          <Label text={u("bodyFat")}>
            <input className={box} inputMode="decimal" defaultValue={inp.body_fat ?? ""} onChange={(e) => set("body_fat", numOrNull(e.target.value))} />
          </Label>
        </Section>

        <Section title={u("activity")}>
          <Label text={u("job")} wide><Chips value={inp.job} options={opts(JOB_LABEL)} onChange={(v) => set("job", v)} /></Label>
          <Label text={u("trainDays")} wide><Chips value={inp.train_days} options={[0, 1, 2, 3, 4, 5, 6, 7].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set("train_days", v)} /></Label>
          {numField("train_minutes", u("trainMinutes"))}
          <Label text={u("trainType")} wide><Chips value={inp.train_type} options={opts(TRAIN_LABEL)} onChange={(v) => set("train_type", v)} /></Label>
        </Section>

        <Section title={u("goalSection")}>
          <Label text={u("goalSection")} wide><Chips value={inp.goal} options={opts(GOAL_LABEL)} onChange={(v) => set("goal", v)} /></Label>
          {["lose", "recomp", "gain", "perform"].includes(inp.goal) && (
            <Label text={u("pace")} wide><Chips value={inp.pace} options={opts(PACE_LABEL)} onChange={(v) => set("pace", v)} /></Label>
          )}
        </Section>

        <Section title={u("food")}>
          <Label text={u("diet")} wide><Chips value={inp.diet} options={opts(DIET_LABEL)} onChange={(v) => set("diet", v)} /></Label>
          <Label text={u("meals")}><Chips value={inp.meals} options={[3, 4, 5, 6].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set("meals", v)} /></Label>
          <Label text={u("days")}><Chips value={inp.days} options={[1, 3, 5, 7].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => { set("days", v); setDay(0); }} /></Label>
          <Label text={u("avoid")} wide>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(AVOID_LABEL) as Avoid[]).map((a) => (
                <button key={a} type="button" onClick={() => set("avoid", toggle(inp.avoid, a))}
                  className={`rounded-lg border px-2.5 py-1.5 text-sm ${inp.avoid.includes(a) ? "border-red-600 bg-red-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>
                  {tr(AVOID_LABEL[a], lang)}
                </button>
              ))}
            </div>
          </Label>
          <details className="sm:col-span-2">
            <summary className="cursor-pointer text-sm text-zinc-600 dark:text-zinc-400">{u("dislikes")} {inp.dislikes.length ? `(${inp.dislikes.length})` : ""}</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FOODS.map((f) => (
                <button key={f.id} type="button" onClick={() => set("dislikes", toggle(inp.dislikes, f.id))}
                  className={`rounded-md border px-2 py-1 text-xs ${inp.dislikes.includes(f.id) ? "border-red-600 bg-red-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>
                  {tr(f.name, lang)}
                </button>
              ))}
            </div>
          </details>
        </Section>

        <Section title={u("health")} open={inp.conditions.length > 0}>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            {(Object.keys(CONDITION_LABEL) as Condition[]).map((c) => (
              <button key={c} type="button" onClick={() => set("conditions", toggle(inp.conditions, c))}
                className={`rounded-lg border px-2.5 py-1.5 text-sm ${inp.conditions.includes(c) ? "border-amber-600 bg-amber-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>
                {tr(CONDITION_LABEL[c], lang)}
              </button>
            ))}
          </div>
        </Section>

        <Section title={u("advanced")} open={!!(inp.kcal || inp.protein_gkg)}>
          <Label text={u("kcalOverride")}>
            <input className={box} inputMode="numeric" defaultValue={inp.kcal ?? ""} placeholder={String(targets.kcal)} onChange={(e) => set("kcal", numOrNull(e.target.value))} />
          </Label>
          <Label text={u("proteinOverride")}>
            <input className={box} inputMode="decimal" defaultValue={inp.protein_gkg ?? ""} placeholder={String(targets.protein_gkg)} onChange={(e) => set("protein_gkg", numOrNull(e.target.value))} />
          </Label>
        </Section>

        <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-zinc-900">
          <Label text={u("planName")}><input className={box} value={name} onChange={(e) => setName(e.target.value)} /></Label>
          <Label text={u("coachNotes")}><textarea className={box} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Label>
          <button type="button" disabled={!canSave || busy} onClick={save}
            className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
            {busy ? u("saving") : u("save")}
          </button>
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700"}`}>{msg.text}</p>}
        </div>
      </div>

      <div className="min-w-0 space-y-5">
        <TargetsCard t={targets} lang={lang} />
        <MsgList title={`⚠️ ${u("warnings")}`} msgs={targets.warnings} lang={lang} tone="warn" />
        <div className="flex flex-wrap items-center gap-2">
          {plan.days.length > 1 && plan.days.map((_, i) => (
            <button key={i} type="button" onClick={() => setDay(i)}
              className={`rounded-lg border px-3 py-1.5 text-sm ${i === shown ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>
              {u("day")} {i + 1}
            </button>
          ))}
          <button type="button" onClick={() => set("seed", inp.seed + 1)} className="ml-auto rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">{u("newVariant")}</button>
        </div>
        {plan.days[shown] && (
          <div className="space-y-2">
            <div className="grid gap-2 xl:grid-cols-2">
              {plan.days[shown].meals.map((m, j) => (
                <MealCard key={j} meal={m} lang={lang} action={
                  <button type="button" className="text-xs text-emerald-700 underline dark:text-emerald-400"
                    onClick={() => set("swaps", { ...inp.swaps, [`${shown}.${j}`]: (inp.swaps[`${shown}.${j}`] ?? 0) + 1 })}>
                    {u("another")}
                  </button>
                } />
              ))}
            </div>
            <DayTotals day={plan.days[shown]} t={targets} lang={lang} />
            {plan.days.length > 1 && <DayTotals day={plan.avg} t={targets} lang={lang} label={u("avg")} />}
          </div>
        )}
        <MsgList title={`💡 ${u("tips")}`} msgs={plan.tips} lang={lang} />
        <MsgList title={`🧮 ${u("why")}`} msgs={targets.reasons} lang={lang} />
        <ShoppingList plan={plan} lang={lang} />
        <Sources t={targets} plan={plan} lang={lang} />
      </div>
    </div>
  );
}
