import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { loadReceipt, Receipt } from "@/components/receipt";

/** A payment receipt. Staff see any; a member only their own (the database rules decide). */
export default function ReceiptPage({ params }: PageProps<"/print/receipt/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
      <ReceiptView params={params} />
    </Suspense>
  );
}

async function ReceiptView({ params }: { params: PageProps<"/print/receipt/[id]">["params"] }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const { t } = await getI18n();
  const data = await loadReceipt(await createClient(), id);
  if (!data) notFound();
  const back = profile.role === "client" ? "/me/account" : `/members/${data.row.member_id}`;
  return <Receipt data={data} back={<Link href={back} className="text-zinc-500 underline">← {t("Πίσω")}</Link>} />;
}
