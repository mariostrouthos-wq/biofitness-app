import type { T } from "@/lib/i18n/core";
import type { BodyField } from "@/lib/tanita";

/** Names and units of the body composition values, translated. */
export function bodyFieldLabels(t: T): Record<BodyField, { name: string; unit: string }> {
  return {
    weight_kg: { name: t("Βάρος"), unit: "kg" },
    bmi: { name: "BMI", unit: "" },
    body_fat_pct: { name: t("Λίπος"), unit: "%" },
    fat_mass_kg: { name: t("Μάζα λίπους"), unit: "kg" },
    muscle_mass_kg: { name: t("Μυϊκή μάζα"), unit: "kg" },
    bone_mass_kg: { name: t("Οστική μάζα"), unit: "kg" },
    body_water_pct: { name: t("Νερό σώματος"), unit: "%" },
    visceral_fat: { name: t("Σπλαχνικό λίπος"), unit: "" },
    metabolic_age: { name: t("Μεταβολική ηλικία"), unit: "" },
    bmr_kcal: { name: t("Βασικός μεταβολισμός"), unit: "kcal" },
    physique_rating: { name: t("Σωματότυπος"), unit: "" },
  };
}

/** Texts of the Tanita file import (the component runs in the browser, so they are translated here). */
export function tanitaImportLabels(t: T) {
  return {
    choose: t("Επιλογή αρχείου Tanita (.csv)"),
    hint: t("Από την εφαρμογή MyTANITA: Οι μετρήσεις μου → Εξαγωγή. Δεχόμαστε και το αρχείο του TANITA App Universe και της κάρτας SD της ζυγαριάς."),
    unreadable: t("Δεν αναγνωρίστηκε το αρχείο. Στείλτε το στο γυμναστήριο για να το προσθέσουμε."),
    found: t("Βρέθηκαν {n} μετρήσεις"),
    date: t("Ημερομηνία"),
    person: t("Άτομο στο αρχείο"),
    member: t("Μέλος"),
    search: t("Αναζήτηση μέλους…"),
    noMatch: t("Δεν βρέθηκε μέλος"),
    skipGroup: t("— Να μην αποθηκευτεί —"),
    save: t("Αποθήκευση"),
    saving: t("Αποθήκευση…"),
    saved: t("Αποθηκεύτηκαν {added} νέες μετρήσεις. {skipped} υπήρχαν ήδη ή παραλείφθηκαν."),
    cancel: t("Ακύρωση"),
    unknown: t("Χωρίς όνομα"),
    more: t("και {n} ακόμα…"),
  };
}
export type TanitaImportLabels = ReturnType<typeof tanitaImportLabels>;
