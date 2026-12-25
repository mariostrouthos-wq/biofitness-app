"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";

const PREFIX = "workout:";
const KEEP = 12 * 3600_000; // a draft older than this is not today's workout
type Draft = { at: number; values: Record<string, string> };
type Box = HTMLInputElement | HTMLTextAreaElement;

const boxes = (form: HTMLFormElement) => [...form.querySelectorAll<Box>("input[inputmode], input[type=checkbox], textarea")].filter((x) => x.name);

function read(key: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
    if (d && Date.now() - d.at < KEEP) return d;
    localStorage.removeItem(key);
  } catch { /* private mode: no drafts */ }
  return null;
}

/**
 * Bottom of the workout form: how many exercises are filled in, and the finish button, always in reach.
 * What the member types is kept on the phone until the workout is saved, so a closed app, a lost connection
 * or a failed save never loses it. The screen stays on while they train.
 */
export function WorkoutBar({ dayId, labels: l }: { dayId: string; labels: { count: string; finish: string; restored: string; offline: string } }) {
  const bar = useRef<HTMLDivElement>(null);
  const [n, setN] = useState({ done: 0, all: 0 });
  const [note, setNote] = useState<"restored" | "offline" | null>(null);

  useEffect(() => {
    const form = bar.current?.closest("form");
    if (!form) return;
    const key = PREFIX + dayId;
    const count = () => {
      const parts = [...form.querySelectorAll("section")].filter((s) => s.querySelector("input[inputmode]"));
      setN({ all: parts.length, done: parts.filter((s) => [...s.querySelectorAll<HTMLInputElement>("input[inputmode]")].some((x) => x.value)).length });
    };
    const restore = () => {
      const d = read(key);
      if (d) {
        for (const x of boxes(form)) {
          const v = d.values[x.name];
          if (v == null) continue;
          if (x instanceof HTMLInputElement && x.type === "checkbox") x.checked = true;
          else x.value = v;
        }
        setNote("restored");
      }
      count();
    };
    const save = () => {
      const values: Draft["values"] = {};
      for (const x of boxes(form)) {
        if (x instanceof HTMLInputElement && x.type === "checkbox") { if (x.checked) values[x.name] = "on"; } else if (x.value) values[x.name] = x.value;
      }
      try {
        if (Object.keys(values).length) localStorage.setItem(key, JSON.stringify({ at: Date.now(), values } satisfies Draft));
        else localStorage.removeItem(key);
      } catch { /* private mode */ }
      count();
    };
    // "Go" on the phone's keyboard moves to the next box; it must not finish the workout
    const enter = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
      e.preventDefault();
      const all = [...form.querySelectorAll<HTMLInputElement>("input[inputmode]")];
      all[all.indexOf(e.target) + 1]?.focus();
    };
    // React empties the form after it is sent; if the save failed we are still here and put the values back
    const reset = () => setTimeout(restore, 0);

    // Without a connection the page would break; say so instead, everything stays on the phone
    const send = (e: SubmitEvent) => {
      if (navigator.onLine) return;
      e.preventDefault();
      e.stopPropagation();
      setNote("offline");
    };

    let lock: { release: () => Promise<void> } | null = null;
    const wake = async () => {
      if (document.visibilityState !== "visible") return;
      try { lock = await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<typeof lock> } }).wakeLock?.request("screen") ?? null; } catch { /* low battery */ }
    };

    restore();
    void wake();
    form.addEventListener("input", save);
    form.addEventListener("keydown", enter);
    form.addEventListener("reset", reset);
    form.addEventListener("submit", send);
    document.addEventListener("visibilitychange", wake);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("keydown", enter);
      form.removeEventListener("reset", reset);
      form.removeEventListener("submit", send);
      document.removeEventListener("visibilitychange", wake);
      void lock?.release().catch(() => {});
    };
  }, [dayId]);

  return (
    <div ref={bar} className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 rounded-2xl bg-white p-3 shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.25)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-700">
      {note && <p role="status" className={`mb-2 text-xs ${note === "offline" ? "font-medium text-amber-700 dark:text-amber-400" : "text-zinc-500"}`}>{l[note]}</p>}
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 text-sm tabular-nums">
          {l.count.replace("{done}", String(n.done)).replace("{all}", String(n.all))}
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden><span className="block h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${n.all ? (n.done / n.all) * 100 : 0}%` }} /></span>
        </span>
        <Button type="submit" className="min-h-12 rounded-xl text-base font-semibold">{l.finish}</Button>
      </div>
    </div>
  );
}

/** On the "workout saved" screen: the drafts are no longer needed. */
export function ClearWorkoutDrafts() {
  useEffect(() => {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch { /* private mode */ }
  }, []);
  return null;
}
