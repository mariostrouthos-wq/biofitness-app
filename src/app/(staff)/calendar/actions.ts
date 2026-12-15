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

/** The hours a trainer works (clients book free slots inside them). */
export async function addAvailability(backTo: string, trainerId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  const days = fd.getAll("weekday").map(Number).filter((d) => d >= 1 && d <= 7);
  const start = str(fd, "start_time");
  const end = str(fd, "end_time");
  if (!days.length || !start || !end) fail(back, "Διαλέξτε μέρες και ώρες.");
  if (end <= start) fail(back, "Η ώρα λήξης πρέπει να είναι μετά την ώρα έναρξης.");
  const mode = ["gym", "online", "both"].includes(str(fd, "mode") ?? "") ? str(fd, "mode") : "gym";
  const { error } = await supabase.from("trainer_availability").insert(
    days.map((weekday) => ({
      trainer_id: trainerId,
      weekday,
      start_time: start,
      end_time: end,
      slot_min: Math.min(Math.max(num(fd, "slot_min") ?? 60, 15), 240),
      mode,
      location_id: mode === "online" ? null : str(fd, "location_id"),
    })),
  );
  if (error) fail(back, dbMessage(error));
  revalidatePath("/calendar");
  redirect(back);
}

export async function deleteAvailability(backTo: string, id: string) {
  const { supabase } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  const { error } = await supabase.from("trainer_availability").delete().eq("id", id);
  if (error) fail(back, dbMessage(error));
  revalidatePath("/calendar");
  redirect(back);
}

/** A trainer's own personal training package (clients prepay it, then book that many sessions). */
export async function addPtPackage(backTo: string, trainerId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  const name = str(fd, "name");
  const sessions = num(fd, "session_count");
  const price = num(fd, "price");
  if (!name || !sessions || sessions < 1 || price == null || price <= 0) fail(back, "Συμπληρώστε όνομα, συνεδρίες και τιμή.");
  const days = num(fd, "duration_days");
  const { error } = await supabase.from("packages").insert({
    name,
    kind: "personal",
    price,
    session_count: Math.round(sessions),
    duration_days: days && days > 0 ? Math.round(days) : null,
    trainer_id: trainerId,
    sell_online: true,
  });
  if (error) fail(back, dbMessage(error));
  revalidatePath("/calendar");
  redirect(back);
}

export async function togglePtPackage(backTo: string, id: string, active: boolean) {
  const { supabase } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  const { error } = await supabase.from("packages").update({ active, sell_online: active }).eq("id", id);
  if (error) fail(back, dbMessage(error));
  revalidatePath("/calendar");
  redirect(back);
}

/** How many hours before a PT session a client may cancel and get the session back (admin). */
export async function setCancelHours(backTo: string, fd: FormData) {
  const { supabase, profile } = await requireStaff();
  const back = backTo.startsWith("/calendar") ? backTo : "/calendar";
  if (profile.role !== "admin") fail(back, "Μόνο ο διαχειριστής.");
  const hours = Math.min(Math.max(Math.round(num(fd, "pt_cancel_hours") ?? 12), 0), 168);
  let q = supabase.from("gym_settings").update({ pt_cancel_hours: hours });
  q = profile.gym_id ? q.eq("gym_id", profile.gym_id) : q.eq("id", 1);
  const { error } = await q;
  if (error) fail(back, dbMessage(error));
  revalidatePath("/calendar");
  redirect(back);
}
