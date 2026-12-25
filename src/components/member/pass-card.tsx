import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";

export type PassLabels = { status: string; package: string; until: string; big: string; small: string; details: string; checkIn: string };

/**
 * The member's pass: which package they have, until when, and a dial with the days or visits left.
 * Painted in the gym's own colour (the "emerald" shades follow the gym, see GymTheme).
 */
export function PassCard({ tone, share, labels: l, detailsHref, checkInHref, children }: {
  tone: "ok" | "soon" | "ended";
  /** Part left, 0-1 (null = no end, a full dial). */
  share: number | null;
  labels: PassLabels;
  detailsHref: string;
  checkInHref: string;
  children?: ReactNode;
}) {
  const r = 34, c = 2 * Math.PI * r;
  const left = Math.min(1, Math.max(0, share ?? 1));
  const arc = tone === "ok" ? "#fff" : tone === "soon" ? "#fcd34d" : "#fca5a5";
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-700 text-white shadow-xl shadow-emerald-950/20">
      <Link href={detailsHref} className="flex items-center gap-4 p-5 pb-4">
        <span className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: arc }}>
            <span className="h-2 w-2 rounded-full" style={{ background: arc }} aria-hidden />{l.status}
          </span>
          <span className="mt-1.5 block text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{l.package}</span>
          <span className="mt-1 block text-sm text-white/75">{l.until}</span>
        </span>
        <span className="relative flex h-24 w-24 shrink-0 items-center justify-center">
          <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="40" cy="40" r={r} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="5" />
            <circle cx="40" cy="40" r={r} fill="none" stroke={arc} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${Math.max(left * c, left > 0 ? 1 : 0)} ${c}`} />
          </svg>
          <span className="text-center">
            <span className="block text-2xl font-semibold leading-none tabular-nums">{l.big}</span>
            <span className="mt-1 block text-[11px] leading-tight text-white/75">{l.small}</span>
          </span>
        </span>
      </Link>
      {children}
      <div className="grid grid-cols-2 border-t border-white/15 text-sm font-medium">
        <Link href={checkInHref} className="flex min-h-13 items-center justify-center gap-2 border-r border-white/15 hover:bg-white/10"><Icon name="qr" />{l.checkIn}</Link>
        <Link href={detailsHref} className="flex min-h-13 items-center justify-center gap-2 hover:bg-white/10"><Icon name="check" strong />{l.details}</Link>
      </div>
    </section>
  );
}
