import { getI18n } from "@/lib/i18n/server";
import { TellGym } from "./tell-gym";

export async function TellMyGym() {
  const { t } = await getI18n();
  return (
    <TellGym
      text={`${t("Γεια σας! Θα ήθελα να κλείνω μαθήματα και να βλέπω τη συνδρομή μου από το κινητό. Το BioZeus το κάνει για γυμναστήρια:")} https://www.biozeusfitness.com`}
      labels={{ title: t("Το γυμναστήριό σου δεν έχει BioZeus;"), sub: t("Στείλε του ένα έτοιμο μήνυμα."), share: t("Κοινοποίηση"), copied: t("Αντιγράφηκε ✓") }}
    />
  );
}
