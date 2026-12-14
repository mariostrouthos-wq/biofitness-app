import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { NotLinked } from "../not-linked";
import { BodyComposition } from "@/components/body-composition";
import { TanitaImport } from "@/components/tanita-import";
import { MyTanitaButton } from "@/components/mytanita-button";
import { bodyFieldLabels, tanitaImportLabels } from "@/components/tanita-labels";
import type { BodyField } from "@/lib/tanita";

const card = "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

/** Member: body composition from the Tanita scale, with the MyTANITA app one tap away. */
export default async function BodyPage() {
  const { t, locale } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const fieldNames = Object.fromEntries(Object.entries(bodyFieldLabels(t)).map(([k, v]) => [k, v.name])) as Record<BodyField, string>;
  const body = await BodyComposition({ supabase, memberId: member.id, card });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">⚖️ {t("Σύσταση σώματος")}</h1>
        <Link href="/me/account" className="text-sm text-zinc-500 underline">{t("← Λογαριασμός")}</Link>
      </div>
      <section className={`${card} space-y-2`}>
        <h2 className="font-semibold">MyTANITA</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("Ζυγιστείτε στη Tanita του γυμναστηρίου ή στη δική σας. Οι μετρήσεις σας εμφανίζονται εδώ, μαζί με την πρόοδο της προπόνησης.")}</p>
        <MyTanitaButton label={t("Άνοιγμα MyTANITA")} stores={t("Κατεβάστε την εφαρμογή MyTANITA:")} />
      </section>
      {body ?? <p className={`${card} text-sm text-zinc-500`}>{t("Δεν υπάρχουν ακόμα μετρήσεις. Ανεβάστε το αρχείο από τη MyTANITA ή ζητήστε μια μέτρηση στο γυμναστήριο.")}</p>}
      <section className={card}>
        <h2 className="mb-2 font-semibold">{t("Ανέβασμα από τη MyTANITA")}</h2>
        <TanitaImport mode={{ kind: "self" }} labels={tanitaImportLabels(t)} fieldNames={fieldNames} locale={locale} />
      </section>
    </div>
  );
}
