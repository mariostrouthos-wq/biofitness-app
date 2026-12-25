import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { chooseGym } from "../login/actions";
import { Button, ErrorNote, Field } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";
import { gymShareMeta, gymsDirectory } from "@/lib/public-gym";
import { TellMyGym } from "@/components/public/tell-my-gym";
import { Icon } from "@/components/icons";
import { getProfile } from "@/lib/auth";

export async function generateMetadata({ searchParams }: PageProps<"/join">): Promise<Metadata> {
  return gymShareMeta((await searchParams).code, "join");
}

/** First screen of the shared app: which gym are you a member of? */
export default function JoinPage({ searchParams }: PageProps<"/join">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Suspense fallback={null}>
        <JoinForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function JoinForm({ searchParams }: { searchParams: PageProps<"/join">["searchParams"] }) {
  const { error, code } = await searchParams;
  if (typeof code === "string" && code) redirect(`/login?gym=${encodeURIComponent(code)}`);
  if (await getProfile()) redirect("/");
  const { t } = await getI18n();
  const hasMap = (await gymsDirectory()).length > 0;
  return (
    <div className="w-full max-w-sm space-y-3">
      <div className="mb-5 text-center">
        <p className="text-3xl font-extrabold tracking-wide">BioZeus</p>
        <p className="mt-1 text-zinc-600 dark:text-zinc-400">{t("Κρατήσεις μαθημάτων, πρόγραμμα προπόνησης, συνδρομή και check-in με το κινητό.")}</p>
      </div>
      <form action={chooseGym} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-center text-xl font-semibold">{t("Το γυμναστήριό σου")}</h1>
        <p className="text-center text-sm text-zinc-500">{t("Γράψε τον κωδικό που σου έδωσε το γυμναστήριο ή σκάναρε το QR στη ρεσεψιόν.")}</p>
        <ErrorNote message={typeof error === "string" ? error : null} />
        <Field label={t("Κωδικός γυμναστηρίου")} name="code" autoComplete="off" autoCapitalize="none" required />
        <Button type="submit" className="min-h-12 w-full">{t("Συνέχεια")}</Button>
      </form>
      {/* The gym map appears once a gym has chosen to be on it */}
      {hasMap && <Link href="/find" className="flex min-h-13 items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-white font-semibold text-emerald-700 dark:bg-zinc-900 dark:text-emerald-400"><Icon name="pin" />{t("Βρες το γυμναστήριο στον χάρτη")}</Link>}
      <Link href="/demo" className="flex min-h-13 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white font-medium dark:border-zinc-700 dark:bg-zinc-900"><Icon name="phone" />{t("Δες πώς είναι, χωρίς λογαριασμό")}</Link>
      <TellMyGym />
      <p className="pt-2 text-center text-sm"><Link href="/login?staff=1" className="text-zinc-500 underline">{t("Σύνδεση προσωπικού με κωδικό πρόσβασης")}</Link></p>
      <div className="flex justify-center"><LangSwitch /></div>
    </div>
  );
}
