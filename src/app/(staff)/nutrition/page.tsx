import Link from "next/link";
import { requireNutrition } from "@/lib/gym";
import { requireStaff } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { makeNT } from "@/lib/i18n/nutrition";
import { planTargets, type PlanRow } from "@/lib/nutrition";

const GOAL: Record<string, string> = { lose: "Lose fat", maintain: "Maintain", gain: "Build muscle", recomp: "Lose fat & build muscle" };

/** All clients' nutrition plans in one place: waiting for approval first. */
export default async function NutritionListPage() {
  await requireNutrition("/");
  const { lang, dateTime } = await getI18n();
  const nt = makeNT(lang);
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("nutrition_plans")
    .select("member_id, settings, status, kcal_override, adjust_kcal, updated_at, members(full_name)")
    .order("updated_at", { ascending: false });
  const rows = (data ?? []) as unknown as (PlanRow & { members: { full_name: string } | null })[];
  const groups: [PlanRow["status"], string, string][] = [
    ["pending", "⏳ Waiting for you", "border-red-300 dark:border-red-900"],
    ["changes", "✏️ Changes asked", ""],
    ["approved", "✅ Approved", ""],
  ];

  return (
    <div className="space-y-4">
      <PageTitle>🥗 {nt("Nutrition")}</PageTitle>
      {error && <p className="text-sm text-amber-700">{nt("Run the new SQL (20261206000200_nutrition.sql) in Supabase first.")}</p>}
      {!error && !rows.length && <p className="text-sm text-zinc-500">{nt("No client has sent a nutrition plan yet. Clients do it in the app: Nutrition → Setup.")}</p>}
      {groups.map(([status, label, cls]) => {
        const list = rows.filter((r) => r.status === status);
        if (!list.length) return null;
        return (
          <Card key={status} title={`${nt(label)} (${list.length})`}>
            <ul className={`divide-y divide-zinc-100 dark:divide-zinc-800 ${cls ? "rounded-lg border " + cls : ""}`}>
              {list.map((r) => {
                const { settings: s, targets: t } = planTargets(r);
                const flags = Object.keys(s.health);
                return (
                  <li key={r.member_id}>
                    <Link href={`/members/${r.member_id}/nutrition`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800">
                      <span>
                        <span className="font-medium">{r.members?.full_name ?? "—"}</span>
                        <span className="ml-2 text-sm text-zinc-500">{nt(GOAL[s.goal])}</span>
                        {(flags.length > 0 || t?.blocked) && <span className="ml-2 text-sm font-medium text-red-700">⚠️ {nt("Health")}</span>}
                      </span>
                      <span className="text-sm text-zinc-500">
                        {t ? `${t.kcal} kcal · P ${t.p} · C ${t.c} · F ${t.f}` : "—"} · {dateTime(r.updated_at)} →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
