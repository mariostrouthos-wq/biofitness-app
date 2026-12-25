"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requirePlatformAdmin, requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { GYM_CODE, monthlyFee, normCode, type Gym } from "@/lib/gym";
import { canRecur, platformKeys, providers, revolutOrder, service, vivaOrder } from "@/lib/pay";
import { appUrl } from "@/lib/app-url";
import { getLang } from "@/lib/i18n/server";
import { parsePlace } from "@/lib/maps";
import { DEFAULT_TZ, isTimeZone, readHours } from "@/lib/hours";
import { AMENITIES } from "@/lib/amenities";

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
  if (fd.has("cancel_hours")) {
    const h = Number(fd.get("cancel_hours"));
    if (!Number.isInteger(h) || h < 0 || h > 168) fail("/gym", "Κάποια τιμή δεν είναι έγκυρη.");
    row.cancel_hours = h;
    const review = str(fd, "google_review_url");
    if (review && !/^https:\/\//.test(review)) fail("/gym", "Ο σύνδεσμος πρέπει να ξεκινά με https://");
    row.google_review_url = review;
  }
  if (fd.has("auto_billing_shown")) row.auto_billing = fd.get("auto_billing") === "on";
  const { error } = await supabase.from("gyms").update(row).eq("id", profile.gym_id!);
  if (error) fail("/gym", dbMessage(error));
  revalidatePath("/", "layout");
  redirect("/gym?saved=1");
}

/** Where the gym is, its opening hours, what it offers, and whether it shows on the public map. */
export async function saveGymPublic(fd: FormData) {
  const { supabase, profile } = await requireAdmin();
  const lat = str(fd, "lat"), lng = str(fd, "lng");
  const place = lat && lng ? parsePlace(`${lat},${lng}`) : null;
  const hours: Record<string, [string, string]> = {};
  for (let d = 1; d <= 7; d++) {
    const a = str(fd, `from_${d}`), b = str(fd, `to_${d}`);
    if (!a && !b) continue;
    if (!a || !b) fail("/gym", "Στο ωράριο γράψτε και άνοιγμα και κλείσιμο, ή αφήστε και τα δύο κενά για κλειστό.");
    hours[d] = [a, b];
  }
  const tz = str(fd, "timezone") ?? DEFAULT_TZ;
  if (!isTimeZone(tz)) fail("/gym", "Κάποια τιμή δεν είναι έγκυρη.");
  const listed = fd.get("listed") === "on";
  if (listed && !place) fail("/gym", "Βάλτε πρώτα το γυμναστήριο στον χάρτη.");
  const { error } = await supabase.from("gyms").update({
    lat: place?.lat ?? null, lng: place?.lng ?? null,
    hours: readHours(hours), about: str(fd, "about")?.slice(0, 1000) ?? null,
    amenities: AMENITIES.filter((a) => fd.getAll("amenities").includes(a)), timezone: tz, listed,
  }).eq("id", profile.gym_id!);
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

const KEY_FIELDS = ["viva_client_id", "viva_client_secret", "viva_source_code", "viva_merchant_id", "viva_api_key", "revolut_secret_key", "revolut_webhook_secret"] as const;

/**
 * The gym's admin enters its own Viva / Revolut keys, so its members pay into the gym's own account.
 * Empty fields keep what is saved; a ticked "remove" clears that provider. The keys are never shown again.
 */
export async function savePaymentKeys(fd: FormData) {
  const { supabase } = await requireAdmin();
  const p: Record<string, string> = {};
  for (const k of KEY_FIELDS) {
    const v = String(fd.get(k) ?? "").trim();
    if (v) p[k] = v;
  }
  if (fd.get("clear_viva") === "on") for (const k of KEY_FIELDS.filter((k) => k.startsWith("viva_"))) p[k] = "";
  if (fd.get("clear_revolut") === "on") for (const k of KEY_FIELDS.filter((k) => k.startsWith("revolut_"))) p[k] = "";
  if (!Object.keys(p).length) redirect("/gym#payments");
  const { error } = await supabase.rpc("set_gym_payment_keys", { p });
  if (error) fail("/gym", dbMessage(error));
  revalidatePath("/gym");
  redirect("/gym?keys=1#payments");
}

/** The gym pays its platform subscription by card (into the platform's own account). */
export async function payPlatform(fd: FormData) {
  const { profile } = await requireAdmin();
  const provider = fd.get("provider") === "revolut" ? "revolut" : "viva";
  const months = [1, 3, 6, 12].includes(Number(fd.get("months"))) ? Number(fd.get("months")) : 1;
  const keys = platformKeys();
  if (!providers(keys).includes(provider)) fail("/gym", "Η πληρωμή με κάρτα δεν είναι διαθέσιμη αυτή τη στιγμή.");
  const db = service();
  const { data: gym } = await db.from("gyms").select("*").eq("id", profile.gym_id!).single();
  const amount = Math.round(monthlyFee(gym as Gym) * months * 100) / 100;
  if (!(amount > 0)) fail("/gym", "Δεν υπάρχει ποσό για πληρωμή.");
  const autoRenew = fd.get("auto_renew") === "on" && provider === "viva" && canRecur(keys);
  const id = crypto.randomUUID();
  const description = `BioZeus · ${gym.name} · ${months} ${months === 1 ? "month" : "months"}`;
  let order: { orderRef: string; url: string };
  try {
    order = provider === "viva"
      ? await vivaOrder(keys, { amount, description, email: profile.email, fullName: gym.name, ref: `gym:${id}`, lang: await getLang(), recurring: autoRenew })
      : await revolutOrder(keys, { amount, description, email: profile.email, ref: `gym:${id}`, redirectUrl: `${await appUrl()}/pay/revolut?p=${id}` });
  } catch (e) {
    console.error("platform pay", provider, e);
    fail("/gym", "Η πληρωμή δεν ξεκίνησε. Δοκιμάστε ξανά.");
  }
  const { error } = await db.from("platform_payments").insert({ id, gym_id: gym.id, months, amount, provider, order_ref: order.orderRef, created_by: profile.id, ...(autoRenew ? { auto_renew: true } : {}) });
  if (error) fail("/gym", dbMessage(error));
  redirect(order.url);
}

/** Platform owner: switch the nutrition add-on (+10 €/month) or the 2-step rule for a gym's admins. */
export async function setGymFlag(id: string, flag: "nutrition_enabled" | "require_2fa", on: boolean) {
  const { supabase } = await requirePlatformAdmin();
  const { error } = await supabase.from("gyms").update({ [flag]: on }).eq("id", id);
  if (error) fail("/platform", dbMessage(error));
  revalidatePath("/", "layout");
  redirect("/platform");
}

/** Platform owner: the monthly prices of one gym (e.g. a discount for a pilot gym). */
export async function setGymPrices(id: string, fd: FormData) {
  const { supabase } = await requirePlatformAdmin();
  const plan = Number(String(fd.get("plan_price") ?? "").replace(",", "."));
  const nutrition = Number(String(fd.get("nutrition_price") ?? "").replace(",", "."));
  if (!(plan >= 0 && plan < 10000 && nutrition >= 0 && nutrition < 10000)) fail("/platform", "Μη έγκυρη τιμή.");
  const { error } = await supabase.from("gyms").update({ plan_price: plan, nutrition_price: nutrition }).eq("id", id);
  if (error) fail("/platform", dbMessage(error));
  revalidatePath("/platform");
  redirect("/platform");
}

/** Platform owner: a gym paid outside the app (bank transfer, cash): +1 month on its subscription. */
export async function addPaidMonth(id: string) {
  const { supabase } = await requirePlatformAdmin();
  const { data: g } = await supabase.from("gyms").select("*").eq("id", id).single();
  const amount = monthlyFee(g as Gym);
  if (!(amount > 0)) fail("/platform", "Αυτό το γυμναστήριο δεν έχει συνδρομή.");
  const { data: p, error } = await supabase.from("platform_payments").insert({ gym_id: id, months: 1, amount, provider: "manual" }).select("id").single();
  if (error) fail("/platform", dbMessage(error));
  const { error: e2 } = await supabase.rpc("record_platform_payment", { p_id: p.id });
  if (e2) fail("/platform", dbMessage(e2));
  revalidatePath("/platform");
  redirect("/platform");
}

/** Stop an automatic renewal (the gym's own platform subscription, or a member's). */
export async function stopAutoRenewal(id: string, back: string) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("cancel_auto_renewal", { p_id: id });
  const to = back.startsWith("/") ? back : "/gym";
  if (error) fail(to, dbMessage(error));
  revalidatePath(to);
  redirect(to);
}
