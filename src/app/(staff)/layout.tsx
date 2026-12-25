import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym, nutritionOn } from "@/lib/gym";
import { today } from "@/lib/format";
import { GymBrand } from "@/components/gym-brand";
import { GymTheme } from "@/components/gym-theme";
import { Icon } from "@/components/icons";
import { MobileNav, NavLinks, type NavGroup, type NavItem } from "@/components/staff/staff-nav";
import { QuickSearch, SearchButton } from "@/components/staff/quick-search";

export default function StaffLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen lg:pl-60 print:pl-0">
      <Suspense fallback={<div className="h-14 border-b border-zinc-200 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:h-auto lg:w-60 lg:border-b-0 lg:border-r print:hidden dark:border-zinc-800 dark:bg-zinc-900" />}>
        <Navigation />
      </Suspense>
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-8 print:max-w-none print:p-0">
        <Suspense fallback={<PageLoading />}>{children}</Suspense>
      </main>
    </div>
  );
}

/** Grey shapes while a page loads, so a tap is answered at once. */
function PageLoading() {
  return (
    <div className="animate-pulse space-y-4 motion-reduce:animate-none" aria-hidden>
      <div className="h-8 w-56 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-28 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      <div className="h-64 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
    </div>
  );
}

// Reads the language cookie, so it renders inside Suspense.
async function Navigation() {
  // The page itself enforces the 2-step rule (here it would loop on /security)
  const { profile, supabase } = await requireStaff({ setup2fa: true });
  const { t, locale } = await getI18n();
  const gym = await getMyGym();
  // Things that wait for the staff (0 before their SQL exists).
  const [{ count: plans }, { count: leads }] = await Promise.all([
    supabase.from("nutrition_plans").select("member_id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("stage", "new"),
  ]);
  const admin = profile.role === "admin";

  const home: NavItem = { href: "/", label: t("Αρχική"), icon: "home" };
  const calendar: NavItem = { href: "/calendar", label: t("Ημερολόγιο"), icon: "calendar" };
  const members: NavItem = { href: "/members", label: t("Μέλη"), icon: "members" };
  const payments: NavItem = { href: "/payments", label: t("Πληρωμές"), icon: "payments" };
  const groups: NavGroup[] = [
    { title: null, items: [home, calendar, members, { href: "/leads", label: t("Ενδιαφερόμενοι"), icon: "leads", badge: leads ?? 0 }, { href: "/messages", label: t("Μηνύματα"), icon: "messages" }] },
    {
      title: t("Προπόνηση"),
      items: [
        { href: "/classes", label: t("Μαθήματα"), icon: "classes" },
        { href: "/programs", label: t("Προπονήσεις"), icon: "training" },
        ...(nutritionOn(gym) ? [{ href: "/nutrition", label: t("Διατροφή"), icon: "nutrition", badge: plans ?? 0 } as NavItem] : []),
      ],
    },
    {
      title: t("Οικονομικά"),
      items: [payments, { href: "/packages", label: t("Πακέτα"), icon: "packages" }, { href: "/expenses", label: t("Έξοδα"), icon: "expenses" }, { href: "/reports", label: t("Αναφορές"), icon: "reports" }],
    },
    {
      title: t("Ρυθμίσεις"),
      items: [
        ...(admin ? [{ href: "/gym", label: t("Γυμναστήριο"), icon: "gym" }, { href: "/locations", label: t("Καταστήματα"), icon: "pin" }] as NavItem[] : []),
        { href: "/security", label: t("Ασφάλεια"), icon: "lock" },
        ...(profile.is_platform_admin ? [{ href: "/platform", label: t("Πλατφόρμα"), icon: "platform" } as NavItem] : []),
      ],
    },
  ];
  const extra: NavItem[] = [
    { href: "/kiosk", label: t("Σάρωση εισόδου"), icon: "scan" },
    { href: "/members/new", label: t("Νέο μέλος"), icon: "plus" },
    { href: "/members/at-risk", label: t("Μέλη σε κίνδυνο"), icon: "alert" },
  ];

  const who = (
    <div className="space-y-1.5 text-sm">
      <div className="px-3">
        <p className="truncate font-medium">{profile.full_name || profile.email}</p>
        <p className="text-xs text-zinc-500">{admin ? t("Διαχειριστής") : t("Προπονητής")}</p>
      </div>
      <Link href="/me" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800" title={t("Δείτε την εφαρμογή όπως ένας πελάτης, με δοκιμαστικό μέλος")}>
        <Icon name="phone" />{t("Δες το ως πελάτης")}
      </Link>
      <div className="flex items-center justify-between gap-2 px-3">
        <LangSwitch only={["el", "en"]} />
        <form action={signOut}><button className="flex min-h-10 items-center gap-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"><Icon name="exit" className="h-4 w-4" />{t("Έξοδος")}</button></form>
      </div>
    </div>
  );

  return (
    <>
      <GymTheme gym={gym} />
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-zinc-200 bg-white lg:flex print:hidden dark:border-zinc-800 dark:bg-zinc-900">
        <div className="px-6 pb-3 pt-6"><Link href="/"><GymBrand gym={gym} /></Link></div>
        <div className="px-3 pb-3">
          <SearchButton className="flex h-10 w-full items-center gap-2 rounded-lg border border-zinc-300 px-3 text-sm text-zinc-500 hover:border-zinc-400 dark:border-zinc-700">
            <Icon name="search" className="h-4 w-4" /><span className="flex-1 text-left">{t("Αναζήτηση")}</span><kbd className="font-sans text-xs text-zinc-400">Ctrl K</kbd>
          </SearchButton>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"><NavLinks groups={groups} /></nav>
        <div className="border-t border-zinc-200 px-3 py-3 dark:border-zinc-800">{who}</div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden print:hidden dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Link href="/" className="min-w-0 truncate"><GymBrand gym={gym} /></Link>
          <div className="flex items-center">
            <Link href="/kiosk" aria-label={t("Σάρωση εισόδου")} className="flex h-11 w-11 items-center justify-center text-zinc-600 dark:text-zinc-300"><Icon name="scan" className="h-6 w-6" /></Link>
            <SearchButton label={t("Αναζήτηση")} className="-mr-2 flex h-11 w-11 items-center justify-center text-zinc-600 dark:text-zinc-300"><Icon name="search" className="h-6 w-6" /></SearchButton>
          </div>
        </div>
      </header>
      <MobileNav groups={groups} main={[home, calendar, members, payments]} menuLabel={t("Μενού")} closeLabel={t("Κλείσιμο")} footer={who} />

      <QuickSearch
        today={today()}
        locale={locale}
        pages={[...groups.flatMap((g) => g.items), ...extra].map(({ href, label, icon }) => ({ href, label, icon }))}
        labels={{
          open: t("Αναζήτηση"),
          placeholder: t("Όνομα, τηλέφωνο, email ή σελίδα"),
          hint: t("Γράψτε 2 γράμματα από το όνομα. Βρίσκει και χωρίς τόνους ή με λατινικά."),
          none: t("Κανένα μέλος δεν ταιριάζει"),
          failed: t("Κάτι πήγε στραβά. Δοκιμάστε ξανά."),
          newMember: t("Νέο μέλος με αυτό το όνομα"),
          checkIn: "Check-in",
          checkedIn: t("Μπήκε"),
          already: t("Έχει ήδη μπει"),
          noPlan: t("Χωρίς ενεργή συνδρομή"),
          ended: t("Έληξε"),
          until: t("Έως"),
          sessions: t("{n} συνεδρίες"),
          inactive: t("Ανενεργό"),
          owes: t("Χρωστά {amount}"),
          pages: t("Σελίδες"),
          close: t("Κλείσιμο"),
        }}
      />
    </>
  );
}
