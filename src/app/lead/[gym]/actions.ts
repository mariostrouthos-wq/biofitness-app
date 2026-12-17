"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/format";

/** Public form: anyone (site, Instagram, a friend's link) asks for a free trial. No sign-in. */
export async function sendLead(gym: string, fd: FormData) {
  const back = `/lead/${encodeURIComponent(gym)}`;
  const q = new URLSearchParams();
  const ref = str(fd, "ref");
  const src = str(fd, "src");
  if (ref) q.set("ref", ref);
  if (src) q.set("src", src);
  // A hidden field that people never fill: bots do.
  if (str(fd, "website")) redirect(`${back}?sent=1`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_lead", {
    p_gym: gym,
    p_name: str(fd, "full_name") ?? "",
    p_phone: str(fd, "phone"),
    p_email: str(fd, "email"),
    p_source: src,
    p_message: str(fd, "message"),
    p_ref: ref,
  });
  if (error) {
    q.set("error", ["22023", "P0002", "54000"].includes(error.code) ? error.message : "Κάτι πήγε στραβά. Δοκιμάστε ξανά.");
    redirect(`${back}?${q}`);
  }
  redirect(`${back}?sent=1`);
}
