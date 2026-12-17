import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getMyGym } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { Scanner } from "./scanner";

/** Front-desk tablet: members show the QR from their card in the app and the entry is recorded. Staff sign in once. */
export default function KioskPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-zinc-950" />}>
      <Kiosk />
    </Suspense>
  );
}

async function Kiosk() {
  await requireStaff();
  const { t } = await getI18n();
  const gym = await getMyGym();
  return (
    <Scanner
      gymName={gym.name}
      labels={{
        start: t("Έναρξη σάρωσης"),
        hint: t("Δείξε το QR της κάρτας μέλους (Εφαρμογή → Κάρτα) στην κάμερα."),
        welcome: t("Καλώς ήρθες!"),
        again: t("Η είσοδος έχει ήδη καταγραφεί."),
        expired: t("Χωρίς ενεργή συνδρομή. Πέρασε από τη ρεσεψιόν."),
        unknown: t("Άγνωστος κωδικός"),
        left: t("Απομένουν {n} επισκέψεις"),
        until: t("έως {date}"),
        due: t("Οφειλή {amount}"),
        camera: t("Δεν δόθηκε πρόσβαση στην κάμερα. Επιτρέψτε την στις ρυθμίσεις του browser."),
        error: t("Κάτι πήγε στραβά. Δοκιμάστε ξανά."),
      }}
    />
  );
}
