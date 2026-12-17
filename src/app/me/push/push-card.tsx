"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { nativePush, registerDevice, keepToken, savedToken } from "./native";
import { savePushToken, removePushToken } from "./actions";

type Labels = { title: string; text: string; enable: string; on: string; off: string; denied: string; failed: string };
type State = "hidden" | "off" | "on" | "denied" | "busy" | "failed";

const card = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";

/** In the store app: turn notifications on or off for this phone. Hidden in a browser. */
export function PushCard({ l }: { l: Labels }) {
  const router = useRouter();
  const [state, setState] = useState<State>("hidden");
  useEffect(() => {
    const n = nativePush();
    if (!n) return;
    n.push.checkPermissions().then(({ receive }) => {
      setState(receive === "denied" ? "denied" : receive === "granted" && savedToken() ? "on" : "off");
    }).catch(() => {});
  }, []);
  if (state === "hidden") return null;

  const enable = async () => {
    const n = nativePush();
    if (!n) return;
    setState("busy");
    const { receive } = await n.push.requestPermissions().catch(() => ({ receive: "denied" as const }));
    if (receive !== "granted") return setState("denied");
    const token = await registerDevice(n.push);
    if (token && (await savePushToken(token, n.platform))) {
      keepToken(token);
      setState("on");
      router.refresh();
    } else setState("failed");
  };
  const disable = async () => {
    const token = savedToken();
    setState("busy");
    if (token) await removePushToken(token);
    keepToken(null);
    setState("off");
    router.refresh();
  };

  return (
    <section className={card}>
      <h2 className="mb-1 font-semibold">🔔 {l.title}</h2>
      <p className="mb-3 text-sm text-zinc-500">{l.text}</p>
      {state === "on" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">✅ {l.on}</span>
          <button type="button" onClick={disable} className="text-xs text-zinc-500 underline">{l.off}</button>
        </div>
      ) : state === "denied" ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{l.denied}</p>
      ) : (
        <>
          <button type="button" onClick={enable} disabled={state === "busy"}
            className="w-full rounded-xl bg-emerald-600 py-2.5 font-semibold text-white disabled:opacity-60">
            {state === "busy" ? "…" : l.enable}
          </button>
          {state === "failed" && <p className="mt-2 text-xs text-red-600">{l.failed}</p>}
        </>
      )}
    </section>
  );
}
