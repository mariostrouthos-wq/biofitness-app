"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { GymMap } from "@/components/gym-map";
import { Icon } from "@/components/icons";
import { km } from "@/lib/maps";

export type FoundGym = { code: string; name: string; logo: string | null; color: string; address: string | null; lat: number; lng: number; open: ReactNode };
export type FindLabels = { map: string; failed: string; search: string; near: string; denied: string; none: string; km: string };

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ"); // i18n-ignore

/** Gyms on a map and in a list: search by name or place, or sort by distance from the phone (its position never leaves it). */
export function FindGym({ gyms, labels: l }: { gyms: FoundGym[]; labels: FindLabels }) {
  const [q, setQ] = useState("");
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const list = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const hit = gyms.filter((g) => { const s = plain(`${g.name} ${g.address ?? ""}`); return words.every((w) => s.includes(w)); }).map((g) => ({ ...g, far: me ? km(me, g) : null }));
    return me ? hit.sort((a, b) => a.far! - b.far!) : hit;
  }, [gyms, q, me]);
  // Near me: the map shows the closest few, not every gym in the world
  const pins = useMemo(() => (me ? list.slice(0, 5) : list).map((g) => ({ id: g.code, name: g.name, lat: g.lat, lng: g.lng, color: g.color })), [list, me]);
  const pick = (code: string) => { setSel(code); document.getElementById(`gym-${code}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <GymMap places={pins} me={me} selected={sel} onSelect={pick} label={l.map} failed={l.failed} className="h-64 rounded-2xl lg:sticky lg:top-20 lg:order-2 lg:h-[70vh]" />
      <div className="min-w-0 space-y-3">
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 dark:border-zinc-700 dark:bg-zinc-900">
            <Icon name="search" className="h-5 w-5 shrink-0 text-zinc-500" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={l.search} aria-label={l.search} className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none" />
          </label>
          <button type="button" onClick={() => { if (!navigator.geolocation) return setNote(l.denied); navigator.geolocation.getCurrentPosition((p) => { setMe({ lat: p.coords.latitude, lng: p.coords.longitude }); setNote(null); }, () => setNote(l.denied), { timeout: 10000, maximumAge: 300000 }); }}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white"><Icon name="pin" />{l.near}</button>
        </div>
        {note && <p role="status" className="text-sm text-amber-700 dark:text-amber-400">{note}</p>}
        {!list.length && <p className="text-sm text-zinc-500">{l.none}</p>}
        <ul className="space-y-2">
          {list.map((g) => (
            <li key={g.code} id={`gym-${g.code}`}>
              <Link href={`/g/${g.code}`} onPointerEnter={() => setSel(g.code)} className={`flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 dark:bg-zinc-900 ${sel === g.code ? "ring-2 ring-emerald-600" : "ring-zinc-900/5 dark:ring-zinc-800"}`}>
                {g.logo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={g.logo} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain" />
                  : <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-xl font-bold text-white" style={{ background: g.color }}>{g.name[0]}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{g.name}</span>
                  {g.address && <span className="block truncate text-sm text-zinc-500">{g.address}</span>}
                  <span className="block text-sm">{g.open}{g.far != null && <span className="text-zinc-500"> {l.km.replace("{n}", g.far < 10 ? g.far.toFixed(1) : String(Math.round(g.far)))}</span>}</span>
                </span>
                <span aria-hidden className="text-zinc-400">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
