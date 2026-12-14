import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { chooseGym } from "../login/actions";
import { Button, ErrorNote, Field } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";
import { getProfile } from "@/lib/auth";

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
  return (
    <div className="w-full max-w-sm">
      <p className="mb-4 text-center text-xl font-extrabold tracking-wide text-zinc-800 dark:text-zinc-100">BioZeus</p>
      <form action={chooseGym} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-center text-2xl font-semibold">{t("Το γυμναστήριό σου")}</h1>
        <p className="text-center text-sm text-zinc-500">{t("Γράψε τον κωδικό που σου έδωσε το γυμναστήριο ή σκάναρε το QR στη ρεσεψιόν.")}</p>
        <ErrorNote message={typeof error === "string" ? error : null} />
        <Field label={t("Κωδικός γυμναστηρίου")} name="code" autoComplete="off" autoCapitalize="none" required autoFocus />
        <Button type="submit" className="w-full">{t("Συνέχεια")}</Button>
        <p className="text-center text-sm"><Link href="/login?staff=1" className="text-zinc-500 underline">{t("Σύνδεση προσωπικού με κωδικό πρόσβασης")}</Link></p>
      </form>
      <div className="mt-4 flex justify-center"><LangSwitch /></div>
    </div>
  );
}
