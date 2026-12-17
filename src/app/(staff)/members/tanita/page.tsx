import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { Card, PageTitle } from "@/components/ui";
import { TanitaImport } from "@/components/tanita-import";
import { bodyFieldLabels, tanitaImportLabels } from "@/components/tanita-labels";
import type { PickerMember } from "@/components/member-picker";
import type { BodyField } from "@/lib/tanita";

/** Staff: one Tanita file with many members (TANITA App Universe "Export all" or the scale's SD card). */
export default async function TanitaBulkPage() {
  const { t, locale } = await getI18n();
  const { supabase } = await requireStaff();
  const members: PickerMember[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("members").select("id, full_name, phone, email").order("full_name").range(from, from + 999);
    members.push(...((data ?? []) as PickerMember[]));
    if (!data || data.length < 1000) break;
  }
  const fieldNames = Object.fromEntries(Object.entries(bodyFieldLabels(t)).map(([k, v]) => [k, v.name])) as Record<BodyField, string>;

  return (
    <div className="space-y-4">
      <PageTitle action={<Link href="/members" className="rounded-lg border px-4 py-2 text-sm">{t("← Μέλη")}</Link>}>{t("Μετρήσεις Tanita για πολλά μέλη")}</PageTitle>
      <Card>
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
          <li>{t("TANITA App Universe: Profile → Professional → Export All Data. Ή αντιγράψτε το αρχείο από την κάρτα SD της ζυγαριάς.")}</li>
          <li>{t("Ανεβάστε το αρχείο εδώ. Κάθε άτομο του αρχείου αντιστοιχίζεται σε μέλος με το email ή το όνομα· ελέγξτε και διορθώστε όπου χρειάζεται.")}</li>
          <li>{t("Πατήστε Αποθήκευση. Μετρήσεις που υπάρχουν ήδη παραλείπονται, οπότε μπορείτε να ανεβάζετε το ίδιο αρχείο ξανά.")}</li>
        </ol>
        <TanitaImport mode={{ kind: "bulk", members }} labels={tanitaImportLabels(t)} fieldNames={fieldNames} locale={locale} />
      </Card>
    </div>
  );
}
