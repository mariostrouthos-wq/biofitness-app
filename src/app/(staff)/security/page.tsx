import { requireStaff } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { Card, PageTitle } from "@/components/ui";
import { EnrollForm } from "./enroll";
import { removeFactor } from "./actions";

/** Two-step sign-in for staff: an authenticator app on the phone gives a 6-digit code at every sign-in. */
export default async function SecurityPage({ searchParams }: PageProps<"/security">) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const { supabase } = await requireStaff({ setup2fa: true });
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp?.find((f) => f.status === "verified");
  const note = "mb-4 rounded-lg px-3 py-2 text-sm";

  return (
    <>
      <PageTitle>{t("Ασφάλεια: σύνδεση σε 2 βήματα")}</PageTitle>
      {sp.required && !factor && <p className={`${note} bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200`}>{t("Το γυμναστήριο ζητά σύνδεση σε 2 βήματα για τους διαχειριστές. Ρυθμίστε τη για να συνεχίσετε.")}</p>}
      {sp.bad && <p className={`${note} bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200`}>{t("Λάθος κωδικός. Δοκιμάστε ξανά από την αρχή.")}</p>}
      {sp.on && <p className={`${note} bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200`}>{t("Έτοιμο. Από τώρα, μετά τον κωδικό σας θα ζητείται και ο 6ψήφιος κωδικός της εφαρμογής.")}</p>}
      {sp.off && <p className={`${note} bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300`}>{t("Η σύνδεση σε 2 βήματα απενεργοποιήθηκε.")}</p>}
      <Card title={factor ? t("Ενεργή ✓") : t("Ρύθμιση")}>
        <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
          {t("Μετά το email και τον κωδικό σας, η εφαρμογή ζητά και έναν 6ψήφιο κωδικό από μια εφαρμογή στο κινητό σας (Google Authenticator, Microsoft Authenticator ή 1Password). Έτσι, ακόμα κι αν κάποιος μάθει τον κωδικό σας, δεν μπορεί να μπει.")}
        </p>
        {factor ? (
          <form action={removeFactor.bind(null, factor.id)}>
            <button className="text-sm text-red-600 underline">{t("Απενεργοποίηση")}</button>
          </form>
        ) : (
          <EnrollForm
            labels={{
              start: t("Ενεργοποίηση"),
              scan: t("1. Σκανάρετε το QR με την εφαρμογή του κινητού σας."),
              key: t("Ή γράψτε το κλειδί"),
              code: t("2. Γράψτε τον 6ψήφιο κωδικό που δείχνει"),
              confirm: t("Επιβεβαίωση"),
              failed: t("Δεν έγινε. Δοκιμάστε ξανά."),
            }}
          />
        )}
      </Card>
    </>
  );
}
