"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { Spinner } from "@/components/button";
import { kioskScan } from "@/app/kiosk/actions";
import type { FoundMember } from "@/lib/member-search";

export type SearchLabels = Record<
  "open" | "placeholder" | "hint" | "none" | "failed" | "newMember" | "checkIn" | "checkedIn" | "already" | "noPlan" | "ended" | "until" | "sessions" | "inactive" | "owes" | "pages" | "close", string>;
type Page = { href: string; label: string; icon: IconName };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const OPEN_SEARCH = "open-search";

/**
 * Search from any page (button, "/" or Ctrl/⌘ K): members with their membership and what they owe, a check-in button
 * on each, and the pages of the CRM by name.
 */
export function QuickSearch({ labels: l, pages, today, locale }: { labels: SearchLabels; pages: Page[]; today: string; locale: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; list: FoundMember[]; error?: boolean }>({ q: "", list: [] });
  const [at, setAt] = useState(0);
  const [entry, setEntry] = useState<Record<string, { text: string; ok: boolean } | "busy">>({});
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const text = q.trim();

  useEffect(() => {
    const show = () => { setQ(""); setEntry({}); setAt(0); setOpen(true); };
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) { e.preventDefault(); show(); }
    };
    window.addEventListener("keydown", key);
    window.addEventListener(OPEN_SEARCH, show);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener(OPEN_SEARCH, show); };
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); input.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open || text.length < 2) return;
    const stop = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/members/search?q=${encodeURIComponent(text)}`, { signal: stop.signal });
        if (!r.ok || r.redirected) throw new Error(String(r.status));
        setFound({ q: text, list: await r.json() });
        setAt(0);
      } catch {
        if (!stop.signal.aborted) setFound({ q: text, list: [], error: true });
      }
    }, 180);
    return () => { clearTimeout(id); stop.abort(); };
  }, [text, open]);

  const list = text.length >= 2 ? found.list : [];
  const loading = text.length >= 2 && found.q !== text;
  const shownPages = text ? pages.filter((p) => fold(p.label).includes(fold(text))) : [];
  const targets = [...list.map((m) => `/members/${m.id}`), ...shownPages.map((p) => p.href)];
  const go = (href: string) => { setOpen(false); router.push(href); };

  async function checkIn(m: FoundMember) {
    setEntry((x) => ({ ...x, [m.id]: "busy" }));
    const r = await kioskScan(m.id).catch(() => ({ error: "x" }) as const);
    const done = "error" in r || !r.found ? { text: l.failed, ok: false }
      : r.already ? { text: l.already, ok: true }
      : !r.ok ? { text: l.noPlan, ok: false }
      : { text: l.checkedIn, ok: true };
    setEntry((x) => ({ ...x, [m.id]: done }));
    if (done.ok) router.refresh();
  }

  const day = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(n);

  return (
    <dialog
      ref={dialog}
      aria-label={l.open}
      onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === dialog.current) setOpen(false); }}
      className="mx-auto mt-0 w-full max-w-xl overflow-hidden rounded-b-2xl bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-sm sm:mt-[12vh] sm:rounded-2xl dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-3 border-b border-zinc-200 px-4 dark:border-zinc-800">
          <Icon name="search" className="h-5 w-5 shrink-0 text-zinc-400" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (targets.length) setAt((i) => (i + (e.key === "ArrowDown" ? 1 : targets.length - 1)) % targets.length);
              }
              if (e.key === "Enter" && targets[at] && !loading) go(targets[at]);
            }}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={l.placeholder}
            aria-label={l.placeholder}
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {loading && <span className="text-zinc-400"><Spinner /></span>}
          <button type="button" onClick={() => setOpen(false)} aria-label={l.close} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center text-zinc-500"><Icon name="close" /></button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-2" aria-live="polite">
          {text.length < 2 && !shownPages.length && <p className="px-3 py-6 text-center text-sm text-zinc-500">{l.hint}</p>}
          <ul>
            {list.map((m, i) => {
              const ended = m.ends_on != null && m.ends_on < today;
              const e = entry[m.id];
              return (
                <li key={m.id} className={`flex items-center gap-2 rounded-xl px-2 ${i === at ? "bg-emerald-50 dark:bg-emerald-950" : ""}`} onMouseEnter={() => setAt(i)}>
                  <Link href={`/members/${m.id}`} onClick={() => setOpen(false)} className="min-w-0 flex-1 py-2.5 pl-1">
                    <span className="block truncate font-medium">{m.full_name}</span>
                    <span className="flex flex-wrap gap-x-2 text-xs text-zinc-500">
                      {m.status !== "active" ? <span>{l.inactive}</span>
                        : <span className={ended ? "font-medium text-red-600 dark:text-red-400" : ""}>
                            {m.ends_on ? `${ended ? l.ended : l.until} ${day(m.ends_on)}` : ""}
                            {m.sessions_left != null ? `${m.ends_on ? " · " : ""}${l.sessions.replace("{n}", String(m.sessions_left))}` : ""}
                          </span>}
                      {Number(m.balance) > 0 && <span className="font-medium text-red-600 dark:text-red-400">{l.owes.replace("{amount}", money(Number(m.balance)))}</span>}
                      {m.phone && <span>{m.phone}</span>}
                    </span>
                  </Link>
                  {e && e !== "busy" ? (
                    <span role="status" className={`max-w-36 shrink-0 text-right text-xs font-medium ${e.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{e.text}</span>
                  ) : m.status === "active" ? (
                    <button type="button" disabled={e === "busy"} onClick={() => checkIn(m)} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-600 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white disabled:opacity-60 dark:text-emerald-400">
                      {e === "busy" ? <Spinner /> : <Icon name="check" className="h-4 w-4" strong />}{l.checkIn}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {text.length >= 2 && !loading && !list.length && (
            <div className="px-3 py-5 text-center text-sm text-zinc-500">
              <p>{found.error ? l.failed : l.none}</p>
              {!found.error && <Link href={`/members/new?name=${encodeURIComponent(text)}`} onClick={() => setOpen(false)} className="mt-2 inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400"><Icon name="plus" className="h-4 w-4" />{l.newMember}</Link>}
            </div>
          )}
          {shownPages.length > 0 && (
            <>
              <p className="px-3 pb-1 pt-3 text-xs font-medium text-zinc-500">{l.pages}</p>
              <ul>
                {shownPages.map((p, i) => (
                  <li key={p.href}>
                    <Link href={p.href} onClick={() => setOpen(false)} onMouseEnter={() => setAt(list.length + i)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${at === list.length + i ? "bg-emerald-50 dark:bg-emerald-950" : ""}`}>
                      <Icon name={p.icon} className="h-5 w-5 text-zinc-500" />{p.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Opens the search from anywhere on the page. */
export function SearchButton({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  return <button type="button" aria-label={label} onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))} className={className}>{children}</button>;
}
