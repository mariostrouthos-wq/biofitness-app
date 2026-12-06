"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { today } from "@/lib/format";
import { calcTargets, sanitizeSettings } from "@/lib/nutrition";

/** Coach approves (optionally with own calories and a note) or asks for changes. */
export async function reviewNutrition(memberId: string, fd: FormData) {
  const { supabase, profile } = await requireStaff();
  const decision = fd.get("decision") === "changes" ? "changes" : "approved";
  const kcal = Number(String(fd.get("kcal_override") ?? "").replace(",", "."));
  const note = String(fd.get("coach_note") ?? "").trim().slice(0, 2000) || null;
  const { error } = await supabase.from("nutrition_plans").update({
    status: decision,
    coach_note: note,
    kcal_override: Number.isFinite(kcal) && kcal >= 800 && kcal <= 6000 ? Math.round(kcal) : null,
    approved_by: decision === "approved" ? profile.id : null,
    approved_at: decision === "approved" ? new Date().toISOString() : null,
  }).eq("member_id", memberId);
  const back = `/members/${memberId}/nutrition`;
  if (error) redirect(`${back}?error=1`);
  await supabase.from("messages").insert({
    member_id: memberId, sender_id: profile.id,
    body: decision === "approved" ? `🥗 Your nutrition plan is approved. Open the Nutrition tab to see your meals.${note ? " " + note : ""}` : `🥗 Please change your nutrition plan: ${note ?? ""}`,
  });
  revalidatePath(back);
  redirect(`${back}?saved=1`);
}

export async function resetAdjustment(memberId: string) {
  const { supabase } = await requireStaff();
  await supabase.from("nutrition_plans").update({ adjust_kcal: 0, adjusted_on: null }).eq("member_id", memberId);
  revalidatePath(`/members/${memberId}/nutrition`);
  redirect(`/members/${memberId}/nutrition`);
}

/**
 * The coach fills in (or changes) the member's nutrition settings himself: saved as approved straight away,
 * so the member sees the plan in the app without filling in the form. The member gets a message.
 */
export async function coachSaveSettings(memberId: string, json: string) {
  const { supabase, profile } = await requireStaff();
  let raw: unknown = {};
  try { raw = JSON.parse(json); } catch { /* empty */ }
  const settings = sanitizeSettings(raw);
  const back = `/members/${memberId}/nutrition`;
  const { data: old } = await supabase.from("nutrition_plans").select("settings").eq("member_id", memberId).maybeSingle();
  if (old) settings.seed = sanitizeSettings(old.settings).seed;
  const row = { member_id: memberId, settings, status: "approved", approved_by: profile.id, approved_at: new Date().toISOString() };
  const { error } = await supabase.from("nutrition_plans").upsert(row, { onConflict: "member_id" });
  if (error) redirect(`${back}?edit=1&error=1`);
  if (settings.weight_kg) {
    const { data: last } = await supabase.from("measurements").select("weight_kg").eq("member_id", memberId).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle();
    if (!last || Number(last.weight_kg) !== settings.weight_kg) await supabase.from("measurements").insert({ member_id: memberId, weight_kg: settings.weight_kg, body_fat_pct: settings.body_fat, measured_on: today() });
  }
  const t = calcTargets(settings);
  await supabase.from("messages").insert({
    member_id: memberId, sender_id: profile.id,
    body: `🥗 Your coach prepared your nutrition plan${t ? `: ${t.kcal} kcal · P ${t.p} g · C ${t.c} g · F ${t.f} g` : ""}. Open the Nutrition tab to see your meals.`,
  });
  revalidatePath(back);
  revalidatePath("/me/nutrition");
  redirect(`${back}?saved=1`);
}
