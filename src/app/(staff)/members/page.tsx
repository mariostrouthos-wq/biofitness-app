import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Card, LinkButton, PageTitle, Table, Td } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { ViberLink, WhatsAppLink } from "@/components/whatsapp";

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  const { t, date, euro } = await getI18n();
  const { supabase } = await requireStaff();
  const { q, status } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const showInactive = status === "all";

  let query = supabase
    .from("members")
    .select("id, full_name, phone, email, status, memberships(ends_on)")
    .order("full_name")
    .limit(200);
  if (search) {
    const s = search.replace(/[%,()]/g, " ");
    query = query.or(`full_name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`);
  }
  if (!showInactive) query = query.eq("status", "active");
  const { data: members } = await query;
  const ids = members?.map((m) => m.id) ?? [];
  const { data: balances } = ids.length
    ? await supabase.from("member_balances").select("member_id, balance").in("member_id", ids)
    : { data: [] };
  const balanceOf = new Map(balances?.map((b) => [b.member_id as string, Number(b.balance)]));

  return (
    <>
      <PageTitle
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/members/at-risk" className="rounded-lg border border-amber-500 px-4 py-2 text-sm text-amber-800 dark:text-amber-300">{t("⚠️ Σε κίνδυνο")}</Link>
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
          <button className="rounded-lg border px-3 py-2 text-sm">{t("Αναζήτηση")}</button>
        </form>
        <Table head={[t("Όνομα"), t("Τηλέφωνο"), t("Λήξη συνδρομής"), t("Υπόλοιπο"), ""]} empty={!members?.length}>
          {members?.map((m) => {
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
