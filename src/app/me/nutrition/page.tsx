import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { FullPlan } from "@/components/nutrition/plan-view";
import { UI } from "@/lib/nutrition/ui-text";
import type { Plan, Targets } from "@/lib/nutrition/engine";
import { NotLinked } from "../not-linked";

/** The member's current nutrition plan, one day at a time (?d=), with the shopping list and a PDF. */
export default async function MeNutritionPage({ searchParams }: PageProps<"/me/nutrition">) {
  const { d } = await searchParams;
  const { lang } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  const { data: row } = await supabase
    .from("nutrition_plans")
    .select("id, name, targets, plan, notes")
    .eq("member_id", member.id)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row) return <p className="text-sm text-zinc-500">{UI.none[lang]}</p>;
  const plan = row.plan as Plan;
  const targets = row.targets as Targets;
  const day = Math.min(Math.max(0, Number(d) || 0), plan.days.length - 1);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-2xl font-semibold">🥗 {row.name}</h1>
        <Link href={`/print/nutrition/${row.id}`} className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">🖨️ PDF</Link>
      </div>
      {plan.days.length > 1 && (
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {plan.days.map((_, i) => (
            <Link key={i} href={`/me/nutrition?d=${i}`} aria-current={i === day ? "page" : undefined}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-sm ${i === day ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}>
              {UI.day[lang]} {i + 1}
            </Link>
          ))}
        </nav>
      )}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <FullPlan t={targets} plan={plan} lang={lang} notes={row.notes} only={day} />
      </div>
    </div>
  );
}
