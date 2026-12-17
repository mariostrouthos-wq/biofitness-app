"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Lang } from "@/lib/i18n/core";
import { makeNT } from "@/lib/i18n/nutrition";
import { addFood, lookupBarcode, searchFoods, type FoodHit } from "./actions";

const input = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Add a food: search (our table + USDA FoodData Central) or a barcode (camera or typed, Open Food Facts). */
export function DiaryAdd({ lang, date }: { lang: Lang; date: string }) {
  const nt = makeNT(lang);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [chosen, setChosen] = useState<FoodHit | null>(null);
  const [grams, setGrams] = useState("100");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [scanning, setScanning] = useState(false);
  const [busy, start] = useTransition();
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const id = setTimeout(() => start(async () => setHits(await searchFoods(q))), 400);
    return () => clearTimeout(id);
  }, [q]);

  const byCode = (c: string) => start(async () => {
    const hit = await lookupBarcode(c);
    if (hit) { setChosen(hit); setGrams(String(hit.serving ?? 100)); setMsg(""); } else setMsg(nt("Product not found. Search by name instead."));
  });

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null, stop = false;
    (async () => {
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      if (!BD) { setMsg(nt("Your phone's browser cannot scan. Type the numbers under the barcode.")); setScanning(false); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const det = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
        while (!stop) {
          const found = await det.detect(video.current).catch(() => []);
          if (found[0]) { setCode(found[0].rawValue); byCode(found[0].rawValue); break; }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch { setMsg(nt("Camera not available. Type the numbers under the barcode.")); }
      setScanning(false);
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const g = Number(grams.replace(",", ".")) || 0;
  return (
    <section className="space-y-3 rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900">
      <h2 className="font-semibold">➕ {nt("Add food")}</h2>
      {!chosen ? (
        <>
          <input className={input} placeholder={nt("Search in English, e.g. chicken, banana, feta")} value={q} onChange={(e) => setQ(e.target.value)} />
          {busy && <p className="text-xs text-zinc-500">…</p>}
          {q.trim().length >= 2 && hits.length > 0 && (
            <ul className="max-h-72 divide-y divide-zinc-100 overflow-y-auto text-sm dark:divide-zinc-800">
              {hits.map((h, i) => (
                <li key={i}>
                  <button type="button" onClick={() => { setChosen(h); setGrams("100"); }} className="flex w-full justify-between gap-2 py-2 text-left">
                    <span className="min-w-0 truncate">{h.source === "usda" ? "🇺🇸 " : ""}{nt(h.name)}</span>
                    <span className="shrink-0 text-xs text-zinc-500">{Math.round(h.kcal)} kcal/100 g</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input className={input} inputMode="numeric" placeholder={nt("Barcode number")} value={code} onChange={(e) => setCode(e.target.value)} />
            <button type="button" onClick={() => byCode(code)} className="shrink-0 rounded-lg border border-zinc-300 px-3 text-sm dark:border-zinc-700">{nt("Find")}</button>
            <button type="button" onClick={() => { setMsg(""); setScanning(true); }} className="shrink-0 rounded-lg bg-zinc-900 px-3 text-sm text-white dark:bg-white dark:text-zinc-900">📷</button>
          </div>
          {scanning && <video ref={video} className="w-full rounded-lg" playsInline muted />}
          {msg && <p className="text-xs text-amber-700 dark:text-amber-400">{msg}</p>}
          <p className="text-[11px] text-zinc-400">{nt("Food data: USDA FoodData Central · Barcodes: Open Food Facts")}</p>
        </>
      ) : (
        <form action={addFood} className="space-y-2">
          <p className="text-sm font-medium">{nt(chosen.name)}</p>
          <p className="text-xs text-zinc-500">{nt("Per 100 g")}: {Math.round(chosen.kcal)} kcal · P {chosen.p.toFixed(1)} · C {chosen.c.toFixed(1)} · F {chosen.f.toFixed(1)}</p>
          {(["name", "kcal", "p", "c", "f", "source"] as const).map((k) => <input key={k} type="hidden" name={k} value={String(chosen[k])} />)}
          <input type="hidden" name="date" value={date} />
          <div className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{nt("Grams")}</span>
              <input name="grams" className={input} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
            </label>
            <span className="pb-2 text-sm font-semibold">{Math.round((chosen.kcal * g) / 100)} kcal</span>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white">{nt("Add")}</button>
            <button type="button" onClick={() => setChosen(null)} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">{nt("Cancel")}</button>
          </div>
        </form>
      )}
    </section>
  );
}
