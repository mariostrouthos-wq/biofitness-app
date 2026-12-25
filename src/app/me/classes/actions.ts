"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail } from "@/lib/actions";
import { requireMember } from "@/lib/member";

/** Back to the same day and part of the page (`q` is the page's own query). */
const back = (q: string, done?: "booked" | "cancelled") => {
  const p = new URLSearchParams(q);
  p.delete("error");
  if (done) p.set("done", done);
  const s = p.toString();
  return `/me/classes${s ? `?${s}` : ""}`;
};
const LATE = "Δεν γίνεται ακύρωση τόσο κοντά στην ώρα του μαθήματος.";

/** The member books a class (or joins the waiting list when it is full). A cancelled booking is reopened. */
export async function bookClass(classId: string, q: string) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { data: cls } = await supabase.from("class_sessions").select("starts_at").eq("id", classId).maybeSingle();
  if (!cls) fail(back(q), "Το μάθημα δεν βρέθηκε.");
  if (new Date(cls.starts_at).getTime() < Date.now()) fail(back(q), "Το μάθημα έχει ήδη ξεκινήσει.");
  const { data: existing } = await supabase.from("bookings").select("id, status").eq("class_id", classId).eq("member_id", member.id).maybeSingle();
  const { error } = existing
    ? existing.status === "cancelled"
      ? await supabase.from("bookings").update({ status: "booked" }).eq("id", existing.id)
      : { error: null }
    : await supabase.from("bookings").insert({ class_id: classId, member_id: member.id, status: "booked" });
  if (error) fail(back(q), error.code === "P0001" ? "Το μάθημα είναι πλήρες." : "Η κράτηση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(q, "booked"));
}

/** The member cancels their booking or leaves the waiting list. Only up to the gym's cancel window (24 hours). */
export async function cancelClass(classId: string, q: string) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { error } = await supabase
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("class_id", classId)
    .eq("member_id", member.id)
    .in("status", ["booked", "waitlisted"]);
  if (error) fail(back(q), error.code === "P0002" ? LATE : "Η ακύρωση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(q, "cancelled"));
}

/** Book or cancel for a family member (the database checks the family link and the same rules). */
export async function familyClass(classId: string, memberId: string, cancel: boolean, q: string) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { error } = await supabase.rpc("family_booking", { p_class: classId, p_member: memberId, p_cancel: cancel });
  if (error) {
    const msg = error.code === "P0002" && cancel ? LATE
      : error.code === "P0001" ? "Το μάθημα είναι πλήρες."
      : error.code === "42501" ? "Δεν έχετε δικαίωμα για αυτή την ενέργεια."
      : cancel ? "Η ακύρωση δεν έγινε. Δοκιμάστε ξανά." : "Η κράτηση δεν έγινε. Δοκιμάστε ξανά.";
    fail(back(q), msg);
  }
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(q, cancel ? "cancelled" : "booked"));
}

/** The member books a free hour of a trainer (the database checks that nobody else took it). */
export async function bookTrainerSlot(trainerId: string, startsAt: string, mode: string, q: string) {
  const { supabase, member } = await requireMember();
  if (!member) redirect("/me");
  const { error } = await supabase.rpc("book_trainer_slot", { p_trainer: trainerId, p_start: startsAt, p_mode: mode });
  if (error) fail(back(q), error.code === "P0001" ? error.message : "Η κράτηση δεν έγινε. Δοκιμάστε ξανά.");
  revalidatePath("/me/classes");
  revalidatePath("/me");
  redirect(back(q, "booked"));
}
