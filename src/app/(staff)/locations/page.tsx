import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Table, Td } from "@/components/ui";

async function createLocation(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  if (!name) fail("/locations", "Γράψτε όνομα.");
  const { error } = await supabase.from("locations").insert({ name, address: str(fd, "address") });
  if (error) fail("/locations", dbMessage(error));
  revalidatePath("/locations");
  redirect("/locations");
}

async function updateLocation(id: string, fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  if (!name) fail("/locations", "Γράψτε όνομα.");
  const { error } = await supabase.from("locations").update({ name, address: str(fd, "address") }).eq("id", id);
  if (error) fail("/locations", dbMessage(error));
  revalidatePath("/locations");
}

async function toggleLocation(id: string, active: boolean) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("locations").update({ active }).eq("id", id);
  if (error) fail("/locations", dbMessage(error));
  revalidatePath("/locations");
}

export default async function LocationsPage({ searchParams }: PageProps<"/locations">) {
  const { supabase } = await requireAdmin();
  const { error } = await searchParams;
  const { data: locations } = await supabase.from("locations").select("*").order("active", { ascending: false }).order("name");

  return (
    <>
      <PageTitle>Καταστήματα και χώροι</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <Card title="Νέο κατάστημα">
        <form action={createLocation} className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Field label="Όνομα" name="name" required placeholder="π.χ. Pilates studio, Massage room" />
          <Field label="Διεύθυνση (προαιρετικά)" name="address" />
          <Button type="submit">Προσθήκη</Button>
        </form>
        <p className="mt-3 text-xs text-zinc-500">
          Κάθε μάθημα, πακέτο, μέλος και έξοδο μπορεί να ανήκει σε ένα κατάστημα, ώστε να βλέπετε χωριστά πρόγραμμα και έξοδα.
        </p>
      </Card>
      <div className="mt-4">
        <Card>
          <Table head={["Όνομα και διεύθυνση", ""]} empty={!locations?.length}>
            {locations?.map((l) => (
              <tr key={l.id} className={l.active ? "" : "opacity-50"}>
                <Td>
                  <form action={updateLocation.bind(null, l.id)} className="flex flex-wrap items-center gap-2">
                    <input name="name" defaultValue={l.name} required className="rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
                    <input name="address" defaultValue={l.address ?? ""} placeholder="Διεύθυνση" className="rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
                    <button className="text-xs underline">Αποθήκευση</button>
                  </form>
                </Td>
                <Td>
                  <form action={toggleLocation.bind(null, l.id, !l.active)}>
                    <button className="text-xs underline">{l.active ? "Απενεργοποίηση" : "Ενεργοποίηση"}</button>
                  </form>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
