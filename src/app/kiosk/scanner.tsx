"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { kioskScan, type KioskResult } from "./actions";

type Labels = Record<"start" | "hint" | "welcome" | "again" | "expired" | "unknown" | "left" | "until" | "due" | "camera" | "error", string>;

/** Camera QR scanner for the front desk: shows green (welcome) or red (no valid membership) for a few seconds. */
export function Scanner({ labels, gymName }: { labels: Labels; gymName: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [result, setResult] = useState<KioskResult | { error: string } | null>(null);
  const [camError, setCamError] = useState(false);
  const busy = useRef(false);
  const last = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      } catch {
        setCamError(true);
        setOn(false);
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      const tick = async () => {
        if (stopped) return;
        const c = canvas.current!;
        if (v.readyState >= 2 && !busy.current) {
          const w = 480;
          const h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(v, 0, 0, w, h);
          const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          const now = Date.now();
          if (code?.data && !(code.data === last.current.text && now - last.current.at < 8000)) {
            last.current = { text: code.data, at: now };
            busy.current = true;
            try {
              setResult(await kioskScan(code.data));
            } catch {
              setResult({ error: labels.error });
            }
            setTimeout(() => {
              setResult(null);
              busy.current = false;
            }, 4000);
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on, labels.error]);

  const r = result;
  const good = r && "found" in r && r.found && r.ok;
  const bg = !r ? "bg-zinc-950" : good ? "bg-emerald-600" : "bg-red-600";

  return (
    <div className={`flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-white transition-colors ${bg}`}>
      <p className="text-2xl font-semibold opacity-80">{gymName}</p>
      {!on ? (
        <>
          <button onClick={() => { setCamError(false); setOn(true); }} className="rounded-3xl bg-emerald-500 px-10 py-6 text-3xl font-bold shadow-lg">
            📷 {labels.start}
          </button>
          {camError && <p className="max-w-md text-center text-red-300">{labels.camera}</p>}
        </>
      ) : (
        <div className="relative w-full max-w-lg overflow-hidden rounded-3xl ring-4 ring-white/20">
          <video ref={video} playsInline muted className="w-full -scale-x-100" />
          <canvas ref={canvas} className="hidden" />
          {r && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 p-4 text-center">
              {"error" in r ? (
                <p className="text-2xl font-semibold">{r.error}</p>
              ) : !r.found ? (
                <p className="text-3xl font-bold">❓ {labels.unknown}</p>
              ) : (
                <>
                  <p className="text-5xl">{r.ok ? "✅" : "⛔"}</p>
                  <p className="text-4xl font-bold">{r.name}</p>
                  <p className="text-2xl">{r.ok ? (r.already ? labels.again : labels.welcome) : labels.expired}</p>
                  {r.package && <p className="text-lg opacity-90">{r.package}{r.ends_on ? ` · ${labels.until.replace("{date}", new Date(r.ends_on).toLocaleDateString())}` : ""}</p>}
                  {r.sessions_left != null && <p className="text-lg">{labels.left.replace("{n}", String(r.sessions_left))}</p>}
                  {Number(r.due) > 0 && <p className="rounded-xl bg-amber-400 px-3 py-1 text-lg font-semibold text-black">{labels.due.replace("{amount}", `${Number(r.due).toFixed(2)} €`)}</p>}
                </>
              )}
            </div>
          )}
        </div>
      )}
      <p className="max-w-md text-center text-lg opacity-80">{labels.hint}</p>
    </div>
  );
}
