"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number };
export type NavGroup = { title: string | null; items: NavItem[] };

const isOn = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

/** The links of the CRM in groups; the open page is highlighted. */
export function NavLinks({ groups, onPick }: { groups: NavGroup[]; onPick?: () => void }) {
  const path = usePathname();
  return (
    <>
      {groups.map((g, i) => (
        <div key={g.title ?? i} className={i ? "mt-4" : ""}>
          {g.title && <p className="mb-1 px-3 text-xs font-medium text-zinc-500">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((n) => {
              const on = isOn(path, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onPick}
                    aria-current={on ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm lg:min-h-9 ${on ? "bg-emerald-600 font-medium text-white" : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}
                  >
                    <Icon name={n.icon} strong={on} />
                    <span className="min-w-0 flex-1 truncate">{n.label}</span>
                    {!!n.badge && <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${on ? "bg-white text-emerald-700" : "bg-red-600 text-white"}`}>{n.badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

/** Phones and small tablets: four main pages in a bottom bar, everything else behind "Menu". */
export function MobileNav({ groups, main, menuLabel, closeLabel, footer }: { groups: NavGroup[]; main: NavItem[]; menuLabel: string; closeLabel: string; footer: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const waiting = groups.flatMap((g) => g.items).filter((n) => !main.some((m) => m.href === n.href)).reduce((s, n) => s + (n.badge ?? 0), 0);
  const tab = (on: boolean) => `relative flex w-full flex-col items-center gap-1 px-0.5 pb-1.5 pt-2 text-[11px] ${on ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-zinc-500"}`;
  const inMain = main.some((n) => isOn(path, n.href));
  return (
    <div className="lg:hidden print:hidden">
      {open && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-white px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))] dark:bg-zinc-900" role="dialog" aria-modal="true" aria-label={menuLabel}>
          <div className="mb-3 flex items-center justify-between">
            <p className="px-3 text-lg font-semibold">{menuLabel}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label={closeLabel} className="flex h-11 w-11 items-center justify-center text-zinc-500"><Icon name="close" className="h-6 w-6" /></button>
          </div>
          <NavLinks groups={groups} onPick={() => setOpen(false)} />
          <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">{footer}</div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <ul className="mx-auto flex max-w-xl">
          {main.map((n) => {
            const on = !open && isOn(path, n.href);
            return (
              <li key={n.href} className="min-w-0 flex-1">
                <Link href={n.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={tab(on)}>
                  <Icon name={n.icon} className="h-6 w-6" strong={on} />
                  <span className="max-w-full truncate">{n.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setOpen((x) => !x)} aria-expanded={open} className={tab(open || !inMain)}>
              <Icon name="menu" className="h-6 w-6" strong={open} />
              <span>{menuLabel}</span>
              {waiting > 0 && !open && <span className="absolute right-[calc(50%-1.25rem)] top-1.5 h-2.5 w-2.5 rounded-full bg-red-600" />}
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
