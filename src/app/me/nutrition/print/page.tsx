import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { getMyGym } from "@/lib/gym";
import { makeNT } from "@/lib/i18n/nutrition";
import { requireMember } from "@/lib/member";
import { FOOD, buildWeek, planTargets, shoppingList, type PlanRow } from "@/lib/nutrition";
import { PrintButton } from "./print-button";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Printable plan: the browser's "Save as PDF" makes the PDF. */
export default async function PrintPage() {
  const { lang } = await getI18n();
  const gym = await getMyGym();
  const nt = makeNT(lang);
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { data } = await supabase.from("nutrition_plans").select("*").eq("member_id", member.id).maybeSingle();
  const plan = data as PlanRow | null;
  if (!plan || plan.status !== "approved") redirect("/me/nutrition");
  const { settings, targets } = planTargets(plan);
  if (!targets || targets.blocked) redirect("/me/nutrition");
  const week = buildWeek(settings, targets);
  const meal = (k: string, i: number) => ({ b: nt("Breakfast"), m: i < 2 ? nt("Lunch") : nt("Dinner"), s: nt("Snack") } as Record<string, string>)[k];
  return (
    <div className="bg-white text-[12px] text-black">
      <div className="mb-3 flex items-center justify-between print:hidden"><a href="/me/nutrition" className="underline">← {nt("Back")}</a><PrintButton label={nt("Save as PDF / print")} /></div>
      <h1 className="text-xl font-bold">{gym.name} – {nt("Nutrition plan")} · {member.full_name}</h1>
      <p className="mb-3">{targets.kcal} kcal · {nt("Protein")} {targets.p} g · {nt("Carbs")} {targets.c} g · {nt("Fat")} {targets.f} g · {nt("Fibre")} {targets.fib} g · {nt("Water")} {targets.water} L</p>
      {week.map((d) => (
        <section key={d.day} className="mb-3 break-inside-avoid">
          <h2 className="border-b font-semibold">{nt(DAYS[d.day])}{d.train ? " – " + nt("Training day") : ""} <span className="font-normal">({d.total.kcal} kcal · P {d.total.p} · C {d.total.c} · F {d.total.f})</span></h2>
          <ul>{d.meals.map((m, i) => <li key={i}><b>{meal(m.kind, i)}:</b> {m.items.map((it) => `${nt(FOOD[it.id].name)} ${it.g} g`).join(", ")}</li>)}</ul>
        </section>
      ))}
      <section className="break-before-page">
        <h2 className="border-b font-semibold">{nt("Shopping list (7 days)")}</h2>
        <ul className="columns-2">{shoppingList(week).map((r) => <li key={r.id}>☐ {nt(FOOD[r.id].name)}: {r.unit === "egg" ? `${r.units} ${nt("eggs")}` : `${r.g} g`}</li>)}</ul>
      </section>
      <p className="mt-4 text-[10px] text-zinc-500">{nt("This plan is general guidance based on published formulas. It is not medical advice and does not replace a registered dietitian or your doctor. If you have a medical condition, are pregnant, or have had an eating disorder, talk to a professional first.")}</p>
    </div>
  );
}
