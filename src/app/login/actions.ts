"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sendSignInEmail } from "@/lib/supabase/mailer";
import { fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { GYM_CODE, GYM_COOKIE, gymByCode, normCode } from "@/lib/gym";

const OTP_COOKIE = "otp_email";

export async function signIn(formData: FormData) {
  const email = str(formData, "email");
  const password = str(formData, "password");
  if (!email || !password) fail("/login?staff=1", "Συμπληρώστε email και κωδικό.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail("/login?staff=1", "Λάθος email ή κωδικός.");
  redirect("/");
}

/** Step 1 for members: email a one-time code (and link). */
export async function sendCode(formData: FormData) {
  const email = str(formData, "email")?.toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("/login", "Γράψτε ένα σωστό email.");
  // The gym the member picked: a new account is created in that gym (existing accounts keep theirs).
  const gym = normCode(formData.get("gym"));
  const { error } = await sendSignInEmail(email, GYM_CODE.test(gym) ? gym : undefined);
  if (error) {
    fail("/login", error.status === 429 ? "Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγα λεπτά." : "Δεν στάλθηκε ο κωδικός: " + error.message);
  }
  if (GYM_CODE.test(gym)) (await cookies()).set(GYM_COOKIE, gym, { sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 400, path: "/" });
  (await cookies()).set(OTP_COOKIE, email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60, path: "/login" });
  redirect("/login?code=1");
}

/** Step 2 for members: check the code from the email. */
export async function verifyCode(formData: FormData) {
  const email = (await cookies()).get(OTP_COOKIE)?.value;
  const token = str(formData, "token")?.replace(/\s/g, "");
  if (!email) fail("/login", "Ξαναγράψτε το email σας.");
  if (!token) fail("/login?code=1", "Γράψτε τον κωδικό από το email.");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) fail("/login?code=1", "Λάθος ή ληγμένος κωδικός.");
  (await cookies()).delete({ name: OTP_COOKIE, path: "/login" });
  redirect("/");
}

/** The shared app: the member types the code of their gym (or opens the gym's link / QR code). */
export async function chooseGym(formData: FormData) {
  const code = normCode(formData.get("code"));
  const gym = code ? await gymByCode(code) : null;
  if (!gym) fail("/join", "Δεν βρέθηκε γυμναστήριο με αυτόν τον κωδικό.");
  (await cookies()).set(GYM_COOKIE, gym.code, { sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 400, path: "/" });
  redirect("/login");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
