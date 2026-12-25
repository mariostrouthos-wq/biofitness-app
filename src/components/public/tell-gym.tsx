"use client";

import { useState } from "react";

/** A ready message for someone whose gym does not have BioZeus yet: they send it to the gym themselves. */
export function TellGym({ text, labels: l }: { text: string; labels: { title: string; sub: string; share: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { window.prompt(l.share, text); } };
  const share = async () => {
    if (!("share" in navigator)) return copy();
    try { await navigator.share({ text }); } catch (e) { if ((e as Error).name !== "AbortError") await copy(); }
  };
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800">
      <h2 className="font-semibold">{l.title}</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{l.sub}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 text-white">WhatsApp</a>
        <button type="button" onClick={share} className="min-h-11 rounded-xl border border-zinc-300 dark:border-zinc-700">{copied ? l.copied : l.share}</button>
      </div>
    </section>
  );
}
