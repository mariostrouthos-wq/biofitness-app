import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { ConfirmButton } from "@/components/confirm-button";
import { DEFAULT_INPUT, GOAL_LABEL, sanitizeInput, tr, type Goal, type Input } from "@/lib/nutrition/engine";
import { UI } from "@/lib/nutrition/ui-text";
import { NutritionBuilder } from "./builder";
import { activateNutritionPlan, deleteNutritionPlan } from "./actions";

const ageOn = (birth: string, on: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = on.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};
/** Training goal of the program engine → nutrition goal. */
const GOAL_FROM_PROGRAM: Record<string, Goal> = { fat: "lose", hyp: "gain", str: "maintain", fit: "maintain", end: "perform", pow: "perform", ath: "perform", mob: "health", health: "health" };

/** Staff: build a member's nutrition plan from their details, preview it live, save it, and see earlier plans. */
export default async function MemberNutritionPage({ params, searchParams }: PageProps<"/members/[id]/nutrition">) {
  const { lang, dateTime } = await getI18n();
  const { id } = await params;
  const { from } = await searchParams;
  const { supabase } = await requireStaff();
  const { data: member } = await supabase.from("members").select("id, full_name, birth_date").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [prof, meas, plans] = await Promise.all([
    supabase.from("member_profiles").select("profile").eq("member_id", id).maybeSingle(),
    supabase.from("measurements").select("weight_kg, body_fat_pct").eq("member_id", id).order("measured_on", { ascending: false }).limit(5),
    // Before the new SQL is run this table does not exist: the builder still works, saving does not.
    supabase.from("nutrition_plans").select("id, name, input, targets, active, created_at").eq("member_id", id).order("created_at", { ascending: false }),
  ]);
  const tableMissing = !!plans.error;

  // Start from: a saved plan (?from=), else the latest plan, else the member's profile and measurements.
  const base = plans.data?.find((p) => p.id === from) ?? plans.data?.[0];
  let initial: Input;
  let prefilled = false;
  if (base) initial = sanitizeInput(base.input);
  else {
    const p = (prof.data?.profile ?? {}) as Record<string, unknown>;
    const weight = meas.data?.find((m) => m.weight_kg != null)?.weight_kg ?? p.weight_kg;
    const bf = meas.data?.find((m) => m.body_fat_pct != null)?.body_fat_pct ?? null;
    const age = member.birth_date ? ageOn(member.birth_date, today()) : p.age;
    initial = sanitizeInput({
      ...DEFAULT_INPUT,
      sex: p.sex ?? DEFAULT_INPUT.sex,
      age: age ?? DEFAULT_INPUT.age,
      height_cm: p.height_cm ?? DEFAULT_INPUT.height_cm,
      weight_kg: weight ?? DEFAULT_INPUT.weight_kg,
      body_fat: bf,
      job: p.job === "active" ? "active" : "sedentary",
      train_days: p.days ?? DEFAULT_INPUT.train_days,
      train_minutes: p.minutes ?? DEFAULT_INPUT.train_minutes,
      goal: GOAL_FROM_PROGRAM[String(p.goal)] ?? DEFAULT_INPUT.goal,
      seed: [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 2147483647, 7) || 1,
    });
    prefilled = !!(prof.data || meas.data?.length || member.birth_date);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/members/${id}`} className="text-sm text-zinc-500">← {member.full_name}</Link>
      </div>
      <h1 className="text-2xl font-semibold">🥗 {UI.title[lang]}: {member.full_name}</h1>
      {tableMissing && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{UI.noTable[lang]}</p>}
      {prefilled && !base && <p className="text-sm text-zinc-500">{UI.fromProfile[lang]}</p>}

      <NutritionBuilder key={base?.id ?? "new"} memberId={id} memberName={member.full_name} initial={initial} lang={lang} canSave={!tableMissing} />

      {!!plans.data?.length && (
        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-3 font-semibold">{UI.history[lang]}</h2>
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {plans.data.map((p) => {
              const tg = p.targets as { kcal: number; protein: number };
              const goal = (p.input as { goal?: Goal }).goal;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="font-medium">{p.name}</span>
                  {p.active && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">{UI.activeNow[lang]}</span>}
                  <span className="text-zinc-500">{dateTime(p.created_at)} · {goal ? tr(GOAL_LABEL[goal], lang) : ""} · {tg.kcal} kcal · P {tg.protein} g</span>
                  <span className="ml-auto flex flex-wrap gap-2">
                    <Link href={`/print/nutrition/${p.id}`} className="rounded-lg border border-zinc-300 px-2 py-1 dark:border-zinc-700">{UI.pdf[lang]}</Link>
                    <Link href={`/members/${id}/nutrition?from=${p.id}`} className="rounded-lg border border-zinc-300 px-2 py-1 dark:border-zinc-700">{UI.load[lang]}</Link>
                    {!p.active && (
                      <form action={activateNutritionPlan.bind(null, id, p.id)}>
                        <button className="rounded-lg border border-emerald-600 px-2 py-1 text-emerald-700 dark:text-emerald-400">{UI.makeActive[lang]}</button>
                      </form>
                    )}
                    <form action={deleteNutritionPlan.bind(null, id, p.id)}>
                      <ConfirmButton message={UI.delConfirm[lang]} className="rounded-lg border border-red-300 px-2 py-1 text-red-700 dark:border-red-900 dark:text-red-400">{UI.del[lang]}</ConfirmButton>
                    </form>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
