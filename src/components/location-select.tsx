import { Select } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

export type Location = { id: string; name: string };

/** Location picker; hidden while no locations exist. */
export async function LocationSelect({ locations, defaultValue }: { locations: Location[]; defaultValue?: string | null }) {
  if (!locations.length) return null;
  const { t } = await getI18n();
  return (
    <Select label={t("Κατάστημα")} name="location_id" defaultValue={defaultValue ?? ""}>
      <option value="">—</option>
      {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
    </Select>
  );
}
