"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dbMessage } from "@/lib/actions";
import { NUTRITION_VERSION, nutrition } from "@/lib/nutrition/engine";
import { getI18n } from "@/lib/i18n/server";

/** Saves the plan the coach sees (computed again here from the same input) and makes it the member's only active plan. */
export async function saveNutritionPlan(memberId: string, raw: unknown, name: string, notes: string): Promise<{ ok: boolean; error?: string; id?: string }> {
  const { supabase } = await requireStaff();
  const { t } = await getI18n();
  const { input, targets, plan } = nutrition(raw);
  const { data, error } = await supabase
    .from("nutrition_plans")
    .insert({
      member_id: memberId,
      name: name.trim().slice(0, 200) || "Πλάνο διατροφής",
      engine_version: NUTRITION_VERSION,
      input, targets, plan,
      notes: notes.trim().slice(0, 4000) || null,
      active: true,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: t(dbMessage(error)) };
  await supabase.from("nutrition_plans").update({ active: false }).eq("member_id", memberId).neq("id", data.id);
  revalidatePath(`/members/${memberId}/nutrition`);
  revalidatePath("/me/nutrition");
  return { ok: true, id: data.id };
}

export async function activateNutritionPlan(memberId: string, planId: string) {
  const { supabase } = await requireStaff();
  await supabase.from("nutrition_plans").update({ active: false }).eq("member_id", memberId).neq("id", planId);
  await supabase.from("nutrition_plans").update({ active: true }).eq("id", planId);
  revalidatePath(`/members/${memberId}/nutrition`);
  redirect(`/members/${memberId}/nutrition`);
}

export async function deleteNutritionPlan(memberId: string, planId: string) {
  const { supabase } = await requireStaff();
  await supabase.from("nutrition_plans").delete().eq("id", planId);
  revalidatePath(`/members/${memberId}/nutrition`);
  redirect(`/members/${memberId}/nutrition`);
}
