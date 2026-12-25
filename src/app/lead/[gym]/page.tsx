import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { Button, ErrorNote, Field, TextArea } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { gymShareMeta } from "@/lib/public-gym";
import { sendLead } from "./actions";

export async function generateMetadata({ params }: PageProps<"/lead/[gym]">): Promise<Metadata> {
  return gymShareMeta((await params).gym, "trial");
}

/** Public page: "Book a free trial" at a gym. Linked from the gym's site, Instagram bio, and members' invite links. */
export default function LeadPage(props: PageProps<"/lead/[gym]">) {
  return (
    <main className="flex min-h-dvh items-start justify-center bg-zinc-50 p-4 pt-[max(2rem,env(safe-area-inset-top))] dark:bg-zinc-950">
      <Suspense fallback={null}>
        <Form {...props} />
      </Suspense>
    </main>
  );
}

async function Form({ params, searchParams }: PageProps<"/lead/[gym]">) {
  const { gym: code } = await params;
  const { error, sent, ref, src } = await searchParams;
  const { t } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.rpc("gym_by_code", { p_code: code });
  const gym = (data as { code: string; name: string; logo_url: string | null; color: string }[] | null)?.[0];
  if (!gym) notFound();

  return (
    <div className="w-full max-w-sm">
      <div className="mb-5 flex flex-col items-center gap-2 text-center">
        {gym.logo_url && <img src={gym.logo_url} alt="" className="h-16 w-16 rounded-2xl bg-white object-contain p-1 shadow-sm" />}
        <p className="text-xl font-bold" style={{ color: gym.color }}>{gym.name}</p>
      </div>
      {sent ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <p className="text-4xl">✅</p>
          <h1 className="mt-2 text-xl font-semibold">{t("Ευχαριστούμε!")}</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("Θα σε πάρουμε τηλέφωνο σύντομα για να κανονίσουμε τη δωρεάν δοκιμή σου.")}</p>
        </div>
      ) : (
        <form action={sendLead.bind(null, gym.code)} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <h1 className="text-center text-2xl font-semibold">{t("Κλείσε δωρεάν δοκιμή")}</h1>
          <p className="text-center text-sm text-zinc-500">
            {ref ? t("Ένας φίλος σου σε προσκαλεί! Άφησε τα στοιχεία σου και θα σε καλέσουμε.") : t("Άφησε τα στοιχεία σου και θα σε καλέσουμε για να κλείσουμε ώρα.")}
          </p>
          <ErrorNote message={typeof error === "string" ? error : null} />
          <Field label={t("Ονοματεπώνυμο")} name="full_name" required autoComplete="name" />
          <Field label={t("Τηλέφωνο")} name="phone" type="tel" autoComplete="tel" inputMode="tel" />
          <Field label="Email" name="email" type="email" autoComplete="email" />
          <TextArea label={t("Τι σε ενδιαφέρει; (προαιρετικό)")} name="message" rows={2} maxLength={1000} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {typeof ref === "string" && <input type="hidden" name="ref" value={ref.slice(0, 20)} />}
          {typeof src === "string" && <input type="hidden" name="src" value={src.slice(0, 30)} />}
          <Button type="submit" className="w-full py-3 text-base">{t("Στείλε")}</Button>
          <p className="text-center text-xs text-zinc-500">{t("Χρειάζεται τηλέφωνο ή email. Τα στοιχεία σου τα βλέπει μόνο το γυμναστήριο.")}</p>
        </form>
      )}
      <div className="mt-4 flex justify-center"><LangSwitch /></div>
    </div>
  );
}
