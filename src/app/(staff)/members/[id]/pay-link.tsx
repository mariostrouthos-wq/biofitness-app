import { getI18n } from "@/lib/i18n/server";
import { PayLinkBox } from "./pay-link-box";

type Props = { url: string; owed: number; dueNow: number; phone: string | null; firstName: string; online: boolean; send: (fd: FormData) => Promise<void> };

/** The member's pay link: copy it, open it in WhatsApp, or send it on their channel. Optional set amount. */
export async function PayLink({ url, owed, dueNow, phone, firstName, online, send }: Props) {
  const { t } = await getI18n();
  return (
    <details className="mt-4 rounded-lg border border-emerald-200 p-3 dark:border-emerald-900" open={owed > 0}>
      <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">💳 {t("Σύνδεσμος πληρωμής online")}</summary>
      {!online && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {t("Η online πληρωμή δεν είναι ακόμα ενεργή: λείπουν τα κλειδιά Viva / Revolut στο Vercel. Ο σύνδεσμος δείχνει μόνο το υπόλοιπο.")}
        </p>
      )}
      <PayLinkBox
        url={url}
        phone={phone}
        defaultAmount={dueNow > 0 && dueNow < owed ? dueNow.toFixed(2) : ""}
        send={send}
        labels={{
          amount: t("Ποσό (κενό = το μέλος διαλέγει ληξιπρόθεσμο ή όλο το υπόλοιπο)"),
          copy: t("Αντιγραφή"),
          copied: t("Αντιγράφηκε ✓"),
          whatsapp: t("WhatsApp"),
          send: t("Αποστολή (email / Telegram / Viber)"),
          wa: t("Γεια σου {name}! Μπορείς να πληρώσεις online με κάρτα εδώ:", { name: firstName }),
        }}
      />
    </details>
  );
}
