"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const icons: Record<string, string> = { "/me": "🏋️", "/me/program": "📋", "/me/classes": "📅", "/me/nutrition": "🥗", "/me/history": "📈", "/me/messages": "💬", "/me/account": "👤" };

/** Bottom tab bar of the client app (labels come translated from the server). */
export function MeNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
      <ul className="mx-auto flex max-w-xl">
        {items.map((i) => {
          const active = i.href === "/me" ? path === "/me" || path.startsWith("/me/workout") : path.startsWith(i.href);
          return (
            <li key={i.href} className="flex-1">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-0.5 py-2 ${items.length > 6 ? "text-[10px]" : "text-[11px]"} ${active ? "font-semibold text-emerald-600" : "text-zinc-500"}`}
              >
                <span className="text-lg leading-none" aria-hidden>{icons[i.href]}</span>
                <span className="max-w-full truncate">{i.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
