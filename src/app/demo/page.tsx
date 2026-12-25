import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { getI18n } from "@/lib/i18n/server";
import { addDays, today } from "@/lib/format";
import { gymShareMeta } from "@/lib/public-gym";
import { packageFacts } from "@/lib/package-info";
import { passView } from "@/lib/pass";
import { PassCard } from "@/components/member/pass-card";
import { Icon, type IconName } from "@/components/icons";
import { BioZeusBrand, PublicShell } from "@/components/public/shell";

export const generateMetadata = (): Promise<Metadata> => gymShareMeta(null, "join");

export default function DemoPage(props: PageProps<"/demo">) {
  return <Suspense fallback={null}><Demo {...props} /></Suspense>;
}

const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";
const TABS = ["today", "book", "train", "pass"] as const;
const ids = (v: unknown) => (typeof v === "string" ? v.split(",").filter((x) => /^[1-9]$/.test(x)) : []);

/** The member app with made-up data, for anyone to press around before they join. Nothing is saved: the choices live in the address. */
async function Demo({ searchParams }: PageProps<"/demo">) {
  const sp = await searchParams;
  const { t, date, euro, locale } = await getI18n();
  await io();
  const now = today();
  const tab = TABS.find((x) => x === sp.tab) ?? "today";
  const booked = ids(sp.b), done = ids(sp.d);
  const href = (c: { tab?: string; b?: string[]; d?: string[] }) => {
    const p = new URLSearchParams({ tab: c.tab ?? tab });
    const b = c.b ?? booked, d = c.d ?? done;
    if (b.length) p.set("b", b.join(","));
    if (d.length) p.set("d", d.join(","));
    return `/demo?${p}`;
  };
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const day = (n: number) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(`${addDays(now, n)}T12:00:00Z`));

  const classes = [
    { id: "1", title: "Pilates", when: `${t("Αύριο")}, 09:00`, free: 4 }, { id: "2", title: "Functional", when: `${t("Αύριο")}, 18:00`, free: 2 },
    { id: "3", title: "Yoga", when: `${day(2)}, 19:00`, free: 7 }, { id: "4", title: "Cycling", when: `${day(3)}, 18:30`, free: 1 },
  ];
  const exercises = [
    { id: "1", name: t("Βαθύ κάθισμα"), plan: "4 × 8 · 50 kg" }, { id: "2", name: t("Πιέσεις στήθους"), plan: "4 × 10 · 30 kg" },
    { id: "3", name: t("Κωπηλατική"), plan: "3 × 12 · 35 kg" }, { id: "4", name: t("Σανίδα"), plan: `3 × 40 ${t("δευτ.")}` },
  ];
  const pkg = { name: t("Τρίμηνη με μαθήματα"), duration_days: 90, includes: [t("Όλα τα ομαδικά μαθήματα"), t("Πρόγραμμα προπόνησης από γυμναστή"), t("Ντους και αποδυτήρια")] };
  const pass = passView({ starts_on: addDays(now, -28), ends_on: addDays(now, 61), sessions_left: null, packages: pkg }, now, t, date);
  const next = classes.find((c) => booked.includes(c.id));
  const share = Math.round((done.length / exercises.length) * 100);
  const passCard = <PassCard tone={pass.tone} share={pass.share} labels={{ ...pass.labels, details: t("Τι περιλαμβάνει"), checkIn: "Check-in" }} detailsHref={href({ tab: "pass" })} checkInHref={href({ tab: "pass" })} />;
  const btn = "flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-semibold";

  const body: Record<(typeof TABS)[number], ReactNode> = {
    today: (
      <>
        <h1 className="text-2xl font-semibold">{t("Γεια σου, {name}!", { name: "Alex" })}</h1>
        {passCard}
        <Link href={href({ tab: "book" })} scroll={false} className={`${card} flex items-center gap-3`}>
          <Icon name="calendar" className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          <span className="flex-1">{next ? <><b className="block">{next.title}</b><span className="text-sm text-zinc-500 first-letter:uppercase">{next.when}</span></> : <><b className="block">{t("Κλείσε το πρώτο σου μάθημα")}</b><span className="text-sm text-zinc-500">{t("Με ένα πάτημα")}</span></>}</span><span aria-hidden>→</span>
        </Link>
        <section className={card}>
          <p className="text-sm text-zinc-500">{t("Επόμενη προπόνηση")}</p>
          <h2 className="text-lg font-semibold">{t("Όλο το σώμα")}</h2>
          <Link href={href({ tab: "train" })} scroll={false} className="mt-3 flex min-h-13 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white">{t("Ξεκίνα την προπόνηση")}</Link>
        </section>
      </>
    ),
    book: (
      <>
        <h1 className="text-2xl font-semibold">{t("Κρατήσεις")}</h1>
        <ul className="space-y-2">
          {classes.map((c) => {
            const on = booked.includes(c.id);
            return (
              <li key={c.id} className={`${card} flex items-center justify-between gap-3 ${on ? "bg-emerald-50! ring-emerald-300! dark:bg-emerald-950!" : ""}`}>
                <span><b className="block">{c.title}</b><span className="block text-sm text-zinc-500 first-letter:uppercase">{c.when}</span><span className="text-sm">{on ? <span className="font-medium text-emerald-700 dark:text-emerald-400">✓ {t("Έχεις θέση")}</span> : c.free === 1 ? t("1 ελεύθερη θέση") : t("{n} ελεύθερες θέσεις", { n: c.free })}</span></span>
                <Link href={href({ b: flip(booked, c.id) })} scroll={false} className={`${btn} ${on ? "border border-zinc-300 dark:border-zinc-700" : "bg-emerald-600 text-white"}`}>{on ? t("Ακύρωση") : t("Κράτηση")}</Link>
              </li>
            );
          })}
        </ul>
      </>
    ),
    train: (
      <>
        <h1 className="text-2xl font-semibold">{t("Όλο το σώμα")}</h1>
        <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"><div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${share}%` }} /></div>
        {share === 100 && <p className="rounded-xl bg-emerald-50 px-3 py-2 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Μπράβο! Τελείωσες την προπόνηση.")}</p>}
        <ul className="space-y-2">
          {exercises.map((e) => {
            const on = done.includes(e.id);
            return (
              <li key={e.id}>
                <Link href={href({ d: flip(done, e.id) })} scroll={false} className={`${card} flex items-center gap-3`}>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full ${on ? "bg-emerald-600 text-white" : "ring-2 ring-zinc-300 dark:ring-zinc-700"}`}>{on && <Icon name="check" strong />}</span>
                  <span><b className="block">{e.name}</b><span className="text-sm tabular-nums text-zinc-500">{e.plan}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </>
    ),
    pass: (
      <>
        <h1 className="text-2xl font-semibold">{t("Η συνδρομή μου")}</h1>
        {passCard}
        <section className={card}>
          <h2 className="font-semibold">{t("Τι περιλαμβάνει")}</h2>
          <ul className="mt-3 space-y-2">{packageFacts(pkg, t).map((f) => <li key={f} className="flex gap-3"><Icon name="check" strong className="h-5 w-5 shrink-0 text-emerald-600" />{f}</li>)}</ul>
          <p className="mt-4 flex justify-between border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800"><span className="text-zinc-500">{t("Μένει να πληρώσεις")}</span><b>{euro(0)}</b></p>
        </section>
      </>
    ),
  };
  const nav: [(typeof TABS)[number], IconName, string][] = [["today", "home", t("Σήμερα")], ["book", "calendar", t("Κρατήσεις")], ["train", "training", t("Προπόνηση")], ["pass", "payments", t("Συνδρομή")]];

  return (
    <PublicShell brand={<BioZeusBrand />}>
      <div className="space-y-4 pb-24">
        <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{t("Παράδειγμα με φανταστικά στοιχεία. Πάτησε ό,τι θέλεις.")}</p>
        {body[tab]}
        <Link href="/find" className="flex min-h-13 items-center justify-center gap-2 rounded-xl border border-emerald-600 font-semibold text-emerald-700 dark:text-emerald-400"><Icon name="pin" />{t("Βρες το γυμναστήριό σου")}</Link>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {nav.map(([k, icon, label]) => <Link key={k} href={href({ tab: k })} aria-current={tab === k ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${tab === k ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-500"}`}><Icon name={icon} className="h-6 w-6" />{label}</Link>)}
        </div>
      </nav>
    </PublicShell>
  );
}
