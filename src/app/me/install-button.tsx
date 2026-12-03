"use client";

import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void> };

/** "Install app" button for browsers that support it (Android Chrome, desktop). Hidden elsewhere and once installed. */
export function InstallButton({ label }: { label: string }) {
  const [event, setEvent] = useState<PromptEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as PromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  if (!event) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        await event.prompt();
        setEvent(null);
      }}
      className="mb-3 w-full rounded-xl bg-emerald-600 py-2.5 font-semibold text-white"
    >
      📲 {label}
    </button>
  );
}
