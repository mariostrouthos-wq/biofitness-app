"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail } from "@/lib/actions";
import { requireStaff } from "@/lib/auth";
import { str } from "@/lib/format";
import { facts } from "./members";

const PAGE = "/members/fitnutriplans";

/** Adds a member to the trial or takes them out (only the gym's admin; the seats are checked in the database). */
export async function setTrial(memberId: string, on: boolean) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("fnp_trial_set", { p_member: memberId, p_on: on });
  if (error) fail(PAGE, dbMessage(error));
  revalidatePath(PAGE);
}

/** Every active member with a current membership joins at once. It sends nothing. */
export async function addAll() {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("fnp_trial_add_all");
  if (error) fail(PAGE, dbMessage(error));
  revalidatePath(PAGE);
}

/** Sends the invitation to the trial members who have not connected yet and can sign in to BioZeus (an email or an account), once per member per week. */
export async function sendInvites(fd: FormData) {
  const { supabase } = await requireStaff();
  const text = str(fd, "text");
  if (!text) fail(PAGE, "Γράψτε το μήνυμα.");
  const { data: rows, error: listError } = await supabase.rpc("fnp_trial_list");
  if (listError) fail(PAGE, dbMessage(listError));
  const week = Math.floor(Date.now() / (7 * 86400_000));
  let sent = 0;
  const waiting = ((rows ?? []) as { member_id: string; full_name: string; linked: boolean }[]).filter((r) => !r.linked);
  const known = await facts(supabase, waiting.map((m) => m.member_id));
  for (const m of waiting.filter((w) => known.get(w.member_id)?.ready)) {
    const { data, error } = await supabase.rpc("queue_member_message", {
      p_member: m.member_id,
      p_subject: "Fit&NutriPlans",
      p_body: text.replaceAll("{{first_name}}", m.full_name.split(" ")[0]),
      p_key: `fnp:${m.member_id}:${week}`,
    });
    if (error) fail(PAGE, dbMessage(error));
    if (data) sent++;
  }
  redirect(`${PAGE}?sent=${sent}`);
}
