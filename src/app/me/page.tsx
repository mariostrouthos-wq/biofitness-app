import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { getI18n } from "@/lib/i18n/server";
import { LangSwitch } from "@/components/lang-switch";

// Placeholder until the client app (step 3) is built.
export default function MePage() {
  return (
    <Suspense fallback={null}>
      <Me />
    </Suspense>
  );
}

async function Me() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "client") redirect("/");
  const { t } = await getI18n();
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="mb-2 text-2xl font-semibold">{t("Καλώς ήρθατε στο BioFitness")}</h1>
      <p className="mb-6 text-zinc-600">{t("Η εφαρμογή πελατών έρχεται σύντομα.")}</p>
      <form action={signOut}><button className="underline">{t("Έξοδος")}</button></form>
      <div className="mt-6 flex justify-center"><LangSwitch /></div>
    </main>
  );
}
