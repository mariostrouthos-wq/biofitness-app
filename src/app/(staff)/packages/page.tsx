import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { euro, num, str } from "@/lib/format";
import { LocationSelect } from "@/components/location-select";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td } from "@/components/ui";

const kindLabel = {
  monthly: "Συνδρομή χρόνου",
  sessions: "Σύνολο επισκέψεων",
  weekly_visits: "Εβδομαδιαίες επισκέψεις",
  credits: "Credits",
  combo: "Combo",
  personal: "Personal training",
} as const;

async function createPackage(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  const price = num(fd, "price");
  if (!name || price === null) fail("/packages", "Συμπληρώστε όνομα και τιμή.");
  const kind = str(fd, "kind") ?? "monthly";
  const { error } = await supabase.from("packages").insert({
    name,
    price,
    kind,
    duration_days: num(fd, "duration_days"),
    session_count: num(fd, "session_count"),
    weekly_visits: num(fd, "weekly_visits"),
    credits: num(fd, "credits"),
    off_peak_only: fd.get("off_peak_only") === "on",
    location_id: str(fd, "location_id"),
  });
  if (error) fail("/packages", dbMessage(error));
  revalidatePath("/packages");
  redirect("/packages");
}

async function togglePackage(id: string, active: boolean) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("packages").update({ active }).eq("id", id);
  if (error) fail("/packages", dbMessage(error));
  revalidatePath("/packages");
}

export default async function PackagesPage({ searchParams }: PageProps<"/packages">) {
  const { supabase, profile } = await requireStaff();
  const { error } = await searchParams;
  const [{ data: packages }, { data: locations }] = await Promise.all([
    supabase.from("packages").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
  ]);
  const locName = new Map(locations?.map((l) => [l.id, l.name]));
  const isAdmin = profile.role === "admin";

  return (
    <>
      <PageTitle>Πακέτα και τιμές</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {isAdmin && (
        <Card title="Νέο πακέτο">
          <form action={createPackage} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2"><Field label="Όνομα" name="name" required placeholder="π.χ. Μηνιαία απεριόριστη" /></div>
            <Select label="Είδος" name="kind">
              {Object.entries(kindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Field label="Τιμή (€)" name="price" inputMode="decimal" required />
            <Field label="Διάρκεια (ημέρες)" name="duration_days" type="number" min={1} placeholder="30" />
            <Field label="Επισκέψεις" name="session_count" type="number" min={1} placeholder="π.χ. 10" />
            <Field label="Επισκέψεις/εβδομάδα" name="weekly_visits" type="number" min={1} placeholder="π.χ. 2" />
            <Field label="Credits" name="credits" type="number" min={1} placeholder="π.χ. 20" />
            <LocationSelect locations={locations ?? []} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="off_peak_only" /> Μόνο off-peak ώρες
            </label>
            <Button type="submit">Προσθήκη</Button>
          </form>
        </Card>
      )}
      <div className="mt-4">
        <Card>
          <Table head={["Όνομα", "Είδος", "Τιμή", "Διάρκεια", "Επισκέψεις / credits", ""]} empty={!packages?.length}>
            {packages?.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <Td className="font-medium">
                  {p.name}
                  {p.location_id && locName.has(p.location_id) && <span className="block text-xs text-zinc-500">{locName.get(p.location_id)}</span>}
                </Td>
                <Td>{kindLabel[p.kind as keyof typeof kindLabel]}</Td>
                <Td>{euro(p.price)}</Td>
                <Td>{p.duration_days ? `${p.duration_days} ημέρες` : "—"}</Td>
                <Td>
                  {[
                    p.session_count && `${p.session_count} επισκέψεις`,
                    p.weekly_visits && `${p.weekly_visits}/εβδομάδα`,
                    p.credits && `${p.credits} credits`,
                    p.off_peak_only && "off-peak",
                  ].filter(Boolean).join(" · ") || "—"}
                </Td>
                <Td>
                  {isAdmin && (
                    <form action={togglePackage.bind(null, p.id, !p.active)}>
                      <button className="text-xs underline">{p.active ? "Απενεργοποίηση" : "Ενεργοποίηση"}</button>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
