import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Card, LinkButton, PageTitle, Table, Td } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { ViberLink, WhatsAppLink } from "@/components/whatsapp";

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  const { t, date, euro } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const { q, status, mine, sort } = await searchParams;
  const onlyMine = mine === "1";
  const order = sort === "expiry" || sort === "balance" || sort === "newest" ? sort : "name";
  const search = typeof q === "string" ? q.trim() : "";
  const showInactive = status === "all";

  let query = supabase
    .from("members")
    .select("id, full_name, phone, email, status, created_at, memberships(ends_on)")
    .order(order === "newest" ? "created_at" : "full_name", { ascending: order !== "newest" })
    .limit(order === "name" || order === "newest" ? 200 : 3000);
  if (search) {
    const s = search.replace(/[%,()]/g, " ");
    query = query.or(`full_name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`);
  }
  if (!showInactive) query = query.eq("status", "active");
  if (onlyMine) query = query.eq("trainer_id", profile.id);
  const { data: found } = await query;
  const allIds = found?.map((m) => m.id) ?? [];
  const balanceOf = new Map<string, number>();
  for (let i = 0; i < allIds.length; i += 300) {
    const { data: balances } = await supabase.from("member_balances").select("member_id, balance").in("member_id", allIds.slice(i, i + 300));
    for (const b of balances ?? []) balanceOf.set(b.member_id as string, Number(b.balance));
  }
  const endsOf = (m: NonNullable<typeof found>[number]) =>
    (m.memberships as { ends_on: string | null }[]).map((x) => x.ends_on).filter(Boolean).sort().pop() ?? null;
  const members = [...(found ?? [])]
    .sort((a, b) =>
      order === "balance" ? (balanceOf.get(b.id) ?? 0) - (balanceOf.get(a.id) ?? 0)
      : order === "expiry" ? (endsOf(a) ?? "9999").localeCompare(endsOf(b) ?? "9999")
      : 0,
    )
    .slice(0, 200);

  return (
    <>
      <PageTitle
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/members/at-risk" className="rounded-lg border border-amber-500 px-4 py-2 text-sm text-amber-800 dark:text-amber-300">{t("⚠️ Σε κίνδυνο")}</Link>
            <Link href="/members/fitnutriplans" className="rounded-lg border px-4 py-2 text-sm">📱 Fit&amp;NutriPlans</Link>
            <Link href="/kiosk" className="rounded-lg border px-4 py-2 text-sm">{t("📷 Kiosk check-in")}</Link>
            <Link href="/members/health" className="rounded-lg border px-4 py-2 text-sm">{t("📋 Κάρτες υγείας")}</Link>
            <a href="/members/export" download className="rounded-lg border px-4 py-2 text-sm">{t("Εξαγωγή Excel")}</a>
            <Link href="/members/import" className="rounded-lg border px-4 py-2 text-sm">{t("Εισαγωγή")}</Link>
            <Link href="/members/tanita" className="rounded-lg border px-4 py-2 text-sm">{t("⚖️ Tanita")}</Link>
            <LinkButton href="/members/new">{t("+ Νέο μέλος")}</LinkButton>
          </div>
        }
      >
        {t("Μέλη")}
      </PageTitle>
      <Card>
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={search} placeholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")}
            className="min-w-64 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="status" value="all" defaultChecked={showInactive} /> {t("Και ανενεργά")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="mine" value="1" defaultChecked={onlyMine} /> {t("Οι πελάτες μου")}
          </label>
          <select name="sort" defaultValue={order} aria-label={t("Ταξινόμηση")} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
            <option value="name">{t("Ταξινόμηση: όνομα")}</option>
            <option value="expiry">{t("Ταξινόμηση: λήγουν πρώτα")}</option>
            <option value="balance">{t("Ταξινόμηση: χρωστούν περισσότερα")}</option>
            <option value="newest">{t("Ταξινόμηση: νεότερα μέλη")}</option>
          </select>
          <button className="rounded-lg border px-3 py-2 text-sm">{t("Αναζήτηση")}</button>
        </form>
        <Table head={[t("Όνομα"), t("Τηλέφωνο"), t("Λήξη συνδρομής"), t("Υπόλοιπο"), ""]} empty={!members.length}>
          {members.map((m) => {
            const ends = (m.memberships as { ends_on: string | null }[])
              .map((x) => x.ends_on)
              .filter(Boolean)
              .sort()
              .pop();
            const balance = balanceOf.get(m.id) ?? 0;
            return (
              <tr key={m.id}>
                <Td><Link href={`/members/${m.id}`} className="font-medium underline">{m.full_name}</Link></Td>
                <Td>
                  <span className="inline-flex items-center gap-1">
                    {m.phone ?? "—"}
                    <WhatsAppLink phone={m.phone} title={t("Μήνυμα στο WhatsApp")} />
                    <ViberLink phone={m.phone} title={t("Μήνυμα στο Viber")} />
                  </span>
                </Td>
                <Td>{date(ends)}</Td>
                <Td className={balance > 0 ? "text-red-600" : ""}>{euro(balance)}</Td>
                <Td className="text-zinc-500">{m.status === "inactive" ? t("Ανενεργό") : ""}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
