import Link from "next/link";
import { requireNutrition } from "@/lib/gym";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { contentLang } from "@/lib/i18n/core";
import { makeNT } from "@/lib/i18n/nutrition";
import { Card, PageTitle } from "@/components/ui";
import { DEFAULT_SETTINGS, FOOD, sportLabel, buildWeek, checkProgress, planTargets, sanitizeSettings, type PlanRow, type Settings } from "@/lib/nutrition";
import { Setup } from "@/app/me/nutrition/setup";
import { coachSaveSettings, resetAdjustment, reviewNutrition } from "./actions";

const ageOn = (birth: string, on: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = on.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};
/** Training goal of the program engine → nutrition goal. */
const GOAL_FROM_PROGRAM: Record<string, Settings["goal"]> = { fat: "lose", hyp: "gain", str: "maintain", fit: "maintain", end: "maintain", pow: "maintain", ath: "maintain", mob: "maintain", health: "maintain" };

const LABELS: Record<string, string> = { lose: "Lose fat", maintain: "Maintain", gain: "Build muscle", recomp: "Lose fat & build muscle" };

const TRAIN_DAYS: Record<number, number[]> = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

export default async function MemberNutritionPage({ params, searchParams }: PageProps<"/members/[id]/nutrition">) {
  await requireNutrition("/members");
  const { id } = await params;
  const sp = await searchParams;
  const { lang: uiLang, date } = await getI18n();
  const lang = contentLang(uiLang);
  const nt = makeNT(lang);
  const { supabase } = await requireStaff();
  const { data: member } = await supabase.from("members").select("id, full_name, birth_date").eq("id", id).maybeSingle();
  if (!member) notFound();
  const since = addDays(today(), -13);
  const [{ data: row, error }, { data: logs }, { data: weights }] = await Promise.all([
    supabase.from("nutrition_plans").select("*").eq("member_id", id).maybeSingle(),
    supabase.from("food_logs").select("eaten_on, kcal, protein").eq("member_id", id).gte("eaten_on", since),
    supabase.from("measurements").select("measured_on, weight_kg").eq("member_id", id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(40),
  ]);
  const plan = row as PlanRow | null;
  const title = <PageTitle action={<Link href={`/members/${id}`} className="text-sm underline">← {member.full_name}</Link>}>🥗 {nt("Nutrition")} – {member.full_name}</PageTitle>;
  if (error) return <div>{title}<p className="text-sm text-amber-700">{nt("Run the new SQL (20261206000200_nutrition.sql) in Supabase first.")}</p></div>;
  // The coach builds or changes the plan himself (same form as the client's, prefilled from the profile and measurements).
  if (!plan || sp.edit) {
    let initial: Settings;
    if (plan) initial = sanitizeSettings(plan.settings);
    else {
      const { data: prof } = await supabase.from("member_profiles").select("profile").eq("member_id", id).maybeSingle();
      const p = (prof?.profile ?? {}) as Record<string, unknown>;
      const bf = (weights ?? []).length ? (await supabase.from("measurements").select("body_fat_pct").eq("member_id", id).not("body_fat_pct", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle()).data?.body_fat_pct : null;
      initial = sanitizeSettings({
        ...DEFAULT_SETTINGS,
        sex: p.sex ?? null,
        age: member.birth_date ? ageOn(member.birth_date, today()) : p.age ?? null,
        height_cm: p.height_cm ?? null,
        weight_kg: weights?.[0]?.weight_kg ?? p.weight_kg ?? null,
        body_fat: bf ?? null,
        // Training days from the profile's days per week, spread over the week (sessions follow the days).
        train_days: TRAIN_DAYS[Number(p.days)] ?? DEFAULT_SETTINGS.train_days,
        minutes: p.minutes ?? DEFAULT_SETTINGS.minutes,
        activity: p.job === "active" ? 3 : 1,
        goal: GOAL_FROM_PROGRAM[String(p.goal)] ?? DEFAULT_SETTINGS.goal,
        seed: [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 999983, 7) || 1,
      });
    }
    return (
      <div className="space-y-4">
        {title}
        {sp.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{nt("Could not save. Try again.")}</p>}
        <p className="text-sm text-zinc-500">
          {plan ? nt("Change the client's answers. Saving approves the plan and the client gets a message.") : nt("This client has not filled in the nutrition form yet. Fill it in for them (details come from their profile and measurements), or they do it in the app: Nutrition → Setup.")}
          {plan && <> <Link href={`/members/${id}/nutrition`} className="underline">{nt("Cancel")}</Link></>}
        </p>
        <div className="max-w-xl">
          <Setup lang={lang} initial={initial} hasPlan={!!plan} coach={{ save: coachSaveSettings.bind(null, id), label: nt("Save & approve") }} />
        </div>
      </div>
    );
  }

  const { settings: s, targets: t } = planTargets(plan);
  const byDay = new Map<string, { kcal: number; p: number }>();
  for (const l of logs ?? []) { const d = byDay.get(l.eaten_on) ?? { kcal: 0, p: 0 }; d.kcal += Number(l.kcal); d.p += Number(l.protein); byDay.set(l.eaten_on, d); }
  const days = [...byDay.values()];
  const avg = days.length ? { kcal: Math.round(days.reduce((a, d) => a + d.kcal, 0) / days.length), p: Math.round(days.reduce((a, d) => a + d.p, 0) / days.length) } : null;
  const weighs = (weights ?? []).map((w) => ({ on: w.measured_on as string, kg: Number(w.weight_kg) }));
  const check = checkProgress(s, weighs, plan.adjusted_on ?? plan.approved_at?.slice(0, 10) ?? null, today());
  const flags = Object.keys(s.health);
  const status = { pending: "⏳ Waiting for you", approved: "✅ Approved", changes: "✏️ Changes asked" }[plan.status];

  return (
    <div className="space-y-4">
      {title}
      {sp.saved && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{nt("Saved. The client got a message.")}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`${nt("Status")}: ${nt(status)}`}>
          {t ? (
            <div className="space-y-2 text-sm">
              <p className="text-lg font-semibold">{t.kcal} kcal · P {t.p} g · C {t.c} g · F {t.f} g</p>
              <p className="text-zinc-500">{t.bmrFormula}: BMR {t.bmr} · {nt("daily life")} {t.neat} · {nt("training")} +{t.exercise} → TDEE {t.tdee} · {nt("goal")} {t.goalKcal}{plan.kcal_override ? ` · ${nt("your calories")} ${plan.kcal_override}` : ""}{t.adjust ? ` · ${nt("2-week correction")} ${t.adjust > 0 ? "+" : ""}${t.adjust}` : ""}</p>
              <p className="text-zinc-500">{nt("Protein {p} g/kg · fat {f}% · fibre {fib} g · water {w} L", { p: t.pPerKg, f: t.fatPct, fib: t.fib, w: t.water })}</p>
              {t.notes.map((n, i) => <p key={i} className={n.level === "stop" ? "font-semibold text-red-700" : n.level === "warn" ? "text-amber-700" : "text-zinc-600"}>{n.level === "stop" ? "⛔" : "⚠️"} {nt(n.text, n.vars)}</p>)}
            </div>
          ) : <p className="text-sm text-zinc-500">{nt("Missing details (sex, age, height, weight).")}</p>}
          <form action={reviewNutrition.bind(null, id)} className="mt-4 space-y-2">
            <label className="flex flex-col gap-1 text-sm"><span className="text-zinc-600">{nt("Your calories (optional, overrides the algorithm)")}</span>
              <input name="kcal_override" inputMode="numeric" defaultValue={plan.kcal_override ?? ""} className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-zinc-600">{nt("Note to the client")}</span>
              <textarea name="coach_note" rows={2} defaultValue={plan.coach_note ?? ""} className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" /></label>
            <div className="flex gap-2">
              <button name="decision" value="approved" className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white">✅ {nt("Approve")}</button>
              <button name="decision" value="changes" className="flex-1 rounded-lg border border-amber-500 py-2 text-sm text-amber-700">✏️ {nt("Ask for changes")}</button>
            </div>
          </form>
        </Card>
        <Card title={<span className="flex items-center justify-between gap-2">{nt("Client answers")}<Link href={`/members/${id}/nutrition?edit=1`} className="text-sm font-normal underline">✏️ {nt("Edit")}</Link></span>}>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <dt className="text-zinc-500">{nt("Body")}</dt><dd>{s.sex === "f" ? nt("Female") : nt("Male")}, {s.age}, {s.height_cm} cm, {s.weight_kg} kg{s.body_fat ? `, ${s.body_fat}%` : ""}</dd>
            <dt className="text-zinc-500">{nt("Goal")}</dt><dd>{nt(LABELS[s.goal])} ({nt(s.pace)})</dd>
            <dt className="text-zinc-500">{nt("Training")}</dt><dd>{s.sessions}× {s.minutes}′ {sportLabel(s.sport, lang)}, {nt(s.train_time)}{s.extra.length ? ` · ${nt("Also")}: ${s.extra.map((x) => `${sportLabel(x.sport, lang)} ${x.sessions}× ${x.minutes}′`).join(", ")}` : ""}</dd>
            <dt className="text-zinc-500">{nt("Food")}</dt><dd>{nt(s.diet)}{s.fasting ? ", " + nt("fasting") : ""}, {s.meals} {nt("meals")}{s.allergies.length ? `, ${nt("allergies")}: ${s.allergies.map((a) => nt(a)).join(", ")}` : ""}{s.dislikes.length ? `, ${nt("dislikes")}: ${s.dislikes.join(", ")}` : ""}</dd>
            <dt className="text-zinc-500">{nt("Health")}</dt><dd className={flags.length ? "font-medium text-red-700" : ""}>{flags.length ? flags.map((f) => nt(f)).join(", ") : "—"}</dd>
          </dl>
        </Card>
        <Card title={nt("Last 14 days")}>
          <div className="space-y-1 text-sm">
            <p>{nt("Days with food logged")}: <b>{days.length}/14</b>{avg && t ? ` · ${nt("average")} ${avg.kcal} kcal (${Math.round((avg.kcal / t.kcal) * 100)}%) · P ${avg.p} g` : ""}</p>
            <p>{check.weeklyKg != null ? nt("Weight trend {a} kg/week (planned {b})", { a: check.weeklyKg.toFixed(2), b: check.expectedKg.toFixed(2) }) : nt(check.reason)}</p>
            {check.weeklyKg != null && <p className="text-zinc-500">{nt(check.reason)}{check.change ? ` → ${check.change > 0 ? "+" : ""}${check.change} kcal` : ""}</p>}
            {!!plan.adjust_log?.length && <p className="text-zinc-500">{nt("Changes so far")}: {plan.adjust_log.map((l) => `${date(l.on)} ${l.change > 0 ? "+" : ""}${l.change}`).join(" · ")}</p>}
            {plan.adjust_kcal !== 0 && <form action={resetAdjustment.bind(null, id)}><button className="text-xs text-red-600 underline">{nt("Reset 2-week correction")}</button></form>}
          </div>
        </Card>
        {t && !t.blocked && (
          <Card title={nt("Example day")}>
            <ul className="space-y-1 text-sm">
              {buildWeek(s, t)[0].meals.map((m, i) => <li key={i}>• {m.items.map((it) => `${nt(FOOD[it.id].name)} ${it.g} g`).join(", ")} <span className="text-zinc-500">({m.total.kcal} kcal)</span></li>)}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
