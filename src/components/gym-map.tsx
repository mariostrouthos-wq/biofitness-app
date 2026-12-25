"use client";

import { useEffect, useRef, useState } from "react";

export type Place = { id: string; name: string; lat: number; lng: number; color?: string; href?: string };

type LMap = { setView: (c: [number, number], z: number) => LMap; fitBounds: (b: [number, number][], o: object) => void; on: (e: string, f: (x: { latlng: { lat: number; lng: number } }) => void) => void; remove: () => void; attributionControl: { setPrefix: (s: string) => void }; getZoom: () => number };
type LMarker = { addTo: (m: LMap) => LMarker; on: (e: string, f: () => void) => LMarker; setLatLng: (c: [number, number]) => LMarker; remove: () => void };
type Leaflet = {
  map: (el: HTMLElement, o: object) => LMap;
  tileLayer: (url: string, o: object) => { addTo: (m: LMap) => void };
  marker: (c: [number, number], o: object) => LMarker;
  divIcon: (o: object) => unknown;
};

let loading: Promise<Leaflet> | null = null;
/** Leaflet is loaded only on pages with a map, from our own server. */
function leaflet(): Promise<Leaflet> {
  const w = window as unknown as { L?: Leaflet };
  if (w.L?.map) return Promise.resolve(w.L);
  loading ??= new Promise<Leaflet>((ok, no) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const s = document.createElement("script");
    s.src = "/vendor/leaflet/leaflet.js";
    s.onload = () => ok(w.L!);
    s.onerror = () => { loading = null; no(new Error("map")); };
    document.head.appendChild(s);
  });
  return loading;
}

const pin = (color: string, on: boolean) => {
  const c = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#059669";
  const s = on ? 46 : 36;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgb(0 0 0/.35))"><path d="M12 23s8-7.2 8-13.2a8 8 0 1 0-16 0C4 15.8 12 23 12 23z" fill="${c}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="9.8" r="3" fill="#fff"/></svg>`;
};

/**
 * A map (OpenStreetMap) with one pin per place. `onPick` makes it a picker: a tap puts the pin there.
 * If the map cannot load (no internet), the page still works: only `failed` is shown in its place.
 */
export function GymMap({ places, selected, onSelect, me, onPick, label, failed, className = "h-64" }: {
  places: Place[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  me?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  label: string;
  failed: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ L: Leaflet; map: LMap } | null>(null);
  const [bad, setBad] = useState(false);
  const pick = useRef(onPick);
  const select = useRef(onSelect);
  useEffect(() => { pick.current = onPick; select.current = onSelect; });

  useEffect(() => {
    let map: LMap | null = null, gone = false;
    leaflet().then((L) => {
      if (gone || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false, zoomControl: true });
      map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
      map.setView([35, 25], 4);
      map.on("click", (e) => pick.current?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))));
      setReady({ L, map });
    }).catch(() => !gone && setBad(true));
    return () => { gone = true; map?.remove(); setReady(null); };
  }, []);

  // The view follows the list of places, not every tap on a pin.
  const key = places.map((p) => `${p.id}:${p.lat}:${p.lng}`).join("|") + (me ? `|${me.lat}:${me.lng}` : "");
  useEffect(() => {
    if (!ready) return;
    const pts: [number, number][] = places.map((p) => [p.lat, p.lng]);
    if (me) pts.push([me.lat, me.lng]);
    if (pts.length === 1) ready.map.setView(pts[0], onPick ? Math.max(ready.map.getZoom(), 15) : 15);
    else if (pts.length > 1) ready.map.fitBounds(pts, { padding: [36, 36], maxZoom: 15 });
  }, [ready, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready) return;
    const { L, map } = ready;
    const made = places.map((p) => {
      const on = p.id === selected;
      const size = on ? 46 : 36;
      return L.marker([p.lat, p.lng], { title: p.name, alt: p.name, zIndexOffset: on ? 1000 : 0, icon: L.divIcon({ className: "", html: pin(p.color ?? "", on), iconSize: [size, size], iconAnchor: [size / 2, size - 2] }) })
        .addTo(map).on("click", () => select.current?.(p.id));
    });
    if (me) made.push(L.marker([me.lat, me.lng], { interactive: false, icon: L.divIcon({ className: "", html: '<span style="display:block;width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 4px rgb(37 99 235/.25)"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(map));
    return () => made.forEach((m) => m.remove());
  }, [ready, key, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div role="region" aria-label={label} className={`relative isolate z-0 overflow-hidden bg-zinc-200 dark:bg-zinc-800 ${className}`}>
      <div ref={box} className="absolute inset-0" />
      {bad && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-zinc-600 dark:text-zinc-300">{failed}</p>}
    </div>
  );
}
