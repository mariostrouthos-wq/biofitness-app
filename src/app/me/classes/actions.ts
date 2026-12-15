"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail } from "@/lib/actions";
import { requireMember } from "@/lib/member";

const back = (week: string | null) => `/me/classes${week ? `?from=${week}` : ""}`;

/** The member books a class (or joins the waiting list when it is full). A cancelled booking is reopened. */
export async function bookClass(classId: string, week: string | null) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { data: cls } = await supabase.from("class_sessions").select("starts_at").eq("id", classId).maybeSingle();
  if (!cls) fail(back(week), "Το μάθημα δεν βρέθηκε.");
  if (new Date(cls.starts_at).getTime() < Date.now()) fail(back(week), "Το μάθημα έχει ήδη ξεκινήσει.");
  const { data: existing } = await supabase.from("bookings").select("id, status").eq("class_id", classId).eq("member_id", member.id).maybeSingle();
  const { error } = existing
    ? existing.status === "cancelled"
      ? await supabase.from("bookings").update({ status: "booked" }).eq("id", existing.id)
      : { error: null }
    : await supabase.from("bookings").insert({ class_id: classId, member_id: member.id, status: "booked" });
  if (error) fail(back(week), error.code === "P0001" ? "Το μάθημα είναι πλήρες." : "Η κράτηση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(week));
}

/** The member cancels their booking or leaves the waiting list. */
export async function cancelClass(classId: string, week: string | null) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { error } = await supabase
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("class_id", classId)
    .eq("member_id", member.id)
    .in("status", ["booked", "waitlisted"]);
  if (error) fail(back(week), "Η ακύρωση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(week));
}

/** The member books a free hour of a trainer (the database checks that nobody else took it). */
export async function bookTrainerSlot(trainerId: string, startsAt: string, mode: string, week: string | null) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { error } = await supabase.rpc("book_trainer_slot", { p_trainer: trainerId, p_start: startsAt, p_mode: mode });
  if (error) fail(back(week), error.code === "P0001" ? error.message : "Η κράτηση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(week));
}
