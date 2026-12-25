"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

type Card = { gym: string; color: string; logo: string | null; date: string; title: string; stats: { value: string; label: string }[]; footer: string };

const W = 1080;
const H = 1350;
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/** Draws the picture on the phone itself: nothing about the workout leaves it until the member shares it. */
async function draw(card: Card): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.fillStyle = card.color;
  c.fillRect(0, 0, W, H);
  const shade = c.createLinearGradient(0, 0, W, H);
  shade.addColorStop(0, "rgba(0,0,0,0.72)");
  shade.addColorStop(1, "rgba(0,0,0,0.38)");
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(255,255,255,0.10)";
  c.lineWidth = 3;
  for (const r of [260, 380, 500, 620]) {
    c.beginPath();
    c.arc(W, 180, r, 0, Math.PI * 2);
    c.stroke();
  }

  c.fillStyle = "#fff";
  c.textBaseline = "alphabetic";
  const text = (s: string, x: number, y: number, size: number, weight = 700, max = W - 160) => {
    c.font = `${weight} ${size}px ${FONT}`;
    const wide = c.measureText(s).width;
    if (wide > max) c.font = `${weight} ${Math.floor((size * max) / wide)}px ${FONT}`;
    c.fillText(s, x, y);
  };
  let x = 80;
  // Only pictures kept inside the page: one from another address would lock the canvas
  if (card.logo?.startsWith("data:image/")) {
    const img = new Image();
    img.src = card.logo;
    if (await img.decode().then(() => true, () => false)) {
      const k = Math.min(88 / img.width, 88 / img.height);
      c.beginPath();
      c.roundRect(80, 80, 104, 104, 24);
      c.fill();
      c.drawImage(img, 132 - (img.width * k) / 2, 132 - (img.height * k) / 2, img.width * k, img.height * k);
      x = 212;
    }
  }
  text(card.gym, x, 150, 52, 700, W - 80 - x);
  c.globalAlpha = 0.8;
  text(card.date, 80, 420, 40, 500);
  c.globalAlpha = 1;
  text(card.title, 80, 510, 84, 800);
  card.stats.forEach((s, i) => {
    const sx = 80 + (i % 2) * 480;
    const sy = 760 + Math.floor(i / 2) * 230;
    text(s.value, sx, sy, 120, 800, 440);
    c.globalAlpha = 0.8;
    text(s.label, sx, sy + 56, 38, 500, 440);
    c.globalAlpha = 1;
  });
  c.globalAlpha = 0.7;
  text(card.footer, 80, H - 80, 36, 600);
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}

/** After a workout: a picture for stories and chats, with the member's own invitation link next to it. */
export function ShareWorkout({ card, message, labels: l }: { card: Card; message: string; labels: { open: string; share: string; alt: string; hold: string } }) {
  const [file, setFile] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  const open = async () => {
    setBusy(true);
    const blob = await draw(card).catch(() => null);
    if (blob) setFile({ blob, url: URL.createObjectURL(blob) });
    setBusy(false);
  };
  const share = async () => {
    const files = file ? [new File([file.blob], "workout.png", { type: "image/png" })] : [];
    // Some phones share pictures, some only text; the rest open WhatsApp with the text
    const data = navigator.canShare?.({ files }) ? { files, text: message } : { text: message };
    if (!("share" in navigator)) return void window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    try {
      await navigator.share(data);
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    }
  };

  if (!file) {
    return (
      <button type="button" onClick={open} disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-600 font-semibold text-emerald-700 disabled:opacity-60 dark:text-emerald-400">
        <Icon name="progress" className="h-5 w-5" /> {l.open}
      </button>
    );
  }
  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={file.url} alt={l.alt} width={W} height={H} className="mx-auto h-auto w-full max-w-72 rounded-2xl shadow-lg" />
      <button type="button" onClick={share} className="min-h-12 w-full rounded-xl bg-emerald-600 font-semibold text-white hover:bg-emerald-700">{l.share}</button>
      <p className="text-center text-xs text-zinc-500">{l.hold}</p>
    </div>
  );
}
