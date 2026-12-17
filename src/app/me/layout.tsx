import { Suspense } from "react";
import { io } from "next/cache";
import { getI18n } from "@/lib/i18n/server";
import { MeNav } from "./me-nav";
import { getMyGym, nutritionOn } from "@/lib/gym";
import { createClient } from "@/lib/supabase/server";
import { addDays, dayStartIso, today } from "@/lib/format";
import { GymBrand } from "@/components/gym-brand";
import { GymTheme } from "@/components/gym-theme";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { PushSync } from "./push/push-sync";

export default function MeLayout({ children }: LayoutProps<"/me">) {
  return (
    <div className="min-h-screen bg-zinc-50 pb-20 dark:bg-zinc-950">
      <Suspense fallback={null}>
        <TestBanner />
      </Suspense>
      <header className="print:hidden sticky top-0 z-20 border-b border-zinc-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto flex h-[52px] max-w-xl items-center px-4">
          <Suspense fallback={null}>
            <Brand />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-4">
        <Suspense fallback={<p className="text-sm text-zinc-500">…</p>}>{children}</Suspense>
      </main>
      <Suspense fallback={null}>
        <Nav />
      </Suspense>
      <PushSync />
    </div>
  );
}

/** Staff trying the client app see that it is a test, and a way back to the CRM. */
async function TestBanner() {
  const profile = await getProfile();
  if (!profile || profile.role === "client") return null;
  const { t } = await getI18n();
  return (
    <div className="print:hidden bg-amber-100 px-4 pt-[env(safe-area-inset-top)] text-center text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
      <p className="py-1.5">
        🧪 {t("Δοκιμή: βλέπετε την εφαρμογή όπως ένας πελάτης.")}{" "}
        <Link href="/" className="font-semibold underline">{t("Πίσω στο CRM")}</Link>
      </p>
    </div>
  );
}

async function Brand() {
  const gym = await getMyGym();
  return (
    <>
      <GymTheme gym={gym} />
      <GymBrand gym={gym} />
    </>
  );
}

async function Nav() {
  const { t } = await getI18n();
  // The classes tab only for gyms that have classes in the next two weeks.
  const supabase = await createClient();
  await io();
  const { count } = await supabase
    .from("class_sessions")
    .select("id", { count: "exact", head: true })
    .gte("starts_at", dayStartIso(today()))
    .lt("starts_at", dayStartIso(addDays(today(), 14)));
  return (
    <MeNav
      items={[
        { href: "/me", label: t("Σήμερα") },
        { href: "/me/program", label: t("Πρόγραμμα") },
        count
          ? { href: "/me/classes", label: t("Μαθήματα") }
          : nutritionOn(await getMyGym())
            ? { href: "/me/nutrition", label: t("Διατροφή") }
            : { href: "/me/card", label: t("Κάρτα μέλους") },
        { href: "/me/history", label: t("Εξέλιξη") },
        { href: "/me/account", label: t("Εγώ") },
      ]}
    />
  );
}
