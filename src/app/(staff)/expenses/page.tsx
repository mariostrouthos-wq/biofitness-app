import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { num, str, today } from "@/lib/format";
import { LocationSelect } from "@/components/location-select";
import { AddCard, Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td, TextButton } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

async function createExpense(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const name = str(fd, "name");
  const amount = num(fd, "amount");
  if (!name || !amount) fail("/expenses", "Συμπληρώστε περιγραφή και ποσό.");
  const { error } = await supabase.from("expenses").insert({
    name,
    amount,
    spent_on: str(fd, "spent_on") ?? today(),
    vat_pct: num(fd, "vat_pct") ?? 19,
    category_id: str(fd, "category_id"),
    location_id: str(fd, "location_id"),
    note: str(fd, "note"),
  });
  if (error) fail("/expenses", dbMessage(error));
  revalidatePath("/expenses");
  redirect(`/expenses?month=${(str(fd, "spent_on") ?? today()).slice(0, 7)}`);
}

async function deleteExpense(id: string) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) fail("/expenses", dbMessage(error));
  revalidatePath("/expenses");
}

function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { from: `${month}-01`, to: `${next}-01` };
}

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const { t, date, euro } = await getI18n();
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : today().slice(0, 7);
  const { from, to } = monthRange(month);

  const [expenses, categories, payments, locations] = await Promise.all([
    supabase.from("expenses").select("id, name, spent_on, amount, vat_pct, note, category_id, location_id")
      .gte("spent_on", from).lt("spent_on", to).order("spent_on", { ascending: false }),
    supabase.from("expense_categories").select("id, name").order("name"),
    supabase.from("payments").select("amount").gte("paid_on", from).lt("paid_on", to),
    supabase.from("locations").select("id, name").order("name"),
  ]);
  const locName = new Map(locations.data?.map((l) => [l.id, l.name]));
  const catName = new Map(categories.data?.map((c) => [c.id, c.name]));
  const spent = expenses.data?.reduce((s, e) => s + Number(e.amount), 0) ?? 0;
  const income = payments.data?.reduce((s, p) => s + Number(p.amount), 0) ?? 0;
  const byCategory = new Map<string, number>();
  for (const e of expenses.data ?? []) {
    const k = catName.get(e.category_id ?? "") ?? t("Χωρίς κατηγορία");
    byCategory.set(k, (byCategory.get(k) ?? 0) + Number(e.amount));
  }

  return (
    <>
      <PageTitle
        action={
          <form className="flex items-center gap-2 text-sm">
            <input type="month" name="month" defaultValue={month} className="rounded-lg border border-zinc-300 px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900" />
            <Button type="submit" variant="ghost">{t("Προβολή")}</Button>
          </form>
        }
      >
        {t("Έξοδα")}
      </PageTitle>
      <ErrorNote message={error} />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-4">
        <Card title={t("Έσοδα μήνα")}><p className="whitespace-nowrap text-base font-semibold tabular-nums sm:text-2xl text-emerald-600">{euro(income)}</p></Card>
        <Card title={t("Έξοδα μήνα")}><p className="whitespace-nowrap text-base font-semibold tabular-nums sm:text-2xl text-red-600">{euro(spent)}</p></Card>
        <Card title={t("Κέρδος")}><p className={`whitespace-nowrap text-base font-semibold tabular-nums sm:text-2xl ${income - spent >= 0 ? "text-emerald-600" : "text-red-600"}`}>{euro(income - spent)}</p></Card>
      </div>

      <AddCard title={t("Νέο έξοδο")} open={!!error}>
        <form action={createExpense} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="sm:col-span-2"><Field label={t("Περιγραφή")} name="name" required placeholder={t("π.χ. Ενοίκιο Δεκεμβρίου")} /></div>
          <Field label={t("Ποσό (€)")} name="amount" inputMode="decimal" required />
          <Field label={t("Ημερομηνία")} name="spent_on" type="date" defaultValue={today()} />
          <Select label={t("Κατηγορία")} name="category_id">
            <option value="">—</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <LocationSelect locations={locations.data ?? []} />
          <Field label={t("ΦΠΑ %")} name="vat_pct" inputMode="decimal" defaultValue="19" />
          <div className="sm:col-span-2"><Field label={t("Σημείωση")} name="note" /></div>
          <Button type="submit">{t("Προσθήκη")}</Button>
        </form>
      </AddCard>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <Table head={[t("Ημερομηνία"), t("Περιγραφή"), t("Κατηγορία"), t("Ποσό"), ""]} empty={!expenses.data?.length}>
              {expenses.data?.map((e) => (
                <tr key={e.id}>
                  <Td>{date(e.spent_on)}</Td>
                  <Td className="font-medium">{e.name}{e.note && <span className="block text-xs text-zinc-500">{e.note}</span>}</Td>
                  <Td>
                    {catName.get(e.category_id ?? "") ?? "—"}
                    {e.location_id && locName.has(e.location_id) && <span className="block text-xs text-zinc-500">{locName.get(e.location_id)}</span>}
                  </Td>
                  <Td>{euro(e.amount)}<span className="block text-xs text-zinc-500">{t("ΦΠΑ")} {e.vat_pct}%</span></Td>
                  <Td>
                    <form action={deleteExpense.bind(null, e.id)}><TextButton confirm={t("Να διαγραφεί το έξοδο;")} className="text-xs text-red-600 underline">{t("Διαγραφή")}</TextButton></form>
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
        <Card title={t("Ανά κατηγορία")}>
          <ul className="space-y-1 text-sm">
            {[...byCategory].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <li key={k} className="flex justify-between"><span>{k}</span><span>{euro(v)}</span></li>
            ))}
            {!byCategory.size && <li className="text-zinc-500">{t("Κανένα έξοδο")}</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
