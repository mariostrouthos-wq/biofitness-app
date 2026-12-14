"use client";

import { useState } from "react";

/*
 * Small dependency-free SVG charts for the reports page.
 * Colours come from CSS variables (--viz-*) defined in globals.css, so light/dark
 * mode are stepped separately. Text always uses text colours, never series colours.
 */

export type Lang = string;
const LOC: Record<string, string> = { el: "el-GR", en: "en-IE", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL", pl: "pl-PL", ru: "ru-RU" };
const loc = (lang: Lang) => LOC[lang] ?? "en-IE";
const fmtEuro = (n: number, lang: Lang = "el") =>
  new Intl.NumberFormat(loc(lang), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const fmtNum = (n: number, lang: Lang = "el") => new Intl.NumberFormat(loc(lang)).format(n);

export type Fmt = "euro" | "number";
const fmt = (f: Fmt, lang: Lang) => (n: number) => (f === "euro" ? fmtEuro(n, lang) : fmtNum(n, lang));

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function compact(n: number, f: Fmt, lang: Lang) {
  const s = n >= 100000 ? `${fmtNum(Math.round(n / 1000), lang)}${lang === "el" ? "χιλ." : "k"}` : fmtNum(n, lang);
  return f === "euro" ? `${s} €` : s;
}

type Series = { name: string; values: number[]; color: string };

/**
 * Vertical bars for `bars`, with an optional comparison line (same unit, same axis).
 */
export function BarChart({
  labels,
  bars,
  line,
  format = "number",
  height = 220,
  lang = "el",
}: {
  labels: string[];
  bars: Series;
  line?: Series;
  format?: Fmt;
  height?: number;
  lang?: Lang;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 48, r: 8, t: 10, b: 24 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const max = niceMax(Math.max(...bars.values, ...(line?.values ?? []), 0));
  const n = labels.length;
  const step = iw / n;
  const bw = Math.max(2, Math.min(36, step - 2));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const f = fmt(format, lang);

  return (
    <div className="relative">
      {line && (
        <div className="mb-2 flex flex-wrap gap-4 text-xs text-zinc-600 dark:text-zinc-400">
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: bars.color }} />{bars.name}</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: line.color }} />{line.name}</span>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={bars.name} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--viz-text-2)">{compact(t, format, lang)}</text>
          </g>
        ))}
        {bars.values.map((v, i) => {
          const x = pad.l + i * step + (step - bw) / 2;
          const h = Math.max(0, (v / max) * ih);
          const r = Math.min(4, bw / 2, h);
          const top = pad.t + ih - h;
          return (
            <path
              key={i}
              d={h <= 0 ? "" : `M${x},${pad.t + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${pad.t + ih} Z`}
              fill={bars.color}
              opacity={hover === null || hover === i ? 1 : 0.55}
            />
          );
        })}
        {line && (
          <polyline
            fill="none"
            stroke={line.color}
            strokeWidth={2}
            strokeLinejoin="round"
            points={line.values.map((v, i) => `${pad.l + i * step + step / 2},${y(v)}`).join(" ")}
          />
        )}
        {labels.map((l, i) =>
          n <= 14 || i % Math.ceil(n / 12) === 0 ? (
            <text key={i} x={pad.l + i * step + step / 2} y={H - 6} textAnchor="middle" fontSize={10} fill="var(--viz-text-2)">{l}</text>
          ) : null,
        )}
        {labels.map((_, i) => (
          <rect key={i} x={pad.l + i * step} y={pad.t} width={step} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
        ))}
        {hover !== null && <line x1={pad.l + hover * step + step / 2} x2={pad.l + hover * step + step / 2} y1={pad.t} y2={pad.t + ih} stroke="var(--viz-text-2)" strokeWidth={1} strokeDasharray="2 3" pointerEvents="none" />}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: `${Math.min(75, Math.max(0, ((pad.l + hover * step) / W) * 100))}%` }}
        >
          <p className="mb-1 font-semibold">{labels[hover]}</p>
          <p className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-sm" style={{ background: bars.color }} />{bars.name}: <b>{f(bars.values[hover])}</b></p>
          {line && <p className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-3" style={{ background: line.color }} />{line.name}: <b>{f(line.values[hover])}</b></p>}
        </div>
      )}
    </div>
  );
}

/** Ranked horizontal bars (one series), value labels at the bar end. */
export function HBarList({ rows, format = "number", color = "var(--viz-1)", lang = "el" }: { rows: { label: string; value: number; sub?: string }[]; format?: Fmt; color?: string; lang?: Lang }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const f = fmt(format, lang);
  if (!rows.length) return <p className="text-sm text-zinc-500">{lang === "el" ? "Δεν υπάρχουν δεδομένα." : "No data."}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="text-sm" title={`${r.label}: ${f(r.value)}${r.sub ? ` · ${r.sub}` : ""}`}>
          <div className="mb-0.5 flex justify-between gap-2">
            <span className="truncate text-zinc-700 dark:text-zinc-300">{r.label}</span>
            <span className="shrink-0 tabular-nums text-zinc-600 dark:text-zinc-400">{f(r.value)}{r.sub && <span className="ml-1 text-zinc-400">· {r.sub}</span>}</span>
          </div>
          <div className="h-2 rounded-r bg-transparent">
            <div className="h-2 rounded-r" style={{ width: `${(r.value / max) * 100}%`, background: color, minWidth: r.value > 0 ? 2 : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One 100% stacked bar with a legend that carries name, count and share. */
export function SplitBar({ parts, lang = "el" }: { parts: { label: string; value: number; color: string }[]; lang?: Lang }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded">
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} title={`${p.label}: ${fmtNum(p.value, lang)} (${Math.round((p.value / total) * 100)}%)`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label}: <b className="tabular-nums">{fmtNum(p.value, lang)}</b>
            <span className="text-zinc-500">({Math.round((p.value / total) * 100)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One series over time as a 2px line with point markers and a crosshair tooltip. The y-axis fits the data
 * (not from zero), for values like weight or body fat that move a little around a large number.
 */
export function LineChart({ labels, series, unit = "", height = 160, lang = "el" }: { labels: string[]; series: Series; unit?: string; height?: number; lang?: Lang }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const vals = series.values;
  const rawMin = Math.min(...vals), rawMax = Math.max(...vals);
  const span = rawMax - rawMin || Math.max(1, Math.abs(rawMax) * 0.05);
  const lo = Math.floor((rawMin - span * 0.15) * 10) / 10;
  const hi = Math.ceil((rawMax + span * 0.15) * 10) / 10;
  const n = labels.length;
  const x = (i: number) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const f = (v: number) => `${new Intl.NumberFormat(loc(lang), { maximumFractionDigits: 1 }).format(v)}${unit ? ` ${unit}` : ""}`;
  const ticks = [0, 1 / 3, 2 / 3, 1].map((t) => lo + t * (hi - lo));
  const near = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    return best;
  };

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-pan-y"
        role="img"
        aria-label={series.name}
        onMouseMove={(e) => setHover(near(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onTouchStart={(e) => setHover(near(e.touches[0].clientX, e.currentTarget.getBoundingClientRect()))}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--viz-text-2)">{new Intl.NumberFormat(loc(lang), { maximumFractionDigits: 1 }).format(t)}</text>
          </g>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--viz-text-2)" strokeWidth={1} strokeDasharray="2 3" />}
        <polyline fill="none" stroke={series.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={vals.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
        {vals.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} fill={series.color} strokeWidth={2} className="stroke-white dark:stroke-zinc-900" />
        ))}
        {labels.map((l, i) =>
          n <= 8 || i % Math.ceil(n / 8) === 0 || i === n - 1 ? (
            <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"} fontSize={10} fill="var(--viz-text-2)">{l}</text>
          ) : null,
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: `${Math.min(70, Math.max(0, (x(hover) / W) * 100 - 10))}%` }}
        >
          <p className="mb-1 font-semibold">{labels[hover]}</p>
          <p className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: series.color }} />{series.name}: <b>{f(vals[hover])}</b></p>
        </div>
      )}
    </div>
  );
}
