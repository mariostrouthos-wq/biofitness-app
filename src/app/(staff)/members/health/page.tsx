import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { HEALTH_FORM_VERSION } from "@/lib/health-form";
import { Card, PageTitle, Table, Td } from "@/components/ui";

type Row = { id: string; full_name: string; profile_id: string | null; status: string };
type Decl = { member_id: string; form_version: string; has_risk: boolean; signed_at: string };

/** Staff: who has signed the current health declaration and who has not. */
export default async function HealthListPage({ searchParams }: PageProps<"/members/health">) {
  const { t, dateTime } = await getI18n();
  const { supabase } = await requireStaff();
  const { show } = await searchParams;
  const filter = show === "signed" || show === "risk" ? show : "unsigned";

  const members: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("members").select("id, full_name, profile_id, status").eq("status", "active").order("full_name").range(from, from + 999);
    members.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) break;
  }
  const { data: decls, error } = await supabase
    .from("health_declarations")
    .select("member_id, form_version, has_risk, signed_at")
    .eq("form_version", HEALTH_FORM_VERSION)
    .order("signed_at", { ascending: false })
    .range(0, 9999);
  const latest = new Map<string, Decl>();
  for (const d of (decls ?? []) as Decl[]) if (!latest.has(d.member_id)) latest.set(d.member_id, d);

  const signed = members.filter((m) => latest.has(m.id));
  const unsigned = members.filter((m) => !latest.has(m.id));
  const risk = signed.filter((m) => latest.get(m.id)!.has_risk);
  const list = filter === "signed" ? signed : filter === "risk" ? risk : unsigned;
  const tab = (key: string, label: string, n: number) => (
    <Link href={`/members/health?show=${key}`} className={`rounded-lg border px-3 py-2 text-sm ${filter === key ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>
      {label} ({n})
    </Link>
  );

  return (
    <>
      <PageTitle>{t("Κάρτες υγείας")}</PageTitle>
      {error && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t("Η κάρτα υγείας δεν έχει ενεργοποιηθεί ακόμα στη βάση (χρειάζεται να τρέξει το νέο SQL).")}</p>}
      <Card>
        <p className="mb-3 text-sm text-zinc-500">
          {t("Ενεργά μέλη: {n}. Όσοι δεν έχουν υπογράψει θα δουν την κάρτα υγείας μόλις ανοίξουν την εφαρμογή και δεν θα μπορούν να συνεχίσουν πριν την υπογράψουν.", { n: members.length })}
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {tab("unsigned", t("Δεν έχουν υπογράψει"), unsigned.length)}
          {tab("signed", t("Υπέγραψαν"), signed.length)}
          {tab("risk", t("⚠️ Με ΝΑΙ σε ερώτηση"), risk.length)}
        </div>
        <Table head={[t("Όνομα"), t("Εφαρμογή"), t("Υπογραφή")]} empty={!list.length}>
          {list.map((m) => {
            const d = latest.get(m.id);
            return (
              <tr key={m.id}>
                <Td><Link href={`/members/${m.id}`} className="font-medium underline">{m.full_name}</Link></Td>
                <Td className="text-zinc-500">{m.profile_id ? t("Έχει λογαριασμό") : t("Δεν έχει μπει ακόμα")}</Td>
                <Td>
                  {d ? (
                    <Link href={`/members/${m.id}/health`} className="underline">
                      {d.has_risk ? "⚠️ " : "✅ "}{dateTime(d.signed_at)}
                    </Link>
                  ) : "—"}
                </Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
