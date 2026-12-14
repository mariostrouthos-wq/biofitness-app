"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Second step of signing in: the 6-digit code of the authenticator app. */
export async function verify2fa(fd: FormData) {
  const supabase = await createClient();
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp?.find((f) => f.status === "verified");
  if (!factor) redirect("/");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) redirect("/login/2fa?bad=1");
  redirect("/");
}
