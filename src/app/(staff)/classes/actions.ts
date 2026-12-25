"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { addDays, cyprusToIso, num, str } from "@/lib/format";

export async function createClass(fd: FormData) {
  const { supabase } = await requireStaff();
  const title = str(fd, "title");
  const day = str(fd, "day");
  const at = str(fd, "time");
  if (!title || !day || !at) fail("/classes", "Συμπληρώστε τίτλο, ημέρα και ώρα.");
  const weeks = Math.min(Math.max(num(fd, "repeat_weeks") ?? 1, 1), 26);
  const rows = Array.from({ length: weeks }, (_, i) => ({
    title,
    trainer_id: str(fd, "trainer_id"),
    starts_at: cyprusToIso(addDays(day, i * 7), at),
    duration_min: num(fd, "duration_min") ?? 60,
    capacity: num(fd, "capacity") ?? 10,
    location_id: str(fd, "location_id"),
    credits_cost: num(fd, "credits_cost") ?? 0,
  }));
  const { error } = await supabase.from("class_sessions").insert(rows);
  if (error) fail("/classes", dbMessage(error));
  revalidatePath("/classes");
  redirect("/classes");
}

export async function deleteClass(id: string) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("class_sessions").delete().eq("id", id);
  if (error) fail(`/classes/${id}`, dbMessage(error));
  revalidatePath("/classes");
  redirect("/classes");
}

export async function bookMember(classId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/classes/${classId}`;
  const memberId = str(fd, "member_id");
  if (!memberId) fail(back, "Επιλέξτε μέλος.");
  const { error } = await supabase
    .from("bookings")
    .upsert({ class_id: classId, member_id: memberId, status: "booked" }, { onConflict: "class_id,member_id" });
  if (error) fail(back, dbMessage(error));
  revalidatePath(back);
  redirect(back);
}

export async function setBookingStatus(classId: string, bookingId: string, status: "attended" | "cancelled" | "no_show") {
  const { supabase } = await requireStaff();
  const back = `/classes/${classId}`;
  const { data, error } = await supabase.from("bookings").update({ status }).eq("id", bookingId).select("member_id").single();
  if (error) fail(back, dbMessage(error));
  if (status === "attended") {
    // Already scanned at the door for this class: one visit, not two.
    const { count } = await supabase.from("attendance").select("id", { count: "exact", head: true })
      .eq("member_id", data.member_id).gte("checked_in_at", new Date(Date.now() - 2 * 3600_000).toISOString());
    if (!count) await supabase.from("attendance").insert({ member_id: data.member_id });
  }
  revalidatePath(back);
  redirect(back);
}
