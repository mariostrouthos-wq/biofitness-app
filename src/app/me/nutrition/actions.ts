"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/member";
import { today } from "@/lib/format";
import { FOOD, FOODS, buildWeek, calcTargets, checkProgress, planTargets, sanitizeSettings, type Settings } from "@/lib/nutrition";

const PATH = "/me/nutrition";
const back = (tab: string, extra = "") => redirect(`${PATH}?tab=${tab}${extra}`);
const n = (v: FormDataEntryValue | null) => {
  const x = typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(x) ? x : null;
};

async function load() {
  const ctx = await requireMember();
  if (!ctx.member) redirect("/me");
  const { data: plan } = await ctx.supabase.from("nutrition_plans").select("*").eq("member_id", ctx.member.id).maybeSingle();
  return { ...ctx, member: ctx.member, plan };
}

/** Client sends the setup form (JSON). Goes to the coach for approval. */
export async function saveSettings(json: string) {
  const { supabase, member, profile, plan } = await load();
  let raw: unknown = {};
  try { raw = JSON.parse(json); } catch { /* empty */ }
  const settings: Settings = sanitizeSettings(raw);
  if (plan) settings.seed = sanitizeSettings(plan.settings).seed;
  const { error } = plan
    ? await supabase.from("nutrition_plans").update({ settings }).eq("member_id", member.id)
    : await supabase.from("nutrition_plans").insert({ member_id: member.id, settings });
  if (error) back("setup", "&error=save");
  // Latest weight also goes into measurements so the coach and the 2-week check see it.
  if (settings.weight_kg) {
    const { data: last } = await supabase.from("measurements").select("weight_kg, measured_on").eq("member_id", member.id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle();
    if (!last || Number(last.weight_kg) !== settings.weight_kg) await supabase.from("measurements").insert({ member_id: member.id, weight_kg: settings.weight_kg, body_fat_pct: settings.body_fat, measured_on: today() });
  }
  const t = calcTargets(settings);
  await supabase.from("messages").insert({
    member_id: member.id, sender_id: profile.id,
    body: `🥗 Nutrition plan sent for approval${t ? `: ${t.kcal} kcal · P ${t.p} g · C ${t.c} g · F ${t.f} g` : ""}${t?.blocked ? " ⚠️ needs a professional (health answers)" : ""}. Open: /members/${member.id}/nutrition`,
  });
  revalidatePath(PATH);
  back("plan", "&sent=1");
}

/** New combination of meals (same targets). */
export async function shuffleMeals() {
  const { supabase, member, plan } = await load();
  if (!plan) back("setup");
  const s = sanitizeSettings(plan!.settings);
  s.seed = (s.seed % 999999) + 1;
  await supabase.from("nutrition_plans").update({ settings: s }).eq("member_id", member.id);
  revalidatePath(PATH);
  back("plan");
}

/** Tick a planned meal: its foods go into the diary. */
export async function logPlannedMeal(day: number, meal: number) {
  const { supabase, member, plan } = await load();
  if (!plan || plan.status !== "approved") back("plan");
  const { settings: s, targets: t } = planTargets(plan!);
  if (!t || t.blocked) back("plan");
  const m = buildWeek(s, t!)[day]?.meals[meal];
  if (!m) back("plan");
  const rows = m!.items.map((i) => {
    const f = FOOD[i.id];
    return { member_id: member.id, eaten_on: today(), meal, name: f.name, grams: i.g, kcal: (f.kcal * i.g) / 100, protein: (f.p * i.g) / 100, carbs: (f.c * i.g) / 100, fat: (f.f * i.g) / 100, source: "plan" };
  });
  await supabase.from("food_logs").insert(rows);
  revalidatePath(PATH);
  back("plan", `&day=${day}&logged=${meal}`);
}

/** Add any food to the diary. Values per 100 g come with the form (from our table, USDA or a barcode). */
export async function addFood(fd: FormData) {
  const { supabase, member } = await load();
  const name = String(fd.get("name") ?? "").trim().slice(0, 200);
  const grams = n(fd.get("grams"));
  const per = { kcal: n(fd.get("kcal")), p: n(fd.get("p")), c: n(fd.get("c")), f: n(fd.get("f")) };
  const src = String(fd.get("source") ?? "food");
  const date = String(fd.get("date") ?? today());
  if (!name || !grams || grams <= 0 || grams > 5000 || per.kcal == null || per.kcal < 0 || per.kcal > 950) back("diary", "&error=food");
  const k = grams! / 100;
  await supabase.from("food_logs").insert({
    member_id: member.id, eaten_on: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today(), meal: Math.min(Math.max(Math.round(n(fd.get("meal")) ?? 0), 0), 9), name, grams,
    kcal: per.kcal! * k, protein: Math.max(per.p ?? 0, 0) * k, carbs: Math.max(per.c ?? 0, 0) * k, fat: Math.max(per.f ?? 0, 0) * k,
    source: ["food", "barcode", "usda"].includes(src) ? src : "food",
  });
  revalidatePath(PATH);
  back("diary", `&date=${date}`);
}

export async function deleteFoodLog(id: string, date: string) {
  const { supabase, member } = await load();
  await supabase.from("food_logs").delete().eq("id", id).eq("member_id", member.id);
  revalidatePath(PATH);
  back("diary", `&date=${date}`);
}

export async function addWeight(fd: FormData) {
  const { supabase, member } = await load();
  const kg = n(fd.get("kg"));
  if (!kg || kg < 30 || kg > 300) back("progress", "&error=weight");
  await supabase.from("measurements").insert({ member_id: member.id, weight_kg: kg, measured_on: today() });
  revalidatePath(PATH);
  back("progress");
}

/** Accept the 2-week correction (calculated again here, never trusted from the browser). */
export async function applyCheck() {
  const { supabase, member, plan } = await load();
  if (!plan) back("progress");
  const s = sanitizeSettings(plan!.settings);
  const { data: w } = await supabase.from("measurements").select("measured_on, weight_kg").eq("member_id", member.id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(40);
  const weighs = (w ?? []).map((x) => ({ on: x.measured_on as string, kg: Number(x.weight_kg) }));
  const c = checkProgress(s, weighs, plan!.adjusted_on ?? plan!.approved_at?.slice(0, 10) ?? null, today());
  if (!c.due || !c.change) back("progress");
  const log = [...(Array.isArray(plan!.adjust_log) ? plan!.adjust_log : []), { on: today(), change: c.change, weekly: c.weeklyKg, expected: c.expectedKg }].slice(-20);
  await supabase.from("nutrition_plans").update({ adjust_kcal: Math.max(-750, Math.min(750, (plan!.adjust_kcal ?? 0) + c.change)), adjusted_on: today(), adjust_log: log }).eq("member_id", member.id);
  revalidatePath(PATH);
  back("progress", "&applied=1");
}

export type FoodHit = { name: string; kcal: number; p: number; c: number; f: number; source: "food" | "usda" | "barcode"; serving?: number | null };

/** Search: our food table first, then USDA FoodData Central (English database). */
export async function searchFoods(q: string): Promise<FoodHit[]> {
  await requireMember();
  const term = q.trim().toLowerCase().slice(0, 60);
  if (term.length < 2) return [];
  const local: FoodHit[] = FOODS.filter((f) => f.name.toLowerCase().includes(term)).slice(0, 6)
    .map((f) => ({ name: f.name, kcal: f.kcal, p: f.p, c: f.c, f: f.f, source: "food" }));
  try {
    const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(process.env.FDC_API_KEY || "DEMO_KEY")}&query=${encodeURIComponent(term)}&dataType=Foundation,SR%20Legacy&pageSize=10`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return local;
    const data = (await res.json()) as { foods?: { description: string; foodNutrients?: { nutrientNumber?: string; nutrientName?: string; unitName?: string; value?: number }[] }[] };
    const usda: FoodHit[] = (data.foods ?? []).map((x) => {
      const get = (num: string) => x.foodNutrients?.find((v) => v.nutrientNumber === num)?.value ?? null;
      const kcal = get("208") ?? (get("957") ?? get("958"));
      return { name: x.description, kcal: kcal ?? NaN, p: get("203") ?? 0, c: get("205") ?? 0, f: get("204") ?? 0, source: "usda" as const };
    }).filter((x) => Number.isFinite(x.kcal));
    return [...local, ...usda].slice(0, 14);
  } catch {
    return local;
  }
}

/** Barcode → Open Food Facts (values per 100 g). */
export async function lookupBarcode(code: string): Promise<FoodHit | null> {
  await requireMember();
  const c = code.replace(/\D/g, "");
  if (c.length < 6 || c.length > 14) return null;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=product_name,product_name_en,brands,nutriments,serving_quantity`, {
      headers: { "User-Agent": "BioFitness/1.0 (gym app)" }, signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const d = (await res.json()) as { status?: number; product?: { product_name?: string; product_name_en?: string; brands?: string; serving_quantity?: number; nutriments?: Record<string, number> } };
    const p = d.product;
    const nm = p?.nutriments;
    const kcal = nm?.["energy-kcal_100g"] ?? (nm?.["energy_100g"] != null ? nm["energy_100g"] / 4.184 : null);
    if (!p || kcal == null) return null;
    const name = [p.product_name_en || p.product_name, p.brands?.split(",")[0]].filter(Boolean).join(" – ") || `Barcode ${c}`;
    return { name, kcal: Math.round(kcal), p: nm?.proteins_100g ?? 0, c: nm?.carbohydrates_100g ?? 0, f: nm?.fat_100g ?? 0, source: "barcode", serving: p.serving_quantity ?? null };
  } catch {
    return null;
  }
}
