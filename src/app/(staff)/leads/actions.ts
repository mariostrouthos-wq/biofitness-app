"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail } from "@/lib/actions";
import { requireStaff } from "@/lib/auth";
import { cyprusToIso, str } from "@/lib/format";

const ID = /^[0-9a-f-]{36}$/;
const STAGES = ["new", "trial", "member", "lost"] as const;

/** Staff add a lead by hand (phone call, walk-in). */
export async function addLead(fd: FormData) {
  const { supabase } = await requireStaff();
  const full_name = str(fd, "full_name");
  const phone = str(fd, "phone");
  const email = str(fd, "email")?.toLowerCase() ?? null;
  if (!full_name || (!phone && !email)) fail("/leads", "Γράψτε όνομα και τηλέφωνο ή email.");
  const { error } = await supabase.from("leads").insert({ full_name: full_name.slice(0, 120), phone, email, source: str(fd, "source") ?? "walk-in", notes: str(fd, "notes") });
  if (error) fail("/leads", dbMessage(error));
  revalidatePath("/leads");
  redirect("/leads");
}

/** Book the free trial: the lead moves to "trial". The day after, the follow-up message goes out by itself. */
export async function setTrial(id: string, fd: FormData) {
  const { supabase } = await requireStaff();
  if (!ID.test(id)) fail("/leads", "Κάτι πήγε στραβά.");
  const day = str(fd, "day");
  const at = str(fd, "time") ?? "18:00";
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(at)) fail("/leads", "Διαλέξτε ημέρα και ώρα.");
  const { error } = await supabase.from("leads").update({ stage: "trial", trial_at: cyprusToIso(day, at), updated_at: new Date().toISOString() }).eq("id", id);
  if (error) fail("/leads", dbMessage(error));
  revalidatePath("/leads");
  redirect("/leads");
}

export async function setStage(id: string, stage: string) {
  const { supabase } = await requireStaff();
  if (!ID.test(id) || !STAGES.includes(stage as (typeof STAGES)[number])) fail("/leads", "Κάτι πήγε στραβά.");
  const { error } = await supabase.from("leads").update({ stage, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) fail("/leads", dbMessage(error));
  revalidatePath("/leads");
  redirect("/leads");
}

/** The lead joined: create the member (or link an existing one with the same email) and open their page. */
export async function makeMember(id: string) {
  const { supabase } = await requireStaff();
  if (!ID.test(id)) fail("/leads", "Κάτι πήγε στραβά.");
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!lead) fail("/leads", "Δεν βρέθηκε.");
  let memberId: string | null = lead.member_id;
  if (!memberId && lead.email) {
    const { data: same } = await supabase.from("members").select("id").ilike("email", lead.email).maybeSingle();
    memberId = same?.id ?? null;
  }
  if (!memberId) {
    const { data: created, error } = await supabase
      .from("members")
      .insert({ full_name: lead.full_name, phone: lead.phone, email: lead.email, referral_source: lead.source, referred_by: lead.referred_by })
      .select("id")
      .single();
    if (error) fail("/leads", dbMessage(error));
    memberId = created.id;
  }
  await supabase.from("leads").update({ stage: "member", member_id: memberId, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/leads");
  revalidatePath("/members");
  redirect(`/members/${memberId}`);
}

export async function saveNotes(id: string, fd: FormData) {
  const { supabase } = await requireStaff();
  if (!ID.test(id)) fail("/leads", "Κάτι πήγε στραβά.");
  await supabase.from("leads").update({ notes: str(fd, "notes"), updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/leads");
  redirect("/leads");
}
