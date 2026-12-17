import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { loadReceipt, Receipt } from "@/components/receipt";
import { service, serviceOn } from "@/lib/pay";

/** The receipt link sent to the member: opens without signing in, but only with the member's own pay link token. */
export default function PublicReceiptPage({ params }: PageProps<"/pay/[token]/r/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
      <View params={params} />
    </Suspense>
  );
}

async function View({ params }: { params: PageProps<"/pay/[token]/r/[id]">["params"] }) {
  const { token, id } = await params;
  if (!serviceOn() || !/^[0-9a-f]{32}$/.test(token) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = service();
  const { data: member } = await db.from("members").select("id").eq("pay_token", token).maybeSingle();
  if (!member) notFound();
  const data = await loadReceipt(db, id);
  if (!data || data.row.member_id !== member.id) notFound();
  const { t } = await getI18n();
  return (
    <div className="min-h-dvh bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <Receipt data={data} back={<Link href={`/pay/${token}`} className="py-2 pr-4 text-base font-medium text-emerald-700">‹ {t("Πληρωμή")}</Link>} />
    </div>
  );
}
