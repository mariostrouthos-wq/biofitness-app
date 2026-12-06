"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decodeTanita, parseTanita, type BodyField, type TanitaParse, type TanitaReading } from "@/lib/tanita";
import { saveMyTanitaReadings, saveTanitaReadings, type SaveResult } from "@/lib/body-actions";
import { memberMatches, type PickerMember } from "@/components/member-picker";
import type { TanitaImportLabels } from "@/components/tanita-labels";

type Mode = { kind: "member"; memberId: string } | { kind: "bulk"; members: PickerMember[] } | { kind: "self" };

const SHOWN: BodyField[] = ["weight_kg", "body_fat_pct", "muscle_mass_kg", "visceral_fat", "metabolic_age"];
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// Greek letters to Latin, so a name written in Latin letters in the file matches the Greek name in the app.
const GR: Record<string, string> = { α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", φ: "f", χ: "ch", ψ: "ps", ω: "o" };
const latin = (s: string) => [...fold(s)].map((c) => GR[c] ?? c).join("").replace(/o[uy]/g, "u").replace(/y/g, "i").replace(/ch/g, "h").replace(/[^a-z ]/g, "");
const personKey = (r: TanitaReading) => r.person.email || r.person.id || r.person.name || "";

/** Best guess of the member a person in the file is: same email, then same name (any word order). */
function guess(members: PickerMember[], p: TanitaReading["person"]) {
  if (p.email) {
    const m = members.find((x) => x.email?.toLowerCase() === p.email);
    if (m) return m.id;
  }
  if (p.name) {
    const words = latin(p.name).split(" ").sort().join(" ");
    const m = members.find((x) => latin(x.full_name).split(" ").sort().join(" ") === words);
    if (m) return m.id;
  }
  return "";
}

/**
 * Upload of a Tanita export (MyTANITA app, TANITA App Universe, scale SD card). The file is read in the browser,
 * shown for a check, and saved only on "Save". In bulk mode every person in the file is matched to a member.
 */
export function TanitaImport({ mode, labels: L, fieldNames, lang }: { mode: Mode; labels: TanitaImportLabels; fieldNames: Record<BodyField, string>; lang: "el" | "en" }) {
  const router = useRouter();
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "el-GR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
  const [parsed, setParsed] = useState<TanitaParse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [queries, setQueries] = useState<Record<string, string>>({});

  const groups = useMemo(() => {
    const map = new Map<string, TanitaReading[]>();
    for (const r of parsed?.readings ?? []) map.set(personKey(r), [...(map.get(personKey(r)) ?? []), r]);
    return [...map.entries()];
  }, [parsed]);

  async function onFile(file: File | undefined) {
    setResult(null);
    setError(null);
    setParsed(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError(L.unreadable);
    const p = parseTanita(decodeTanita(await file.arrayBuffer()));
    if (!p || !p.readings.length) return setError(L.unreadable);
    setParsed(p);
    if (mode.kind === "bulk") {
      const map = new Map<string, TanitaReading["person"]>();
      for (const r of p.readings) map.set(personKey(r), r.person);
      setChosen(Object.fromEntries([...map].map(([k, person]) => [k, guess(mode.members, person)])));
    }
  }

  function save() {
    if (!parsed) return;
    start(async () => {
      let res: SaveResult;
      if (mode.kind === "self") res = await saveMyTanitaReadings(parsed.readings);
      else if (mode.kind === "member") res = await saveTanitaReadings(parsed.readings.map((reading) => ({ memberId: mode.memberId, reading })));
      else res = await saveTanitaReadings(parsed.readings.filter((r) => chosen[personKey(r)]).map((reading) => ({ memberId: chosen[personKey(reading)], reading })));
      setResult(res);
      if (!res.error) {
        setParsed(null);
        router.refresh();
      }
    });
  }

  const fields = SHOWN.filter((f) => parsed?.fields.includes(f));
  const box = "rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950";
  const canSave = mode.kind !== "bulk" || Object.values(chosen).some(Boolean);

  return (
    <div className="space-y-3 text-sm">
      <label className="block">
        <span className="mb-1 block font-medium">{L.choose}</span>
        <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 file:py-2 file:text-white" />
        <span className="mt-1 block text-xs text-zinc-500">{L.hint}</span>
      </label>
      {error && <p className="rounded-lg bg-red-50 p-2 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {result && (
        <p className={`rounded-lg p-2 ${result.error ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"}`}>
          {result.error ?? fill(L.saved, { added: result.added, skipped: result.skipped })}
        </p>
      )}
      {parsed && (
        <div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <p className="font-medium">{fill(L.found, { n: parsed.readings.length })}</p>
          {groups.map(([key, rows]) => {
            const q = queries[key] ?? "";
            const options = mode.kind === "bulk" ? mode.members.filter((m) => m.id === chosen[key] || memberMatches(m, q)).slice(0, 200) : [];
            return (
              <div key={key} className="space-y-2">
                {mode.kind === "bulk" && (
                  <div className="flex flex-wrap items-end gap-2">
                    <span className="min-w-32 font-medium">{rows[0].person.name || rows[0].person.email || rows[0].person.id || L.unknown}</span>
                    <input type="search" value={q} placeholder={L.search} aria-label={L.search} onChange={(e) => setQueries({ ...queries, [key]: e.target.value })} className={box} />
                    <select aria-label={L.member} value={chosen[key] ?? ""} onChange={(e) => setChosen({ ...chosen, [key]: e.target.value })} className={`${box} max-w-full`}>
                      <option value="">{options.length ? L.skipGroup : L.noMatch}</option>
                      {options.map((m) => <option key={m.id} value={m.id}>{[m.full_name, m.phone, m.email].filter(Boolean).join(" · ")}</option>)}
                    </select>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-zinc-500">
                        <th className="py-1 pr-2 font-normal">{L.date}</th>
                        {fields.map((f) => <th key={f} className="pr-2 font-normal">{fieldNames[f]}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(-8).reverse().map((r, i) => (
                        <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                          <td className="py-1 pr-2 whitespace-nowrap">{date(r.measured_on)}{r.measured_time ? ` ${r.measured_time}` : ""}</td>
                          {fields.map((f) => <td key={f} className="pr-2">{r.values[f] ?? "—"}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length > 8 && <p className="mt-1 text-xs text-zinc-500">{fill(L.more, { n: rows.length - 8 })}</p>}
                </div>
              </div>
            );
          })}
          <div className="flex gap-2">
            <button type="button" disabled={pending || !canSave} onClick={save} className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white disabled:opacity-50">
              {pending ? L.saving : L.save}
            </button>
            <button type="button" onClick={() => setParsed(null)} className="rounded-lg border px-4 py-2">{L.cancel}</button>
          </div>
        </div>
      )}
    </div>
  );
}
