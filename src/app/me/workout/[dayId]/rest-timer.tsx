"use client";

import { useEffect, useRef, useState } from "react";

/** Rest countdown between sets: tap to start, tap again to stop. Vibrates (where the phone can) when the rest is over. */
export function RestTimer({ seconds, label, stopLabel, doneLabel }: { seconds: number; label: string; stopLabel: string; doneLabel: string }) {
  const [left, setLeft] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const end = useRef(0);

  useEffect(() => {
    if (left == null) return;
    const id = setInterval(() => {
      const s = Math.max(Math.ceil((end.current - Date.now()) / 1000), 0);
      setLeft(s);
      if (s === 0) {
        clearInterval(id);
        setLeft(null);
        setOver(true);
        navigator.vibrate?.([200, 100, 200]);
      }
    }, 250);
    return () => clearInterval(id);
  }, [left == null]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    end.current = Date.now() + seconds * 1000;
    setOver(false);
    setLeft(seconds);
  };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <button
      type="button"
      onClick={() => (left == null ? start() : setLeft(null))}
      className={`mt-2 w-full rounded-lg border px-3 py-2 text-sm font-medium tabular-nums ${left != null ? "border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200" : over ? "border-emerald-500 text-emerald-700 dark:text-emerald-400" : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"}`}
    >
      {left != null ? `⏱ ${mmss(left)} · ${stopLabel}` : over ? `✓ ${doneLabel}` : `⏱ ${label} ${mmss(seconds)}`}
    </button>
  );
}
