"use client";

import { useSyncExternalStore } from "react";
import type { Lang } from "@/lib/i18n/core";
import { makeNT } from "@/lib/i18n/nutrition";
import { FOOD } from "@/lib/nutrition";

type Row = { id: string; role: string; g: number; cooked: boolean; units: number | null; unit: string | null };
const GROUPS: [string, string][] = [["protein", "Protein"], ["carb", "Carbs & bread"], ["veg", "Vegetables"], ["fruit", "Fruit"], ["fat", "Oils, nuts & cheese"]];
const KEY = "bf-shopping-ticks";
const subscribe = (cb: () => void) => { window.addEventListener(KEY, cb); window.addEventListener("storage", cb); return () => { window.removeEventListener(KEY, cb); window.removeEventListener("storage", cb); }; };

/** Weekly shopping list; ticks stay on the phone. */
export function Shopping({ lang, items }: { lang: Lang; items: Row[] }) {
  const nt = makeNT(lang);
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? "[]", () => "[]");
  const ticks: string[] = (() => { try { return JSON.parse(raw); } catch { return []; } })();
  const setTicks = (n: string[]) => { localStorage.setItem(KEY, JSON.stringify(n)); window.dispatchEvent(new Event(KEY)); };
  const flip = (id: string) => setTicks(ticks.includes(id) ? ticks.filter((x) => x !== id) : [...ticks, id]);
  const amount = (r: Row) => (r.unit === "egg" ? `${r.units} ${nt("eggs")}` : r.g >= 1000 ? `${(r.g / 1000).toFixed(1)} kg` : `${r.g} g`);
  const text = GROUPS.map(([k, label]) => {
    const rows = items.filter((r) => r.role === k);
    return rows.length ? `${nt(label)}:\n` + rows.map((r) => `- ${nt(FOOD[r.id].name)}: ${amount(r)}`).join("\n") : "";
  }).filter(Boolean).join("\n\n");
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-500">{nt("For 7 days. Rice, pasta, grains, legumes and meat are shown as raw/dry weight.")}</p>
      {GROUPS.map(([k, label]) => {
        const rows = items.filter((r) => r.role === k);
        if (!rows.length) return null;
        return (
          <section key={k} className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-2 font-semibold">{nt(label)}</h2>
            <ul className="space-y-1 text-sm">
              {rows.map((r) => (
                <li key={r.id}>
                  <label className={`flex items-center gap-2 ${ticks.includes(r.id) ? "text-zinc-400 line-through" : ""}`}>
                    <input type="checkbox" className="h-4 w-4" checked={ticks.includes(r.id)} onChange={() => flip(r.id)} />
                    <span className="flex-1">{nt(FOOD[r.id].name)}{r.cooked ? ` (${nt("raw")})` : ""}</span>
                    <span className="font-medium">{amount(r)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <div className="flex gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="flex-1 rounded-lg bg-emerald-600 py-2 text-center text-sm font-medium text-white">WhatsApp</a>
        <button type="button" onClick={() => setTicks([])} className="flex-1 rounded-lg border border-zinc-300 py-2 text-sm dark:border-zinc-700">{nt("Clear ticks")}</button>
      </div>
    </div>
  );
}
