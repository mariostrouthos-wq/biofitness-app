"use client";

import { useState, useTransition } from "react";
import { FNP_PLAY_URL, FNP_SCHEME, FNP_URL } from "@/lib/fnp";
import { connectFitNutriPlans } from "../actions";

type Labels = Record<"with" | "gives" | "gets" | "never" | "pain" | "agree" | "again" | "stop" | "failed" | "notOpened" | "app" | "browser" | "play" | "code", string>;

const second = "flex min-h-11 items-center justify-center rounded-xl border border-zinc-300 px-4 py-2 text-center text-sm font-medium dark:border-zinc-700";

/**
 * What is shared, the member's yes, and one button that opens Fit&NutriPlans already connected.
 * Inside the store app it opens the Fit&NutriPlans app (the phone does nothing if it is not installed), otherwise its website.
 * The code stays on screen, for a phone where neither opens by itself.
 */
export function FnpConnect({ linked, pain, nativeApp, l }: { linked: boolean; pain: boolean; nativeApp: boolean; l: Labels }) {
  const [sharePain, setSharePain] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const appLink = (c: string) => `${FNP_SCHEME}://gym/${c}`;
  const webLink = (c: string) => `${FNP_URL}/#gym=${c}`;

  const connect = () =>
    start(async () => {
      setFailed(false);
      const c = await connectFitNutriPlans(linked ? pain : sharePain).catch(() => null);
      setCode(c);
      if (!c) return setFailed(true);
      window.location.href = nativeApp ? appLink(c) : webLink(c);
    });

  return (
    <div>
      {!linked && (
        <div className="mb-3 space-y-2 text-sm">
          <p className="font-medium">{l.with}</p>
          <ul className="list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
            <li>{l.gives}</li>
            <li>{l.gets}</li>
            <li>{l.never}</li>
          </ul>
          <label className="flex items-start gap-3 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800">
            <input type="checkbox" checked={sharePain} onChange={(e) => setSharePain(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600" />
            <span>{l.pain}</span>
          </label>
        </div>
      )}
      <button type="button" onClick={connect} disabled={busy} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium text-white disabled:opacity-60">
        {linked ? l.again : l.agree} →
      </button>
      {!linked && <p className="mt-2 text-xs text-zinc-500">{l.stop}</p>}
      {failed && <p role="alert" className="mt-2 text-sm text-red-600">{l.failed}</p>}
      {code && (
        <div className="mt-4 space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <p className="text-sm font-medium">{l.notOpened}</p>
          <div className="grid gap-2">
            <a href={appLink(code)} className={second}>{l.app}</a>
            <a href={webLink(code)} className={second}>{l.browser}</a>
            <a href={FNP_PLAY_URL} target="_blank" rel="noopener" className={second}>{l.play}</a>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{l.code}</p>
          <p className="select-all text-center font-mono text-2xl font-semibold tracking-widest">{code.slice(0, 4)}-{code.slice(4)}</p>
        </div>
      )}
    </div>
  );
}
