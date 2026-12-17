"use server";

import { createClient } from "@/lib/supabase/server";

/** Saves this phone's notification token for the signed-in account (the app calls it on every start). */
export async function savePushToken(token: string, platform: string) {
  if (typeof token !== "string" || token.length < 16 || token.length > 4096) return false;
  if (platform !== "ios" && platform !== "android") return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("register_push_token", { p_token: token, p_platform: platform });
  return !error;
}

/** Stops notifications on this phone. */
export async function removePushToken(token: string) {
  if (typeof token !== "string" || !token) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("unregister_push_token", { p_token: token });
  return !error;
}
