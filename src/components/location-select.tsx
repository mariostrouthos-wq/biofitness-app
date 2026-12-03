import { Select } from "@/components/ui";

export type Location = { id: string; name: string };

/** Location picker; hidden while no locations exist. */
export function LocationSelect({ locations, defaultValue }: { locations: Location[]; defaultValue?: string | null }) {
  if (!locations.length) return null;
  return (
    <Select label="Κατάστημα" name="location_id" defaultValue={defaultValue ?? ""}>
      <option value="">—</option>
      {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
    </Select>
  );
}
