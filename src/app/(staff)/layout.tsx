import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym, nutritionOn } from "@/lib/gym";
import { GymBrand } from "@/components/gym-brand";

const nav = [
  { href: "/", label: "Αρχική" },
  { href: "/calendar", label: "Ημερολόγιο" },
  { href: "/members", label: "Μέλη" },
  { href: "/leads", label: "Leads" },
  { href: "/classes", label: "Μαθήματα" },
  { href: "/programs", label: "Προπονήσεις" },
  { href: "/nutrition", label: "Διατροφή" },
  { href: "/packages", label: "Πακέτα" },
  { href: "/payments", label: "Πληρωμές" },
  { href: "/messages", label: "Μηνύματα" },
  { href: "/reports", label: "Αναφορές" },
  { href: "/expenses", label: "Έξοδα" },
  { href: "/locations", label: "Καταστήματα" },
];

export default function StaffLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white print:hidden dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Suspense fallback={<div className="flex-1" />}>
            <NavAndUser />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 print:max-w-none print:p-0">
        <Suspense fallback={<p className="text-sm text-zinc-500">…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}

// Reads the language cookie, so it renders inside Suspense.
async function NavAndUser() {
  // The page itself enforces the 2-step rule (here it would loop on /security)
  const { profile, supabase } = await requireStaff({ setup2fa: true });
  const { t } = await getI18n();
  const gym = await getMyGym();
  // Nutrition plans waiting for the coach (0 before the nutrition SQL exists).
  const { count: waiting } = await supabase.from("nutrition_plans").select("member_id", { count: "exact", head: true }).eq("status", "pending");
  return (
    <>
      <Link href="/"><GymBrand gym={gym} /></Link>
      <nav className="flex flex-wrap gap-4 text-sm">
        {nav.filter((n) => n.href !== "/nutrition" || nutritionOn(gym)).map((n) => (
          <Link key={n.href} href={n.href} className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
            {n.href === "/nutrition" && "🥗 "}{t(n.label)}
            {n.href === "/nutrition" && !!waiting && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">{waiting}</span>}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-3 text-sm text-zinc-500">
        <span>{profile.full_name || profile.email} · {profile.role === "admin" ? t("Διαχειριστής") : t("Προπονητής")}</span>
        <Link href="/me" className="underline" title={t("Δείτε την εφαρμογή όπως ένας πελάτης, με δοκιμαστικό μέλος")}>📱 {t("Ως πελάτης")}</Link>
        <Link href="/security" className="underline" title={t("Σύνδεση σε 2 βήματα")}>🔒</Link>
        {profile.role === "admin" && <Link href="/gym" className="underline">{t("Γυμναστήριο")}</Link>}
        {profile.is_platform_admin && <Link href="/platform" className="underline">{t("Πλατφόρμα")}</Link>}
        <LangSwitch only={["el", "en"]} />
        <form action={signOut}><button className="underline">{t("Έξοδος")}</button></form>
      </div>
    </>
  );
}
