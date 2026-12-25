"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Line icons (24×24, stroke = currentColor), like the tab bars of iOS apps.
const ICONS: Record<string, React.ReactNode> = {
  "/me": <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  "/me/program": (
    <>
      <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
    </>
  ),
  "/me/classes": (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  "/me/nutrition": <path d="M12 21c-4.5 0-8-3.5-8-8 0-3 2-5 4.5-5 1.5 0 2.5.6 3.5.6S14 8 15.5 8C18 8 20 10 20 13c0 4.5-3.5 8-8 8zM12 8.5C12 6 13.5 4 16 3.5" />,
  "/me/card": (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 18.5h1.5M18.5 14v1.5" />
    </>
  ),
  "/me/history": <path d="M4 19.5h16M6.5 16l4-5 3 3 5-7" />,
  "/me/account": (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" />
    </>
  ),
};

/** Pages that open from the "Me" tab: the tab stays lit on them. */
const UNDER_ME = ["/me/account", "/me/messages", "/me/check", "/me/card", "/me/health", "/me/nutrition", "/me/membership", "/me/gym"];

/** Bottom tab bar of the client app (labels come translated from the server). */
export function MeNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const own = (href: string) => items.some((i) => i.href !== "/me/account" && i.href === href);
  return (
    <nav className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/90">
      <ul className="mx-auto flex max-w-xl">
        {items.map((i) => {
          const active =
            i.href === "/me" ? path === "/me" || path.startsWith("/me/workout")
            : i.href === "/me/account" ? UNDER_ME.some((p) => path.startsWith(p) && !own(p))
            : path.startsWith(i.href);
          return (
            <li key={i.href} className="flex-1">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-0.5 pb-1.5 pt-2 text-[11px] ${active ? "font-semibold text-emerald-600 dark:text-emerald-400" : "text-zinc-500"}`}
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {ICONS[i.href]}
                </svg>
                <span className="max-w-full truncate">{i.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
