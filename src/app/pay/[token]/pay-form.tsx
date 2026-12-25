"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export type PayItem = { value: string; title: string; facts?: string[]; amount: string; group: "due" | "plan" | "service" };

/**
 * What the member pays, made for a phone: owed amount or packages in two tabs, short rows,
 * and the pay buttons always at the bottom of the screen with what was picked.
 */
export function PayForm({
  action,
  items,
  hidden,
  providers,
  labels,
  auto,
  initial,
}: {
  action: (fd: FormData) => void;
  items: PayItem[];
  hidden?: Record<string, string>;
  providers: ("viva" | "revolut")[];
  labels: { due: string; packages: string; plans: string; services: string; payViva: string; payRevolut: string; secure: string; startsNote: string };
  /** Automatic renewal by card (Viva only), offered for memberships when the gym has switched it on. */
  auto?: { label: string; note: string };
  /** A package to show picked when the page opens (e.g. a trainer's PT pack from the class page). */
  initial?: string;
}) {
  const due = items.filter((i) => i.group === "due");
  const pkgs = [...items.filter((i) => i.group === "plan"), ...items.filter((i) => i.group === "service")];
  const start = initial && pkgs.some((p) => p.value === initial) ? initial : null;
  const [tab, setTab] = useState<"due" | "packages">(due.length && !start ? "due" : "packages");
  const [picked, setPicked] = useState(start ?? (due.length ? due : pkgs)[0]?.value ?? "");
  const sel = items.find((i) => i.value === picked);
  const [renew, setRenew] = useState(false);
  const canRenew = !!auto && sel?.group === "plan" && providers.includes("viva");
  const renewOn = canRenew && renew;
  const shown = tab === "due" ? due : pkgs;
  const row = (i: PayItem) => (
    <label
      key={i.value}
      className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 active:scale-[0.99] has-[:checked]:border-emerald-600 has-[:checked]:bg-emerald-50 has-[:checked]:ring-1 has-[:checked]:ring-emerald-600 dark:border-zinc-700 dark:bg-zinc-900 dark:has-[:checked]:bg-emerald-950"
    >
      <input type="radio" name="amount" value={i.value} checked={picked === i.value} onChange={() => setPicked(i.value)} className="sr-only" />
      <span className="min-w-0">
        <span className="block text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">{i.title}</span>
        {/* The picked package opens and shows everything it includes */}
        {i.facts && (picked === i.value
          ? <span className="mt-1.5 block space-y-1 text-sm">{i.facts.map((f) => <span key={f} className="flex gap-2"><Icon name="check" strong className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{f}</span>)}</span>
          : <span className="block text-xs text-zinc-500">{i.facts.slice(0, 2).join(" · ")}</span>)}
      </span>
      <span className="shrink-0 text-base font-semibold tabular-nums">{i.amount}</span>
    </label>
  );
  const group = (title: string, list: PayItem[]) =>
    list.length > 0 && (
      <div className="space-y-2">
        <h3 className="px-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase">{title}</h3>
        {list.map(row)}
      </div>
    );

  return (
    <form action={action} className="mt-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {due.length > 0 && pkgs.length > 0 && (
        <div role="tablist" className="mb-3 grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-sm font-medium dark:bg-zinc-800">
          {(["due", "packages"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => {
                setTab(k);
                setPicked((k === "due" ? due : pkgs)[0]?.value ?? "");
              }}
              className={`rounded-lg py-2 ${tab === k ? "bg-white shadow-sm dark:bg-zinc-900" : "text-zinc-500"}`}
            >
              {k === "due" ? labels.due : labels.packages}
            </button>
          ))}
        </div>
      )}
      <div className="space-y-4 pb-40">
        {tab === "due" ? (
          <div className="space-y-2">{shown.map(row)}</div>
        ) : (
          <>
            {group(labels.plans, pkgs.filter((i) => i.group === "plan"))}
            {group(labels.services, pkgs.filter((i) => i.group === "service"))}
            <p className="px-1 text-xs text-zinc-500">{labels.startsNote}</p>
          </>
        )}
      </div>

      {/* Always at the bottom of the screen: what was picked and the pay buttons */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto max-w-md space-y-2">
          {sel && (
            <p className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-zinc-600 dark:text-zinc-400">{sel.title}</span>
              <span className="shrink-0 text-lg font-bold tabular-nums">{sel.amount}</span>
            </p>
          )}
          {canRenew && (
            <label className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950">
              <input type="checkbox" name="auto_renew" checked={renew} onChange={(e) => setRenew(e.target.checked)} className="mt-0.5 h-5 w-5 accent-emerald-600" />
              <span>
                <span className="font-medium">{auto!.label}</span>
                {renew && <span className="block text-xs text-zinc-600 dark:text-zinc-400">{auto!.note}</span>}
              </span>
            </label>
          )}
          <div className={`grid gap-2 ${providers.length > 1 && !renewOn ? "grid-cols-[2fr_1fr]" : ""}`}>
            {providers.includes("viva") && (
              <button name="provider" value="viva" disabled={!sel} className="rounded-xl bg-emerald-600 px-4 py-3.5 font-semibold text-white active:bg-emerald-700 disabled:opacity-50">
                💳 {labels.payViva}
              </button>
            )}
            {providers.includes("revolut") && !renewOn && (
              <button name="provider" value="revolut" disabled={!sel} className="rounded-xl bg-zinc-900 px-3 py-3.5 text-sm font-semibold text-white active:bg-zinc-700 disabled:opacity-50 dark:bg-white dark:text-zinc-900">
                {labels.payRevolut}
              </button>
            )}
          </div>
          <p className="text-center text-[11px] text-zinc-500">🔒 {labels.secure}</p>
        </div>
      </div>
    </form>
  );
}
