"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { addDays, cyprusToIso, num, str } from "@/lib/format";

/**
 * A personal training appointment (or a free slot when no member is chosen), at the gym or online.
 * Repeats weekly when asked; the member is booked into every repeat.
 */
export async function createAppointment(backTo: string, fd: FormData) {
  const { supabase, profile } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  const day = str(fd, "day");
  const at = str(fd, "time");
  if (!day || !at) fail(back, "Συμπληρώστε ημέρα και ώρα.");
  const mode = str(fd, "mode") === "online" ? "online" : "gym";
  const video = str(fd, "video_url");
  if (video && !/^https:\/\//i.test(video)) fail(back, "Ο σύνδεσμος βιντεοκλήσης πρέπει να ξεκινά με https://");
  const memberId = str(fd, "member_id");
  const weeks = Math.min(Math.max(num(fd, "repeat_weeks") ?? 1, 1), 26);
  const rows = Array.from({ length: weeks }, (_, i) => ({
    title: str(fd, "title") ?? "Personal training",
    kind: "pt",
    mode,
    video_url: mode === "online" ? video : null,
    notes: str(fd, "notes"),
    trainer_id: str(fd, "trainer_id") ?? profile.id,
    starts_at: cyprusToIso(addDays(day, i * 7), at),
    duration_min: num(fd, "duration_min") ?? 60,
    capacity: Math.max(num(fd, "capacity") ?? 1, 1),
    location_id: mode === "online" ? null : str(fd, "location_id"),
    credits_cost: num(fd, "credits_cost") ?? 0,
  }));
  const { data, error } = await supabase.from("class_sessions").insert(rows).select("id");
  if (error) fail(back, dbMessage(error));
  if (memberId && data?.length) {
    const { error: e2 } = await supabase.from("bookings").insert(data.map((c) => ({ class_id: c.id, member_id: memberId, status: "booked" })));
    if (e2) fail(back, dbMessage(e2));
  }
  revalidatePath("/calendar");
  redirect(back);
}

/** New calendar link (the old one stops working), e.g. if it was shared by mistake. */
export async function resetCalendarLink() {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("reset_my_calendar_token");
  if (error) fail("/calendar", dbMessage(error));
  revalidatePath("/calendar");
  redirect("/calendar?reset=1");
}
