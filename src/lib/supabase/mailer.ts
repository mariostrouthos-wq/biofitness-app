import { createClient } from "@supabase/supabase-js";

/**
 * Sends a sign-in email (6-digit code + link) through Supabase Auth.
 * Uses a cookie-less client so that a staff member sending an invite keeps their own session.
 * The email template must contain {{ .Token }} and a link to /auth/confirm?token_hash={{ .TokenHash }}&type=email.
 */
export async function sendSignInEmail(email: string, gym?: string) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit" },
  });
  return supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: gym ? { gym } : undefined } });
}
