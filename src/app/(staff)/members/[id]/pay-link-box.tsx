"use client";

import { useState } from "react";

type Props = {
  url: string;
  phone: string | null;
  defaultAmount: string;
  send: (fd: FormData) => Promise<void>;
  labels: { amount: string; copy: string; copied: string; whatsapp: string; send: string; wa: string };
};

export function PayLinkBox({ url, phone, defaultAmount, send, labels }: Props) {
  const [amount, setAmount] = useState(defaultAmount);
  const [copied, setCopied] = useState(false);
  const a = Number(amount.replace(",", "."));
  const link = a > 0 ? `${url}?a=${a.toFixed(2)}` : url;
  const wa = `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(`${labels.wa} ${link}`)}`;
  const btn = "rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (
    <form action={send} className="mt-2 space-y-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-zinc-500">{labels.amount}</span>
        <input name="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-950" />
      </label>
      <p className="break-all rounded bg-zinc-50 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
          {copied ? labels.copied : labels.copy}
        </button>
        {phone && <a href={wa} target="_blank" rel="noreferrer" className={btn}>{labels.whatsapp}</a>}
        <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700">{labels.send}</button>
      </div>
    </form>
  );
}
