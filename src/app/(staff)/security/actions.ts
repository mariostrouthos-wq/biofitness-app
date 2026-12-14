"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";

export type Enroll = { factorId: string; qr: string; secret: string } | { error: string } | null;

/** Starts adding an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…): returns its QR code. */
export async function startEnroll(): Promise<Enroll> {
  const { supabase } = await requireStaff({ setup2fa: true });
  // An earlier attempt that was never finished would block a new one.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `app-${Date.now()}` });
  if (error || !data) return { error: error?.message ?? "enroll" };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Confirms the app with its first 6-digit code: from now on every sign-in asks for a code. */
export async function confirmEnroll(factorId: string, fd: FormData) {
  const { supabase } = await requireStaff({ setup2fa: true });
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) redirect("/security?bad=1");
  revalidatePath("/", "layout");
  redirect("/security?on=1");
}

/** Removes the authenticator app (only from a session that already passed the second step). */
export async function removeFactor(factorId: string) {
  const { supabase } = await requireStaff({ setup2fa: true });
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/login/2fa");
  await supabase.auth.mfa.unenroll({ factorId });
  revalidatePath("/", "layout");
  redirect("/security?off=1");
}
