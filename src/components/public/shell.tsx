import type { ReactNode } from "react";
import Link from "next/link";
import { LangSwitch } from "@/components/lang-switch";

/** Frame of the pages anyone can open: a slim bar with the brand and the language. */
export function PublicShell({ brand, children, wide }: { brand: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className={`mx-auto flex h-14 items-center justify-between gap-3 px-4 ${wide ? "max-w-5xl" : "max-w-xl"}`}>{brand}<LangSwitch /></div>
      </header>
      <main className={`mx-auto px-4 py-5 ${wide ? "max-w-5xl" : "max-w-xl"}`}>{children}</main>
    </div>
  );
}

export const BioZeusBrand = () => <Link href="/join" className="text-lg font-extrabold tracking-wide">BioZeus</Link>;
