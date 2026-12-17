"use client";

import { useState } from "react";

/** "Bring a friend": share the gym's trial form with the member's referral code (WhatsApp, share sheet or copy). */
export function InviteFriend({ link, text, labels }: { link: string; text: string; labels: { title: string; sub: string; whatsapp: string; share: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const message = `${text} ${link}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt(labels.copy, link);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text, url: link });
    } catch {
      await copy();
    }
  };
  return (
    <section className="rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-700 p-4 text-white shadow-sm">
      <h2 className="font-semibold">🎁 {labels.title}</h2>
      <p className="mt-1 text-sm opacity-90">{labels.sub}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="rounded-xl bg-white px-3 py-3 text-center text-sm font-semibold text-emerald-700">
          {labels.whatsapp}
        </a>
        <button type="button" onClick={typeof navigator !== "undefined" && "share" in navigator ? share : copy} className="rounded-xl bg-white/15 px-3 py-3 text-sm font-semibold ring-1 ring-white/40">
          {copied ? labels.copied : labels.share}
        </button>
      </div>
      <p className="mt-2 break-all text-xs opacity-80 select-all">{link}</p>
    </section>
  );
}
