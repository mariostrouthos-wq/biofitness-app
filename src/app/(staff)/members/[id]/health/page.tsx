import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { HEALTH_FORM_VERSION } from "@/lib/health-form";
import { PrintButton } from "@/components/print-button";
import { SignedDeclaration } from "@/components/health-declaration";

/** Staff: the member's signed health declarations (newest first), ready to print or save as PDF. */
export default async function MemberHealthPage({ params }: PageProps<"/members/[id]/health">) {
  const { t } = await getI18n();
  const { id } = await params;
  const { supabase } = await requireStaff();
  const { data: member } = await supabase.from("members").select("id, full_name").eq("id", id).maybeSingle();
  if (!member) notFound();
  const { data: rows } = await supabase
    .from("health_declarations")
    .select("id, form_version, form, answers, has_risk, details, medications, doctor_clearance, guardian, emergency_name, emergency_phone, signer_name, signature, signed_at, ip, user_agent")
    .eq("member_id", id)
    .order("signed_at", { ascending: false });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link href={`/members/${id}`} className="text-sm text-zinc-500">← {member.full_name}</Link>
        <span className="ml-auto"><PrintButton label={t("🖨 Εκτύπωση / PDF")} /></span>
      </div>
      <h1 className="text-2xl font-semibold">{t("Κάρτα υγείας")}: {member.full_name}</h1>
      {!rows?.length && <p className="text-sm text-zinc-500">{t("Δεν έχει υπογράψει ακόμα κάρτα υγείας.")}</p>}
      {rows?.[0] && rows[0].form_version !== HEALTH_FORM_VERSION && (
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900 print:hidden">{t("Η φόρμα άλλαξε από τότε: θα του ζητηθεί να υπογράψει ξανά όταν ανοίξει την εφαρμογή.")}</p>
      )}
      {rows?.map((d, i) => (
        <div key={d.id} className={i > 0 ? "print:hidden" : ""}>
          {i === 1 && <h2 className="mb-2 mt-6 text-lg font-semibold">{t("Παλαιότερες υπογραφές")}</h2>}
          <SignedDeclaration d={d} audit />
        </div>
      ))}
    </div>
  );
}
