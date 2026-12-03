import { Suspense } from "react";
import { signIn } from "./actions";
import { Button, ErrorNote, Field } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { getI18n } from "@/lib/i18n/server";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  const { t } = await getI18n();
  return (
    <div className="w-full max-w-sm">
      <form action={signIn} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-center text-2xl font-semibold">BioFitness</h1>
        <ErrorNote message={typeof error === "string" ? error : null} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label={t("Κωδικός")} name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" className="w-full">{t("Σύνδεση")}</Button>
      </form>
      <div className="mt-4 flex justify-center"><LangSwitch /></div>
    </div>
  );
}
