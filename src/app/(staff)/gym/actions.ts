"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requirePlatformAdmin } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { GYM_CODE, normCode } from "@/lib/gym";

const COLOR = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A logo from the form: an uploaded image (kept small, as a data URL) or an https link. Undefined = keep the old one. */
async function logoFrom(fd: FormData, back: string): Promise<string | null | undefined> {
  if (fd.get("remove_logo") === "on") return null;
  const file = fd.get("logo_file");
  if (file instanceof File && file.size > 0) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) fail(back, "Το λογότυπο πρέπει να είναι PNG, JPG ή WebP.");
    if (file.size > 200_000) fail(back, "Το λογότυπο είναι πολύ μεγάλο (έως 200 KB).");
    return `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }
  const url = str(fd, "logo_url");
  if (url) {
    if (!url.startsWith("https://")) fail(back, "Ο σύνδεσμος του λογότυπου πρέπει να ξεκινά με https://");
    return url;
  }
  return undefined;
}

/** The gym's admin changes its name, logo, colour and contact details. */
export async function saveGym(fd: FormData) {
  const { supabase, profile } = await requireAdmin();
  const name = str(fd, "name");
  const color = str(fd, "color") ?? "#059669";
  if (!name) fail("/gym", "Γράψτε το όνομα του γυμναστηρίου.");
  if (!COLOR.test(color)) fail("/gym", "Μη έγκυρο χρώμα.");
  const logo = await logoFrom(fd, "/gym");
  const row: Record<string, unknown> = {
    name: name.slice(0, 80),
    color,
    address: str(fd, "address"),
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    website: str(fd, "website"),
  };
  if (logo !== undefined) row.logo_url = logo;
  const { error } = await supabase.from("gyms").update(row).eq("id", profile.gym_id!);
  if (error) fail("/gym", dbMessage(error));
  revalidatePath("/", "layout");
  redirect("/gym?saved=1");
}

/** The gym's admin invites a trainer or another admin by email. */
export async function inviteStaff(fd: FormData) {
  const { supabase, profile } = await requireAdmin();
  const email = str(fd, "email")?.toLowerCase();
  const role = fd.get("role") === "admin" ? "admin" : "trainer";
  if (!email || !EMAIL.test(email)) fail("/gym", "Γράψτε ένα σωστό email.");
  await supabase.from("gym_invites").delete().ilike("email", email).is("accepted_at", null);
  const { error } = await supabase.from("gym_invites").insert({ gym_id: profile.gym_id, email, role });
  if (error) fail("/gym", dbMessage(error));
  revalidatePath("/gym");
  redirect("/gym?invited=1");
}

export async function cancelInvite(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("gym_invites").delete().eq("id", id);
  revalidatePath("/gym");
  redirect("/gym");
}

/** Removes a staff member from the gym: the account stays, but becomes a client (no access to the CRM). */
export async function removeStaff(id: string) {
  const { supabase, profile } = await requireAdmin();
  if (id === profile.id) fail("/gym", "Δεν μπορείτε να αφαιρέσετε τον εαυτό σας.");
  const { error } = await supabase.from("profiles").update({ role: "client" }).eq("id", id);
  if (error) fail("/gym", dbMessage(error));
  revalidatePath("/gym");
  redirect("/gym");
}

/** Platform owner: a new gym (a new customer of the platform) and an invite for its first admin. */
export async function createGym(fd: FormData) {
  const { supabase } = await requirePlatformAdmin();
  const name = str(fd, "name");
  const code = normCode(fd.get("code"));
  const email = str(fd, "admin_email")?.toLowerCase();
  const color = str(fd, "color") ?? "#059669";
  if (!name) fail("/platform", "Γράψτε το όνομα του γυμναστηρίου.");
  if (!GYM_CODE.test(code)) fail("/platform", "Ο κωδικός: 2-31 πεζά λατινικά γράμματα, αριθμοί ή παύλα (π.χ. xfitness).");
  if (!email || !EMAIL.test(email)) fail("/platform", "Γράψτε το email του διαχειριστή.");
  if (!COLOR.test(color)) fail("/platform", "Μη έγκυρο χρώμα.");
  const logo = await logoFrom(fd, "/platform");
  const { data: gym, error } = await supabase
    .from("gyms")
    .insert({ name: name.slice(0, 80), code, color, logo_url: logo ?? null })
    .select("id")
    .single();
  if (error) fail("/platform", error.code === "23505" ? "Ο κωδικός υπάρχει ήδη. Διαλέξτε άλλον." : dbMessage(error));
  await supabase.from("gym_invites").delete().ilike("email", email).is("accepted_at", null);
  const { error: invErr } = await supabase.from("gym_invites").insert({ gym_id: gym.id, email, role: "admin" });
  if (invErr) fail("/platform", dbMessage(invErr));
  revalidatePath("/platform");
  redirect(`/platform?created=${code}`);
}

/** Platform owner: switch a gym on or off (off = its members can no longer pick it). */
export async function setGymActive(id: string, active: boolean) {
  const { supabase } = await requirePlatformAdmin();
  await supabase.from("gyms").update({ active }).eq("id", id).eq("is_default", false);
  revalidatePath("/platform");
  redirect("/platform");
}
