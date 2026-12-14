import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym } from "@/lib/gym";
import { GymBrand } from "@/components/gym-brand";
import { Button, Field } from "@/components/ui";
import { signOut } from "../actions";
import { verify2fa } from "./actions";

export default function TwoFactorPage({ searchParams }: PageProps<"/login/2fa">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Suspense fallback={null}>
        <Step searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Step({ searchParams }: { searchParams: PageProps<"/login/2fa">["searchParams"] }) {
  const { bad } = await searchParams;
  const supabase = await createClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") redirect("/");
  const { t } = await getI18n();
  const gym = await getMyGym();
  return (
    <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h1 className="text-center"><GymBrand gym={gym} size="lg" /></h1>
      <form action={verify2fa} className="space-y-4">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("Γράψτε τον 6ψήφιο κωδικό από την εφαρμογή επαλήθευσης του κινητού σας.")}</p>
        {bad && <p className="text-sm text-red-600">{t("Λάθος κωδικός. Δοκιμάστε ξανά.")}</p>}
        <Field label={t("Κωδικός 6 ψηφίων")} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
        <Button type="submit" className="w-full">{t("Είσοδος")}</Button>
      </form>
      <form action={signOut} className="text-center"><button className="text-sm text-zinc-500 underline">{t("Έξοδος")}</button></form>
    </div>
  );
}
