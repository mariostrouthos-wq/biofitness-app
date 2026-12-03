import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { decodeCsv, parseCsv, parseXlsx, rowsToMembers } from "@/lib/import";
import { Button, Card, ErrorNote, PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

async function importMembers(fd: FormData) {
  "use server";
  const { supabase } = await requireStaff();
  const back = "/members/import";
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) fail(back, "Επιλέξτε αρχείο.");
  if (file.size > 5 * 1024 * 1024) fail(back, "Το αρχείο είναι πολύ μεγάλο (όριο 5 MB).");

  const isXlsx = /\.xlsx$/i.test(file.name);
  let rows: string[][];
  try {
    rows = isXlsx ? await parseXlsx(await file.arrayBuffer()) : parseCsv(decodeCsv(await file.arrayBuffer()));
  } catch {
    fail(back, "Δεν ήταν δυνατή η ανάγνωση του αρχείου. Χρησιμοποιήστε .csv ή .xlsx.");
  }
  const { members, skipped, columns } = rowsToMembers(rows);
  if (!columns.includes("full") && !columns.includes("first")) {
    fail(back, "Δεν βρέθηκε στήλη ονόματος. Η πρώτη γραμμή πρέπει να έχει επικεφαλίδες, π.χ. «Όνομα», «Επώνυμο», «Email», «Τηλέφωνο».");
  }

  // Skip people who already exist
  const { data: existing } = await supabase.from("members").select("full_name, email, phone, card_number");
  const cards = new Set(existing?.map((m) => m.card_number).filter(Boolean));
  // A card number already in use stays empty, so the import never fails on the unique index
  const seenCards = new Set<string>();
  for (const m of members) {
    if (m.card_number && (cards.has(m.card_number) || seenCards.has(m.card_number))) m.card_number = null;
    else if (m.card_number) seenCards.add(m.card_number);
  }
  // Same person = same name and same email or phone (families often share an email)
  const keyOf = (m: { full_name: string; email: string | null; phone: string | null }) =>
    `${m.full_name.trim().toLowerCase()}|${m.email?.toLowerCase() ?? m.phone ?? ""}`;
  const known = new Set(existing?.map(keyOf));
  const fresh = members.filter((m) => !known.has(keyOf(m)));
  const usedEmails = new Set(existing?.map((m) => m.email?.toLowerCase()).filter(Boolean));
  for (const m of fresh) {
    if (m.email && usedEmails.has(m.email)) {
      m.notes = [m.notes, `Κοινό email με άλλο μέλος: ${m.email}`].filter(Boolean).join("\n");
      m.email = null;
    }
  }

  if (fresh.length) {
    const { error } = await supabase.from("members").insert(fresh);
    if (error) fail(back, dbMessage(error));
  }
  revalidatePath("/members");
  redirect(`${back}?added=${fresh.length}&existing=${members.length - fresh.length}&skipped=${skipped}`);
}

export default async function ImportPage({ searchParams }: PageProps<"/members/import">) {
  const { t } = await getI18n();
  await requireStaff();
  const { error, added, existing, skipped } = await searchParams;
  return (
    <>
      <PageTitle>{t("Εισαγωγή μελών")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof added === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {t("Προστέθηκαν {added} μέλη. Υπήρχαν ήδη {existing}. Παραλείφθηκαν {skipped} γραμμές χωρίς όνομα ή διπλές.", { added: String(added), existing: String(existing), skipped: String(skipped) })}
        </p>
      )}
      <Card>
        <form action={importMembers} className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {t("Ανεβάστε αρχείο Excel (.xlsx) ή CSV, π.χ. την εξαγωγή από Trainerize ή GymMaster. Η πρώτη γραμμή πρέπει να έχει επικεφαλίδες.")}{" "}
            {t("Αναγνωρίζονται στήλες στα ελληνικά ή αγγλικά: Όνομα/First Name, Επώνυμο/Last Name, Ονοματεπώνυμο/Name, Email, Τηλέφωνο/Phone, Διεύθυνση, Κάρτα, Υπόλοιπο, Λήξη, Ημερομηνία γέννησης/Birthday, Σημειώσεις/Notes. Όσοι υπάρχουν ήδη δεν διπλασιάζονται.")}
          </p>
          <input type="file" name="file" accept=".csv,.xlsx,text/csv" required className="block text-sm" />
          <Button type="submit">{t("Εισαγωγή")}</Button>
        </form>
      </Card>
    </>
  );
}
