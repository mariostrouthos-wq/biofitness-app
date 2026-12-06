// Κοινά για τα webhooks του Telegram και του Viber.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const env = (k: string) => Deno.env.get(k) ?? "";

export const serviceClient = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

/** Η διεύθυνση αυτής της function, π.χ. https://xxx.supabase.co/functions/v1/telegram-webhook */
export const functionUrl = (name: string) => `${env("SUPABASE_URL")}/functions/v1/${name}`;

/** Ο καλών είναι ο διαχειριστής της εφαρμογής (το κουμπί «Ρύθμιση» στη σελίδα Μηνύματα στέλνει το token σύνδεσής του). */
export async function isAdmin(db: SupabaseClient, req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  if (!data.user) return false;
  const { data: p } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return p?.role === "admin";
}

export const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256(text: string) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

export async function hmacSha256(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}

/** Σύγκριση χωρίς διαρροή χρόνου. */
export function sameText(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};
