"use client";

import { useState, useTransition } from "react";
import type { Condition, EquipmentKey, Injury, InjuryStatus, Move, Profile, Region } from "@/lib/engine";
import type { GeneratorLabels } from "@/app/(staff)/members/[id]/generate/labels";
import { box, Chips, Label, numOrNull, Section } from "@/components/form-bits";
import { submitQuestionnaire, type TestInput } from "../actions";

type QLabels = GeneratorLabels & {
  q: {
    tests: string; testsHint: string; exercise: string; kg: string; reps: string; addTest: string; noTestable: string;
    note: string; send: string; sending: string; sent: string; lastTests: string;
  };
};

/** The member's own questionnaire: the same profile the engine uses, in plain words, plus strength tests. */
export function Questionnaire({ initial, testable, lastTests, L }: {
  initial: Profile;
  testable: { id: string; label: string }[];
  lastTests: string[];
  L: QLabels;
}) {
  const s = L.s;
  const [p, setP] = useState<Profile>(initial);
  const [consent, setConsent] = useState(false);
  const [tests, setTests] = useState<TestInput[]>(testable.length ? [{ exercise_id: testable[0].id, kg: null, reps: null }] : []);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const health = p.injuries.length > 0 || p.conditions.length > 0 || !!p.parq_yes;
  const injury = (r: Region) => p.injuries.find((i) => i.region === r);
  const setInjury = (r: Region, patch: Partial<Injury> | null) => {
    const rest = p.injuries.filter((i) => i.region !== r);
    if (!patch) return set("injuries", rest);
    const cur: Injury = injury(r) ?? { region: r, status: "active", pain: null, surgery: false };
    set("injuries", [...rest, { ...cur, ...patch }]);
  };
  const setTest = (i: number, patch: Partial<TestInput>) => setTests((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const send = () => start(async () => {
    if (health && !consent) return setMsg({ ok: false, text: s.consentNeeded });
    const r = await submitQuestionnaire(p, consent, tests, note);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: L.q.sent });
    if (!r.error) window.scrollTo({ top: 0, behavior: "smooth" });
  });

  if (msg?.ok) return <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">✓ {msg.text}</p>;

  return (
    <div className="space-y-3">
      <Section title={s.goalSection}>
        <Label text={s.goal} wide>
          <select className={box} value={p.goal} onChange={(e) => set("goal", e.target.value as Profile["goal"])}>
            {L.goals.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </Label>
        <Label text={s.years}>
          <input className={box} inputMode="decimal" value={p.years_training ?? ""} onChange={(e) => set("years_training", numOrNull(e.target.value))} />
        </Label>
        <Label text={s.sport}>
          <input className={box} list="q-sports" value={p.sport ?? ""} onChange={(e) => set("sport", e.target.value || null)} />
          <datalist id="q-sports">{L.sports.map((x) => <option key={x} value={x} />)}</datalist>
        </Label>
        {p.sport && (
          <Label text={s.season}>
            <select className={box} value={p.season ?? ""} onChange={(e) => set("season", (e.target.value || null) as Profile["season"])}>
              <option value="">{s.unknown}</option>
              <option value="off">{s.seasonOff}</option>
              <option value="pre">{s.seasonPre}</option>
              <option value="in">{s.seasonIn}</option>
            </select>
          </Label>
        )}
        <div className="sm:col-span-2">
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{s.focus}</p>
          <div className="flex flex-wrap gap-2">
            {L.focus.map((f) => {
              const on = (p.focus ?? []).includes(f.value);
              return (
                <button key={f.value} type="button" onClick={() => set("focus", toggle(p.focus ?? [], f.value).slice(0, 4))}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{f.label}</button>
              );
            })}
          </div>
        </div>
      </Section>

      <Section title={s.time}>
        <Label text={s.days} wide>
          <Chips value={p.days} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => set("days", v)} />
        </Label>
        <Label text={s.minutes} wide>
          <Chips value={p.minutes} options={[30, 45, 60, 75, 90].map((n) => ({ value: n, label: `${n}′` }))} onChange={(v) => set("minutes", v)} />
        </Label>
      </Section>

      <Section title={s.place}>
        <div className="sm:col-span-2">
          <Chips value={p.place} options={[{ value: "gym", label: s.gym }, { value: "home", label: s.home }, { value: "outdoor", label: s.outdoor }] as { value: Profile["place"]; label: string }[]} onChange={(v) => set("place", v)} />
        </div>
        {p.place !== "gym" && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{s.equipment}</legend>
            <div className="grid grid-cols-2 gap-2">
              {L.equipment.map((e) => (
                <label key={e.value} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4" checked={p.equipment.includes(e.value as EquipmentKey)} onChange={() => set("equipment", toggle(p.equipment, e.value as EquipmentKey))} />
                  {e.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </Section>

      <Section title={s.health}>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="mt-0.5 size-4" checked={!!p.parq_yes} onChange={(e) => set("parq_yes", e.target.checked)} />
          {s.parq}
        </label>
        {p.parq_yes && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="size-4" checked={!!p.cleared} onChange={(e) => set("cleared", e.target.checked)} />
            {s.cleared}
          </label>
        )}
        <div className="space-y-3 sm:col-span-2">
          {L.regions.map((r) => {
            const i = injury(r.value as Region);
            return (
              <div key={r.value} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-28 shrink-0">{r.label}</span>
                  <select className={box} value={i?.status ?? ""} onChange={(e) => setInjury(r.value as Region, e.target.value ? { status: e.target.value as InjuryStatus } : null)}>
                    <option value="">{s.none}</option>
                    <option value="active">{s.active}</option>
                    <option value="chronic">{s.chronic}</option>
                    <option value="healed">{s.healed}</option>
                  </select>
                </div>
                {i && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-zinc-50 p-2 dark:bg-zinc-950">
                    <input className={`${box} w-24`} inputMode="numeric" placeholder={s.pain} aria-label={s.pain} value={i.pain ?? ""} onChange={(e) => setInjury(r.value as Region, { pain: numOrNull(e.target.value) })} />
                    <input className={`${box} w-24`} inputMode="numeric" placeholder={s.injuryWeeks} aria-label={s.injuryWeeks} value={i.weeks ?? ""} onChange={(e) => setInjury(r.value as Region, { weeks: numOrNull(e.target.value) })} />
                    <label className="flex items-center gap-1">
                      <input type="checkbox" className="size-4" checked={!!i.surgery} onChange={(e) => setInjury(r.value as Region, { surgery: e.target.checked })} />
                      {s.surgery}
                    </label>
                    <div className="flex w-full flex-wrap items-center gap-1">
                      <span className="text-xs text-zinc-500">{s.moves}</span>
                      {L.moves.map((mv) => {
                        const on = (i.moves ?? []).includes(mv.value as Move);
                        return (
                          <button key={mv.value} type="button" onClick={() => setInjury(r.value as Region, { moves: toggle(i.moves ?? [], mv.value as Move) })}
                            className={`rounded-md border px-2 py-1 text-xs ${on ? "border-amber-600 bg-amber-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{mv.label}</button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{s.conditions}</legend>
          <div className="grid grid-cols-2 gap-2">
            {L.conditions.map((c) => (
              <label key={c.value} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" checked={p.conditions.includes(c.value as Condition)} onChange={() => set("conditions", toggle(p.conditions, c.value as Condition))} />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title={s.lifestyle} open={false}>
        <Label text={s.sleep}><input className={box} inputMode="decimal" value={p.sleep_hours ?? ""} onChange={(e) => set("sleep_hours", numOrNull(e.target.value))} /></Label>
        <Label text={s.stress}>
          <Chips value={p.stress ?? 0} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => set("stress", v)} />
        </Label>
        <Label text={s.job} wide>
          <Chips value={p.job ?? ""} options={[{ value: "", label: s.unknown }, { value: "sedentary", label: s.sedentary }, { value: "active", label: s.activeJob }]} onChange={(v) => set("job", (v || null) as Profile["job"])} />
        </Label>
        <Label text={s.style} wide>
          <Chips value={p.style ?? "normal"} options={[{ value: "normal", label: s.normal }, { value: "supersets", label: s.supersets }, { value: "circuit", label: s.circuit }] as { value: NonNullable<Profile["style"]>; label: string }[]} onChange={(v) => set("style", v)} />
        </Label>
      </Section>

      <Section title={L.q.tests} open={testable.length > 0}>
        <p className="text-sm text-zinc-600 sm:col-span-2 dark:text-zinc-400">{testable.length ? L.q.testsHint : L.q.noTestable}</p>
        {tests.map((x, i) => (
          <div key={i} className="flex items-end gap-2 sm:col-span-2">
            <Label text={L.q.exercise}>
              <select className={box} value={x.exercise_id} onChange={(e) => setTest(i, { exercise_id: e.target.value })}>
                {testable.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
              </select>
            </Label>
            <Label text={L.q.kg}><input className={`${box} w-20`} inputMode="decimal" value={x.kg ?? ""} onChange={(e) => setTest(i, { kg: numOrNull(e.target.value) })} /></Label>
            <Label text={L.q.reps}><input className={`${box} w-16`} inputMode="numeric" value={x.reps ?? ""} onChange={(e) => setTest(i, { reps: numOrNull(e.target.value) })} /></Label>
          </div>
        ))}
        {testable.length > 0 && tests.length < 6 && (
          <button type="button" onClick={() => setTests((l) => [...l, { exercise_id: testable[Math.min(l.length, testable.length - 1)].id, kg: null, reps: null }])} className="justify-self-start text-sm font-medium text-emerald-700 underline dark:text-emerald-400">
            {L.q.addTest}
          </button>
        )}
        {lastTests.length > 0 && (
          <div className="text-xs text-zinc-500 sm:col-span-2">
            <p className="font-medium">{L.q.lastTests}</p>
            <ul>{lastTests.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}
      </Section>

      <label className="block text-sm">
        <span className="text-zinc-600 dark:text-zinc-400">{L.q.note}</span>
        <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
      </label>
      {health && (
        <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <input type="checkbox" className="mt-0.5 size-4" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          {s.consent}
        </label>
      )}
      {msg && !msg.ok && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{msg.text}</p>}
      <button type="button" disabled={busy} onClick={send} className="w-full rounded-xl bg-emerald-600 py-3 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
        {busy ? L.q.sending : L.q.send}
      </button>
    </div>
  );
}
