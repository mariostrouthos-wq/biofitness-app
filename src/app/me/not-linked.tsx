import { getI18n } from "@/lib/i18n/server";

/** Shown when the signed-in email does not match any member yet. */
export async function NotLinked({ email }: { email: string | null }) {
  const { t } = await getI18n();
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
      <p className="mb-1 font-medium">{t("Ο λογαριασμός σας δεν έχει συνδεθεί ακόμα με μέλος.")}</p>
      <p>{t("Ζητήστε από το γυμναστήριο να καταχωρίσει το email {email} στην καρτέλα σας και ανοίξτε ξανά την εφαρμογή.", { email: email ?? "" })}</p>
    </div>
  );
}
