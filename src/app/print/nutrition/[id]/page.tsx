import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { PrintButton } from "@/components/print-button";
import { FullPlan } from "@/components/nutrition/plan-view";
import { UI } from "@/lib/nutrition/ui-text";
import type { Plan, Targets } from "@/lib/nutrition/engine";

/** A nutrition plan laid out for printing or "Save as PDF". Staff can print any plan; a member only their own (database rules). */
export default function PrintNutritionPage({ params }: PageProps<"/print/nutrition/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
      <PrintNutrition params={params} />
    </Suspense>
  );
}

async function PrintNutrition({ params }: { params: PageProps<"/print/nutrition/[id]">["params"] }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const { lang, date } = await getI18n();
  const supabase = await createClient();
  const { data: row } = await supabase.from("nutrition_plans").select("id, name, targets, plan, notes, created_at, members(full_name)").eq("id", id).maybeSingle();
  if (!row) notFound();
  const who = (row.members as unknown as { full_name: string } | null)?.full_name;
  return (
    <div className="mx-auto max-w-4xl bg-white p-6 text-zinc-900 print:p-0">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-emerald-600">BioFitness</div>
          <h1 className="text-2xl font-semibold">{row.name}</h1>
          <p className="text-sm text-zinc-500">{who ? `${who} · ` : ""}{date(row.created_at)}</p>
        </div>
        <PrintButton label={UI.pdf[lang]} />
      </div>
      <FullPlan t={row.targets as Targets} plan={row.plan as Plan} lang={lang} notes={row.notes} />
    </div>
  );
}
