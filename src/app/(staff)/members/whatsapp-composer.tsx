"use client";

import { useState } from "react";
import { WhatsAppGlyph } from "@/components/whatsapp";
import type { WaLang, WaTemplate } from "@/lib/whatsapp";

type Props = {
  number: string;
  options: { value: WaTemplate; label: string }[];
  messages: Record<WaLang, Record<WaTemplate, string>>;
  initial: WaTemplate;
  labels: { template: string; text: string; open: string; hint: string };
};

/** Pick a ready-made message, edit it, and open it in WhatsApp for the member. */
export function WhatsAppComposer({ number, options, messages, initial, labels }: Props) {
  const [kind, setKind] = useState<WaTemplate>(initial);
  const [lang, setLang] = useState<WaLang>("el");
  const [text, setText] = useState(messages.el[initial]);

  const pick = (k: WaTemplate, l: WaLang) => {
    setKind(k);
    setLang(l);
    setText(messages[l][k]);
  };

  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950";
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-zinc-600 dark:text-zinc-400">{labels.template}</span>
          <select className={field} value={kind} onChange={(e) => pick(e.target.value as WaTemplate, lang)}>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <div className="flex overflow-hidden rounded-lg border border-zinc-300 dark:border-zinc-700">
          {(["el", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => pick(kind, l)}
              className={`px-3 py-2 ${lang === l ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : ""}`}
            >
              {l === "el" ? "ΕΛ" : "EN"}
            </button>
          ))}
        </div>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-zinc-600 dark:text-zinc-400">{labels.text}</span>
        <textarea className={field} rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 font-medium text-white hover:bg-[#1ebe5b]"
        >
          <WhatsAppGlyph /> {labels.open}
        </a>
        <span className="text-xs text-zinc-500">{labels.hint}</span>
      </div>
    </div>
  );
}
