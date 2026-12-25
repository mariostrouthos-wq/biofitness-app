"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { Condition, EquipmentKey, Injury, InjuryStatus, Move, Profile, Region } from "@/lib/engine";
import type { GeneratorLabels } from "./labels";
import { box, Chips, Label, numOrNull, Section } from "@/components/form-bits";
import { aiPlan, createFromProfile, nextBlock, previewProgram, saveProfile, saveTemplate, type Preview } from "./actions";

export function Generator({ memberId, initial, consentGiven, ageFromCard, exercises, templates, L, startVariant = 0, ai = false }: {
  memberId: string;
  /** The AI assistant is shown only when the server has an ANTHROPIC_API_KEY; otherwise the form is open. */
  ai?: boolean;
  /** The variant to start from: after an earlier program, the next one, so the new cycle gets other exercises. */
  startVariant?: number;
  templates: { id: string; name: string; profile: Partial<Profile> }[];
  initial: Profile;
  consentGiven: boolean;
  ageFromCard: boolean;
  exercises: { key: string; label: string }[];
  L: GeneratorLabels;
}) {
  const s = L.s;
  const [p, setP] = useState<Profile>(initial);
  const [consent, setConsent] = useState(consentGiven);
  const [variant, setVariant] = useState(startVariant);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, startPreview] = useTransition();
  const [busy, startAction] = useTransition();
  const req = useRef(0);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => { setP((x) => ({ ...x, [k]: v })); setVariant(startVariant); };

  // The preview runs once when the page opens, then only when asked (the button), so typing stays fast.
  const [shown, setShown] = useState<{ p: Profile; variant: number } | null>(null);
  const refresh = (v = variant, prof = p) => {
    const n = ++req.current;
    const snap = { p: prof, variant: v };
    startPreview(async () => {
      const r = await previewProgram(memberId, snap.p, snap.variant);
      if (n === req.current) { setPreview(r); setShown(snap); }
    });
  };
  useEffect(() => { refresh(startVariant); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const stale = !!shown && (shown.p !== p || shown.variant !== variant);
  const another = () => { const v = variant + 1; setVariant(v); refresh(v); };

  const health = p.injuries.length > 0 || p.conditions.length > 0 || !!p.parq_yes || !!p.rehab_warmup?.length;
  const injury = (r: Region) => p.injuries.find((i) => i.region === r);
  const setInjury = (r: Region, patch: Partial<Injury> | null) => {
    const rest = p.injuries.filter((i) => i.region !== r);
    if (!patch) return set("injuries", rest);
    const cur: Injury = injury(r) ?? { region: r, status: "active", pain: null, surgery: false };
    set("injuries", [...rest, { ...cur, ...patch }]);
  };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const label = (key: string) => exercises.find((e) => e.key === key)?.label ?? key;

  // AI assistant: the coach's text becomes the profile; the conversation lets them correct it. The preview follows.
  const [chat, setChat] = useState<{ role: "coach" | "ai"; text: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, startAi] = useTransition();
  const ask = () => {
    const text = draft.trim();
    if (!text) return;
    const turns = [...chat, { role: "coach" as const, text }];
    setChat(turns);
    setDraft("");
    startAi(async () => {
      const r = await aiPlan(p, turns);
      if ("error" in r) { setChat([...turns, { role: "ai", text: "⚠️ " + r.error }]); return; }
      setP(r.profile);
      setVariant(startVariant);
      refresh(startVariant, r.profile);
      setChat([...turns, { role: "ai", text: [r.reply, r.question].filter(Boolean).join("\n") }]);
    });
  };
  const pct = p.progress_pct || 10;
  const goNext = () => startAction(async () => {
    const r = await nextBlock(memberId, pct);
    if ("error" in r) return setMsg({ ok: false, text: r.error });
    const next = { ...r.profile, age: p.age, weight_kg: p.weight_kg };
    setP(next);
    setVariant(0);
    refresh(0, next);
    setMsg({ ok: true, text: `${s.block} ${r.profile.block}` });
  });

  const [tplName, setTplName] = useState("");
  const applyTemplate = (id: string) => {
    const tpl = templates.find((x) => x.id === id);
    // A template holds no health data: the member's injuries, conditions, age and weight stay.
    if (tpl) { setP((x) => ({ ...x, ...tpl.profile, injuries: x.injuries, conditions: x.conditions, parq_yes: x.parq_yes, cleared: x.cleared, age: x.age, weight_kg: x.weight_kg, sex: x.sex, height_cm: x.height_cm })); setVariant(0); }
  };
  const keepTemplate = () => startAction(async () => {
    const r = await saveTemplate(tplName, p);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: s.templateSaved });
    if (!r.error) setTplName("");
  });

  const save = () => startAction(async () => {
    const r = await saveProfile(memberId, p, consent);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: s.saved });
  });
  const create = () => startAction(async () => {
    if (health && !consent) return setMsg({ ok: false, text: s.consentNeeded });
    const r = await createFromProfile(memberId, p, stale ? startVariant : variant, consent);
    if (r?.error) setMsg({ ok: false, text: r.error });
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
      <div className="space-y-3">
        <div className="rounded-xl border border-emerald-300 bg-white p-4 shadow-sm dark:border-emerald-800 dark:bg-zinc-900">
          {ai && <>
          <p className="font-semibold">{s.aiTitle}</p>
          <p className="mt-1 text-xs text-zinc-500">{s.aiHint}</p>
          {chat.length > 0 && (
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
              {chat.map((c, i) => (
                <p key={i} className={`whitespace-pre-line rounded-lg px-3 py-2 ${c.role === "coach" ? "ml-8 bg-emerald-50 dark:bg-emerald-950" : "mr-8 bg-zinc-100 dark:bg-zinc-800"}`}>
                  {c.role === "coach" ? <b>{s.aiYou}: </b> : "🤖 "}{c.text}
                </p>
              ))}
              {thinking && <p className="mr-8 rounded-lg bg-zinc-100 px-3 py-2 text-zinc-500 dark:bg-zinc-800">🤖 {s.aiThinking}</p>}
            </div>
          )}
          <textarea className={`${box} mt-3 min-h-24 w-full`} value={draft} disabled={thinking} aria-label={s.aiTitle}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) ask(); }} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" disabled={thinking || !draft.trim()} onClick={ask} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">{thinking ? s.aiThinking : s.aiSend}</button>
            {chat.length > 0 && <button type="button" disabled={thinking} onClick={() => setChat([])} className="text-sm text-zinc-500 underline">{s.aiClear}</button>}
          </div>
          <p className="mt-2 text-xs text-zinc-500">{s.aiNote}</p>
          </>}
          <div className={ai ? "mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800" : ""}>
            <button type="button" disabled={busy} onClick={goNext} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800">{s.nextBlock.replace("{pct}", String(pct))}</button>
            {(p.block ?? 1) > 1 && <span className="ml-2 text-sm font-medium">{s.block} {p.block}</span>}
            <p className="mt-1 text-xs text-zinc-500">{s.nextBlockHint}</p>
          </div>
        </div>
        <details open={!ai}>
        {ai && <summary className="cursor-pointer rounded-xl border border-zinc-200 bg-white px-4 py-3 font-semibold shadow-sm dark:border-zinc-800 dark:bg-zinc-900">⚙️ {s.advanced}</summary>}
        <div className="mt-3 space-y-3">
        {templates.length > 0 && (
          <select className={`${box} w-full`} value="" aria-label={s.template} onChange={(e) => applyTemplate(e.target.value)}>
            <option value="">📋 {s.loadTemplate}</option>
            {templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        )}
        <Section title={s.main}>
          <Label text={s.goal} wide>
            <select className={box} value={p.goal} onChange={(e) => set("goal", e.target.value as Profile["goal"])}>
              {L.goals.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </Label>
          <Label text={s.level}>
            <select className={box} value={p.level ?? ""} onChange={(e) => set("level", (e.target.value || null) as Profile["level"])}>
              <option value="">{s.levelAuto}</option>
              {L.levels.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </Label>
          <Label text={s.days} wide>
            <Chips value={p.days} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => set("days", v)} />
          </Label>
          <Label text={s.minutes} wide>
            <Chips value={p.minutes} options={[30, 45, 60, 75, 90].map((n) => ({ value: n, label: `${n}′` }))} onChange={(v) => set("minutes", v)} />
          </Label>
          <Label text={s.weeks}>
            <input className={box} inputMode="numeric" placeholder={s.weeksAuto} value={p.weeks ?? ""} onChange={(e) => set("weeks", numOrNull(e.target.value))} />
          </Label>
          <Label text={s.progressPct}>
            <input className={box} inputMode="numeric" value={p.progress_pct ?? ""} onChange={(e) => set("progress_pct", numOrNull(e.target.value))} />
          </Label>
          <div className="sm:col-span-2">
            <Chips value={p.place} options={[{ value: "gym", label: s.gym }, { value: "home", label: s.home }, { value: "outdoor", label: s.outdoor }] as const as { value: Profile["place"]; label: string }[]} onChange={(v) => set("place", v)} />
          </div>
          {p.place === "gym" ? (
            <p className="text-sm text-zinc-500 sm:col-span-2">{s.gymAll}</p>
          ) : (
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{s.equipment}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {L.equipment.map((e) => (
                  <label key={e.value} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" checked={p.equipment.includes(e.value as EquipmentKey)} onChange={() => set("equipment", toggle(p.equipment, e.value as EquipmentKey))} />
                    {e.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="sm:col-span-2">
            <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">{s.injuries}</p>
            <p className="mb-2 text-xs text-zinc-500">{s.injuriesHint}</p>
            <div className="flex flex-wrap gap-2">
              {L.regions.map((r) => {
                const on = !!injury(r.value as Region);
                return (
                  <button key={r.value} type="button" onClick={() => setInjury(r.value as Region, on ? null : { status: "chronic" })}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${on ? "border-amber-600 bg-amber-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{r.label}</button>
                );
              })}
            </div>
            <div className="mt-2 space-y-2">
              {L.regions.filter((r) => injury(r.value as Region)).map((r) => {
                const i = injury(r.value as Region)!;
                return (
                  <div key={r.value} className="rounded-lg border border-amber-200 p-2 text-sm dark:border-amber-900">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-28 shrink-0 font-medium">{r.label}</span>
                      <select className={box} value={i.status} onChange={(e) => setInjury(r.value as Region, { status: e.target.value as InjuryStatus })}>
                        <option value="active">{s.active}</option>
                        <option value="chronic">{s.chronic}</option>
                        <option value="healed">{s.healed}</option>
                      </select>
                    </div>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-zinc-500">{s.details}</summary>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input className={`${box} w-20`} inputMode="numeric" placeholder={s.pain} aria-label={s.pain} value={i.pain ?? ""} onChange={(e) => setInjury(r.value as Region, { pain: numOrNull(e.target.value) })} />
                        <input className={`${box} w-24`} inputMode="numeric" placeholder={s.injuryWeeks} aria-label={s.injuryWeeks} title={s.injuryWeeks} value={i.weeks ?? ""} onChange={(e) => setInjury(r.value as Region, { weeks: numOrNull(e.target.value) })} />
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
                                className={`rounded-md border px-2 py-0.5 text-xs ${on ? "border-amber-600 bg-amber-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{mv.label}</button>
                            );
                          })}
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{s.rehabWarmup}</p>
            <div className="flex flex-wrap gap-2">
              {L.regions.map((r) => {
                const on = (p.rehab_warmup ?? []).includes(r.value as Region);
                return (
                  <button key={r.value} type="button" onClick={() => set("rehab_warmup", toggle(p.rehab_warmup ?? [], r.value as Region).slice(0, 3))}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{r.label}</button>
                );
              })}
            </div>
          </div>
          {health && (
            <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900 sm:col-span-2 dark:bg-amber-950 dark:text-amber-200">
              <input type="checkbox" className="mt-0.5 size-4" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              {s.consent}
            </label>
          )}
        </Section>

        <details open={(p.conditions.length > 0 || !!p.parq_yes || !!p.sport || !!p.target_date || (p.focus ?? []).length > 0 || p.style === "supersets" || p.style === "circuit" || (p.favorites ?? []).length > 0 || (p.never ?? []).length > 0)} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <summary className="cursor-pointer font-semibold">{s.more}</summary>
          <p className="mt-1 text-xs text-zinc-500">{s.moreHint}</p>
          <div className="mt-3 space-y-3">
            <Section title={s.goalSection}>
          <Label text={s.years}>
            <input className={box} inputMode="decimal" value={p.years_training ?? ""} onChange={(e) => set("years_training", numOrNull(e.target.value))} />
          </Label>
          <Label text={s.targetDate}>
            <input className={box} type="date" value={p.target_date ?? ""} onChange={(e) => set("target_date", e.target.value || null)} />
          </Label>
          <Label text={s.sport}>
            <input className={box} list="sports" value={p.sport ?? ""} onChange={(e) => set("sport", e.target.value || null)} />
            <datalist id="sports">{L.sports.map((x) => <option key={x} value={x} />)}</datalist>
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
            <Section title={s.health}>
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-0.5 size-4" checked={!!p.parq_yes} onChange={(e) => set("parq_yes", e.target.checked)} />
            {s.parq}
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="size-4" checked={!!p.cleared} onChange={(e) => set("cleared", e.target.checked)} />
            {s.cleared}
          </label>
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
            <Section title={s.basics}>
          <Label text={s.age}>
            <input className={box} inputMode="numeric" value={p.age ?? ""} readOnly={ageFromCard} onChange={(e) => set("age", numOrNull(e.target.value))} />
          </Label>
          <Label text={s.sex}>
            <select className={box} value={p.sex ?? ""} onChange={(e) => set("sex", (e.target.value || null) as Profile["sex"])}>
              <option value="">{s.unknown}</option>
              <option value="f">{s.female}</option>
              <option value="m">{s.male}</option>
            </select>
          </Label>
          <Label text={s.height}><input className={box} inputMode="numeric" value={p.height_cm ?? ""} onChange={(e) => set("height_cm", numOrNull(e.target.value))} /></Label>
          <Label text={s.weight}><input className={box} inputMode="decimal" value={p.weight_kg ?? ""} onChange={(e) => set("weight_kg", numOrNull(e.target.value))} /></Label>
            </Section>
            <Section title={s.lifestyle} open={false}>
          <Label text={s.sleep}><input className={box} inputMode="decimal" value={p.sleep_hours ?? ""} onChange={(e) => set("sleep_hours", numOrNull(e.target.value))} /></Label>
          <Label text={s.stress}>
            <Chips value={p.stress ?? 0} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} onChange={(v) => set("stress", v)} />
          </Label>
          <Label text={s.job} wide>
            <Chips value={p.job ?? ""} options={[{ value: "", label: s.unknown }, { value: "sedentary", label: s.sedentary }, { value: "active", label: s.activeJob }]} onChange={(v) => set("job", (v || null) as Profile["job"])} />
          </Label>
            </Section>
            <Section title={s.prefs} open={false}>
          <Label text={s.style} wide>
            <Chips value={p.style ?? "normal"} options={[{ value: "normal", label: s.normal }, { value: "supersets", label: s.supersets }, { value: "circuit", label: s.circuit }] as { value: NonNullable<Profile["style"]>; label: string }[]} onChange={(v) => set("style", v)} />
          </Label>
          <ExerciseList text={s.favorites} values={p.favorites ?? []} onChange={(v) => set("favorites", v)} exercises={exercises} label={label} s={s} />
          <ExerciseList text={s.never} values={p.never ?? []} onChange={(v) => set("never", v)} exercises={exercises} label={label} s={s} />
            </Section>
          </div>
        </details>
        </div>
        </details>
      </div>

      <a href="#preview" className="fixed right-4 bottom-4 z-10 rounded-full bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-lg lg:hidden">
        {s.preview} ↓
      </a>
      <div className="space-y-3 lg:sticky lg:top-4">
        <section id="preview" className="scroll-mt-4 rounded-xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900 dark:bg-zinc-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{s.preview}</h2>
            <button type="button" disabled={loading} onClick={() => refresh()} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${stale ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"}`}>
              {loading ? s.updating : s.refresh}
            </button>
          </div>
          {stale && !loading && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{s.stale}</p>}
          {!preview ? (
            <p className="text-sm text-zinc-500">{s.updating}</p>
          ) : (
            <div className={`space-y-4 text-sm ${loading || stale ? "opacity-60" : ""}`}>
              <div>
                <p className="text-base font-semibold">{preview.name}</p>
                <p className="text-zinc-500">{preview.meta}</p>
                {preview.needsClearance && <p className="mt-1 inline-block rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-300">{s.clearance}</p>}
              </div>
              {preview.warnings.length > 0 && (
                <div className="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  <p className="mb-1 font-medium">{s.warnings}</p>
                  <ul className="list-disc space-y-1 pl-5">{preview.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              )}
              {preview.learned.length > 0 && (
                <div className="rounded-lg bg-violet-50 p-3 text-violet-900 dark:bg-violet-950 dark:text-violet-200">
                  <p className="mb-1 font-medium">🧠 {s.learned}</p>
                  <ul className="list-disc space-y-1 pl-5">{preview.learned.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              )}
              {preview.rehab.map((r) => r.programs.length > 0 && (
                <div key={r.region} className="rounded-lg bg-sky-50 p-3 dark:bg-sky-950">
                  <p className="mb-1 font-medium">{s.rehab}: {r.region}</p>
                  <ul className="list-disc pl-5">{r.programs.map((x) => <li key={x.id}><a className="underline" href={`/programs/${x.id}`} target="_blank" rel="noreferrer">{x.name}</a></li>)}</ul>
                </div>
              ))}
              {preview.days.map((d, di) => (
                <div key={di} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <p className="font-medium">{di + 1}. {d.title}</p>
                  {d.muscles.length > 0 && <p className="mb-2 text-xs text-zinc-500">{s.muscles}: {d.muscles.join(", ")}</p>}
                  <ol className="space-y-1.5">
                    {d.items.map((x, i) => (
                      <li key={i} className={x.warm ? "text-zinc-500" : ""}>
                        {x.superset && <span className="mr-1 rounded bg-violet-100 px-1 text-xs font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-300">{x.superset}</span>}
                        <span className={x.warm ? "" : "font-medium"}>{x.name}</span>{" "}
                        <a href={x.video} target="_blank" rel="noreferrer" className="text-xs text-red-600" title={s.video}>▶</a>
                        <span className="text-zinc-500"> · {x.dose}</span>
                        {x.why && <span className="block text-xs text-emerald-700 dark:text-emerald-400">↳ {x.why}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              {preview.checks.length > 0 && (
                <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <p className="mb-1 font-medium">{s.checks}</p>
                  <ul className="space-y-1">
                    {preview.checks.map((c) => (
                      <li key={c.text} className={c.status === "warn" ? "text-amber-700 dark:text-amber-400" : ""}>
                        {c.status === "ok" ? "✓" : c.status === "fixed" ? "🔧" : "⚠️"} {c.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <details>
                <summary className="cursor-pointer font-medium">{s.why}</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">{preview.reasons.map((w) => <li key={w}>{w}</li>)}</ul>
              </details>
              <details>
                <summary className="cursor-pointer font-medium">{s.progression}</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">{preview.progression.map((w) => <li key={w}>{w}</li>)}</ul>
                <p className="mt-2 text-xs text-zinc-500">{preview.phases.join(" · ")}</p>
              </details>
              <details>
                <summary className="cursor-pointer font-medium">{s.weeklySets}</summary>
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">{preview.weeklySets.map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><span className="tabular-nums">{v}</span></li>)}</ul>
              </details>
              {preview.sources.length > 0 && (
                <details>
                  <summary className="cursor-pointer font-medium">{s.sources}</summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs">
                    {preview.sources.map((x) => (
                      <li key={x.id}>
                        <span className="font-medium">{x.short}</span> ({x.grade}): {x.url ? <a className="underline" href={x.url} target="_blank" rel="noreferrer">{x.cite}</a> : x.cite}
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2 text-xs text-zinc-500">{s.grades} · <a className="underline" href="/rules" target="_blank" rel="noreferrer">{s.rulesLink}</a></p>
                </details>
              )}
            </div>
          )}
        </section>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {msg && <p className={`mb-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"}`}>{msg.text}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={another} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">{s.another}</button>
            <button type="button" disabled={busy} onClick={save} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">{s.save}</button>
            <button type="button" disabled={busy || !preview} onClick={create} className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 sm:w-auto">{busy ? s.creating : s.create}</button>
          </div>
          <p className="mt-2 text-xs text-zinc-500">{s.createHint}</p>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <input className={`${box} flex-1`} placeholder={s.templateName} aria-label={s.templateName} value={tplName} onChange={(e) => setTplName(e.target.value)} />
            <button type="button" disabled={busy || !tplName.trim()} onClick={keepTemplate} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800">{s.saveTemplate}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExerciseList({ text, values, onChange, exercises, label, s }: {
  text: string; values: string[]; onChange: (v: string[]) => void; exercises: { key: string; label: string }[]; label: (k: string) => string; s: GeneratorLabels["s"];
}) {
  const [q, setQ] = useState("");
  const id = useId();
  const add = () => {
    const hit = exercises.find((e) => e.label.toLowerCase() === q.trim().toLowerCase() || e.key.toLowerCase() === q.trim().toLowerCase());
    if (hit && !values.includes(hit.key)) onChange([...values, hit.key]);
    setQ("");
  };
  return (
    <div className="flex flex-col gap-1 text-sm sm:col-span-2">
      <span className="text-zinc-600 dark:text-zinc-400">{text}</span>
      <div className="flex gap-2">
        <input className={`${box} min-w-0 flex-1`} list={id} value={q} placeholder={s.pickExercise} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" onClick={add} className="shrink-0 rounded-lg border border-zinc-300 px-3 text-sm dark:border-zinc-700">{s.add}</button>
      </div>
      <datalist id={id}>{exercises.map((e) => <option key={e.key} value={e.label} />)}</datalist>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {values.map((v) => (
            <button key={v} type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
              {label(v)} ✕
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
