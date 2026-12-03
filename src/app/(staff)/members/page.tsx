import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { date, euro } from "@/lib/format";
import { Card, LinkButton, PageTitle, Table, Td } from "@/components/ui";

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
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
            <a href="/members/export" download className="rounded-lg border px-4 py-2 text-sm">Εξαγωγή Excel</a>
            <Link href="/members/import" className="rounded-lg border px-4 py-2 text-sm">Εισαγωγή</Link>
            <LinkButton href="/members/new">+ Νέο μέλος</LinkButton>
          </div>
        }
      >
        Μέλη
      </PageTitle>
      <Card>
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={search} placeholder="Αναζήτηση με όνομα, τηλέφωνο ή email"
            className="min-w-64 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="status" value="all" defaultChecked={showInactive} /> Και ανενεργά
          </label>
          <button className="rounded-lg border px-3 py-2 text-sm">Αναζήτηση</button>
        </form>
        <Table head={["Όνομα", "Τηλέφωνο", "Λήξη συνδρομής", "Υπόλοιπο", ""]} empty={!members?.length}>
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
                <Td>{m.phone ?? "—"}</Td>
                <Td>{date(ends)}</Td>
                <Td className={balance > 0 ? "text-red-600" : ""}>{euro(balance)}</Td>
                <Td className="text-zinc-500">{m.status === "inactive" ? "Ανενεργό" : ""}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
