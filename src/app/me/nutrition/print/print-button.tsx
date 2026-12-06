"use client";

export function PrintButton({ label }: { label: string }) {
  return <button onClick={() => window.print()} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">{label}</button>;
}
