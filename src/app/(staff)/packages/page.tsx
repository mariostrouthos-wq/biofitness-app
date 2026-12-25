import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str } from "@/lib/format";
import { LocationSelect } from "@/components/location-select";
import { Button, Card, ErrorNote, Field, OkNote, PageTitle, Select, Table, Td, TextArea } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { includesList, packageFacts } from "@/lib/package-info";

const kindLabel = {
  monthly: "Συνδρομή χρόνου",
  sessions: "Σύνολο επισκέψεων",
  weekly_visits: "Εβδομαδιαίες επισκέψεις",
  credits: "Credits",
  combo: "Combo",
  personal: "Personal training",
} as const;

/** Creates a package, or changes one (memberships already sold keep their own price and dates). */
async function savePackage(id: string | null, fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const back = id ? `/packages?edit=${id}` : "/packages";
  const name = str(fd, "name");
  const price = num(fd, "price");
  if (!name || price === null) fail(back, "Συμπληρώστε όνομα και τιμή.");
  const row: Record<string, unknown> = {
    name,
    price,
    kind: str(fd, "kind") ?? "monthly",
    duration_days: num(fd, "duration_days"),
    session_count: num(fd, "session_count"),
    weekly_visits: num(fd, "weekly_visits"),
    credits: num(fd, "credits"),
    off_peak_only: fd.get("off_peak_only") === "on",
    sell_online: fd.get("sell_online") === "on",
    location_id: str(fd, "location_id"),
  };
  // The box is there only once its SQL has run
  if (fd.has("includes")) row.includes = includesList(str(fd, "includes"));
  const { error } = id ? await supabase.from("packages").update(row).eq("id", id) : await supabase.from("packages").insert(row);
  if (error) fail(back, dbMessage(error));
  revalidatePath("/packages");
  redirect("/packages?saved=1");
}

async function toggleOnline(id: string, sell_online: boolean) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("packages").update({ sell_online }).eq("id", id);
  if (error) fail("/packages", dbMessage(error));
  revalidatePath("/packages");
}

async function togglePackage(id: string, active: boolean) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("packages").update({ active }).eq("id", id);
  if (error) fail("/packages", dbMessage(error));
  revalidatePath("/packages");
}

export default async function PackagesPage({ searchParams }: PageProps<"/packages">) {
  const { t, euro } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const { error, edit, saved } = await searchParams;
  const [{ data: packages }, { data: locations }] = await Promise.all([
    supabase.from("packages").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
  ]);
  const locName = new Map(locations?.map((l) => [l.id, l.name]));
  const isAdmin = profile.role === "admin";

  const editing = isAdmin && typeof edit === "string" ? packages?.find((p) => p.id === edit) ?? null : null;
  const { error: noIncludes } = await supabase.from("packages").select("includes").limit(1);

  return (
    <>
      <PageTitle>{t("Πακέτα και τιμές")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {saved && <OkNote>{t("Αποθηκεύτηκε.")}</OkNote>}
      {isAdmin && (
        <Card title={editing ? t("Αλλαγή πακέτου") : t("Νέο πακέτο")}>
          <form key={editing?.id ?? "new"} action={savePackage.bind(null, editing?.id ?? null)} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2"><Field label={t("Όνομα")} name="name" defaultValue={editing?.name ?? ""} required placeholder={t("π.χ. Μηνιαία απεριόριστη")} /></div>
            <Select label={t("Είδος")} name="kind" defaultValue={editing?.kind ?? "monthly"}>
              {Object.entries(kindLabel).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
            </Select>
            <Field label={t("Τιμή (€)")} name="price" defaultValue={editing?.price ?? ""} inputMode="decimal" required />
            <Field label={t("Διάρκεια (ημέρες)")} name="duration_days" defaultValue={editing?.duration_days ?? ""} type="number" min={1} placeholder="30" />
            <Field label={t("Επισκέψεις")} name="session_count" defaultValue={editing?.session_count ?? ""} type="number" min={1} placeholder={t("π.χ. 10")} />
            <Field label={t("Επισκέψεις/εβδομάδα")} name="weekly_visits" defaultValue={editing?.weekly_visits ?? ""} type="number" min={1} placeholder={t("π.χ. 2")} />
            <Field label="Credits" name="credits" defaultValue={editing?.credits ?? ""} type="number" min={1} placeholder={t("π.χ. 20")} />
            <LocationSelect locations={locations ?? []} defaultValue={editing?.location_id} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="off_peak_only" defaultChecked={!!editing?.off_peak_only} /> {t("Μόνο off-peak ώρες")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="sell_online" defaultChecked={!!editing?.sell_online} /> {t("Αγορά online από τους πελάτες")}
            </label>
            {!noIncludes && (
              <div className="sm:col-span-4">
                <TextArea label={t("Τι περιλαμβάνει (ένα σε κάθε γραμμή, το βλέπουν τα μέλη)")} name="includes" rows={4} defaultValue={(editing?.includes as string[] | undefined)?.join("\n") ?? ""} placeholder={t("π.χ. Όλα τα ομαδικά μαθήματα")} />
              </div>
            )}
            <div className="flex items-center gap-4 sm:col-span-4">
              <Button type="submit">{editing ? t("Αποθήκευση") : t("Προσθήκη")}</Button>
              {editing && <Link href="/packages" className="text-sm underline">{t("Άκυρο")}</Link>}
              {editing && <span className="text-xs text-zinc-500">{t("Όσες συνδρομές έχουν ήδη πουληθεί κρατούν την τιμή και τις ημερομηνίες τους.")}</span>}
            </div>
          </form>
        </Card>
      )}
      <div className="mt-4">
        <Card>
          <Table head={[t("Όνομα"), t("Είδος"), t("Τιμή"), t("Τι παίρνει το μέλος"), t("Online"), ""]} empty={!packages?.length}>
            {packages?.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <Td className="font-medium">
                  {p.name}
                  {p.location_id && locName.has(p.location_id) && <span className="block text-xs text-zinc-500">{locName.get(p.location_id)}</span>}
                </Td>
                <Td>{t(kindLabel[p.kind as keyof typeof kindLabel])}</Td>
                <Td>{euro(p.price)}</Td>
                <Td>
                  <ul className="min-w-48 text-xs text-zinc-600 dark:text-zinc-400">{packageFacts(p, t).map((f) => <li key={f}>✓ {f}</li>)}</ul>
                </Td>
                <Td>
                  {isAdmin ? (
                    <form action={toggleOnline.bind(null, p.id, !p.sell_online)}>
                      <button className={`text-xs ${p.sell_online ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-zinc-500 underline"}`}>
                        {p.sell_online ? `✓ ${t("Ναι")}` : t("Όχι")}
                      </button>
                    </form>
                  ) : p.sell_online ? `✓ ${t("Ναι")}` : "—"}
                </Td>
                <Td>
                  {isAdmin && (
                    <form action={togglePackage.bind(null, p.id, !p.active)} className="flex flex-wrap gap-x-3">
                      <Link href={`/packages?edit=${p.id}`} className="text-xs underline">{t("Αλλαγή")}</Link>
                      <button className="text-xs underline">{p.active ? t("Απενεργοποίηση") : t("Ενεργοποίηση")}</button>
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
