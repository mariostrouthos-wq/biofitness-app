/** A tiny line of the values, oldest to newest. */
export function Spark({ values }: { values: number[] }) {
  const lo = Math.min(...values), hi = Math.max(...values), w = 64, h = 20;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(hi === lo ? h / 2 : h - ((v - lo) / (hi - lo)) * h).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`-2 -2 ${w + 4} ${h + 4}`} className="h-6 w-16 shrink-0" aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="text-emerald-600" />
    </svg>
  );
}
