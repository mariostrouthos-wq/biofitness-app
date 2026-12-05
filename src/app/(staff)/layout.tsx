import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";

const nav = [
  { href: "/", label: "Αρχική" },
  { href: "/members", label: "Μέλη" },
  { href: "/classes", label: "Μαθήματα" },
  { href: "/exercises", label: "Ασκησιολόγιο" },
  { href: "/programs", label: "Προγράμματα" },
  { href: "/engine", label: "Μηχανή" },
  { href: "/packages", label: "Πακέτα" },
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
          <Link href="/" className="text-lg font-bold text-emerald-600">BioFitness</Link>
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
  const { profile } = await requireStaff();
  const { t } = await getI18n();
  return (
    <>
      <nav className="flex flex-wrap gap-4 text-sm">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
            {t(n.label)}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-3 text-sm text-zinc-500">
        <span>{profile.full_name || profile.email} · {profile.role === "admin" ? t("Διαχειριστής") : t("Προπονητής")}</span>
        <LangSwitch />
        <form action={signOut}><button className="underline">{t("Έξοδος")}</button></form>
      </div>
    </>
  );
}
