"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLang } from "@/lib/i18n/actions";

/** A small select: picking a language saves it and re-renders the page. */
export function LangSelect({ current, options }: { current: string; options: { lang: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700">
      <span aria-hidden>🌐</span>
      <select
        aria-label="Language"
        value={current}
        disabled={pending}
        onChange={(e) => {
          const lang = e.target.value;
          start(async () => {
            await setLang(lang);
            router.refresh();
          });
        }}
        className="bg-transparent font-medium outline-none"
      >
        {options.map((o) => (
          <option key={o.lang} value={o.lang}>{o.name}</option>
        ))}
      </select>
    </label>
  );
}
