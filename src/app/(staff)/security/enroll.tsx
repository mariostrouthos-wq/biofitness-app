"use client";

import { useState, useTransition } from "react";
import { confirmEnroll, startEnroll, type Enroll } from "./actions";

/** Shows the QR code of a new authenticator app, then asks for its first code. */
export function EnrollForm({ labels }: { labels: { start: string; scan: string; key: string; code: string; confirm: string; failed: string } }) {
  const [state, setState] = useState<Enroll>(null);
  const [pending, start] = useTransition();
  if (!state || "error" in state) {
    return (
      <div className="space-y-2">
        {state && "error" in state && <p className="text-sm text-red-600">{labels.failed} ({state.error})</p>}
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setState(await startEnroll()))}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {labels.start}
        </button>
      </div>
    );
  }
  return (
    <form action={confirmEnroll.bind(null, state.factorId)} className="space-y-3">
      <p className="text-sm">{labels.scan}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={state.qr} alt="QR" width={180} height={180} className="rounded-lg bg-white p-2" />
      <p className="text-xs text-zinc-500">{labels.key}: <code className="select-all break-all">{state.secret}</code></p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-zinc-600 dark:text-zinc-400">{labels.code}</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className="w-40 rounded-lg border border-zinc-300 px-3 py-2 font-mono text-lg tracking-widest dark:border-zinc-700 dark:bg-zinc-800" />
      </label>
      <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">{labels.confirm}</button>
    </form>
  );
}
