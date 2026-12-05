"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";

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
