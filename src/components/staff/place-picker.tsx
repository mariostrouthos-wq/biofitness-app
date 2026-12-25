"use client";

import { useState } from "react";
import { GymMap } from "@/components/gym-map";
import { parsePlace } from "@/lib/maps";

export type PlaceLabels = { map: string; failed: string; hint: string; paste: string; bad: string; here: string; denied: string; clear: string; none: string };

/** Puts the gym on the map: tap the spot, use the phone's location, or paste its Google Maps link. */
export function PlacePicker({ lat, lng, name, labels: l }: { lat: number | null; lng: number | null; name: string; labels: PlaceLabels }) {
  const [p, setP] = useState(lat != null && lng != null ? { lat, lng } : null);
  const [note, setNote] = useState<string | null>(null);
  const set = (x: { lat: number; lng: number } | null) => { setP(x); setNote(null); };
  return (
    <div className="space-y-2">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{l.hint}</p>
      <GymMap places={p ? [{ id: "gym", name, ...p }] : []} onPick={(a, b) => set({ lat: a, lng: b })} label={l.map} failed={l.failed} className="h-64 rounded-xl" />
      <input type="hidden" name="lat" value={p?.lat ?? ""} />
      <input type="hidden" name="lng" value={p?.lng ?? ""} />
      <label className="block text-sm">
        <span className="text-zinc-600 dark:text-zinc-400">{l.paste}</span>
        <input
          type="text" inputMode="url" placeholder="https://www.google.com/maps/place/…"
          onChange={(e) => { const v = e.target.value; const x = parsePlace(v); if (x) set(x); else setNote(v.trim() ? l.bad : null); }}
          className="mt-1 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
        />
      </label>
      <div className="flex flex-wrap items-center gap-x-4 text-sm">
        <button type="button" className="min-h-10 underline" onClick={() => navigator.geolocation?.getCurrentPosition(
          (g) => set({ lat: Number(g.coords.latitude.toFixed(6)), lng: Number(g.coords.longitude.toFixed(6)) }), () => setNote(l.denied), { enableHighAccuracy: true, timeout: 10000 })}>{l.here}</button>
        {p && <button type="button" className="min-h-10 underline" onClick={() => set(null)}>{l.clear}</button>}
        <span role="status" className="text-zinc-500">{note ?? (p ? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : l.none)}</span>
      </div>
    </div>
  );
}
