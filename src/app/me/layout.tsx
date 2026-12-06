import { Suspense } from "react";
import { getI18n } from "@/lib/i18n/server";
import { MeNav } from "./me-nav";
import { Logo } from "@/components/logo";

export default function MeLayout({ children }: LayoutProps<"/me">) {
  return (
    <div className="min-h-screen bg-zinc-50 pb-20 dark:bg-zinc-950">
      <header className="print:hidden sticky top-0 z-20 border-b border-zinc-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto max-w-xl px-4 py-2"><Logo height={30} /></div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-4">
        <Suspense fallback={<p className="text-sm text-zinc-500">…</p>}>{children}</Suspense>
      </main>
      <Suspense fallback={null}>
        <Nav />
      </Suspense>
    </div>
  );
}

async function Nav() {
  const { t } = await getI18n();
  return (
    <MeNav
      items={[
        { href: "/me", label: t("Σήμερα") },
        { href: "/me/program", label: t("Πρόγραμμα") },
        { href: "/me/nutrition", label: t("Διατροφή") },
        { href: "/me/history", label: t("Ιστορικό") },
        { href: "/me/messages", label: t("Μηνύματα") },
        { href: "/me/account", label: t("Λογαριασμός") },
      ]}
    />
  );
}
