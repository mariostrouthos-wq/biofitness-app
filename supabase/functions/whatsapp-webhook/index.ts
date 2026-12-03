// Supabase Edge Function: δέχεται τα μηνύματα που στέλνουν τα μέλη στο νούμερο WhatsApp της εφαρμογής.
// Ανέβασμα: supabase functions deploy whatsapp-webhook --no-verify-jwt
// Στη Meta (WhatsApp > Configuration > Webhook):
//   Callback URL  https://myjknwmcjzjrjjihnzjj.supabase.co/functions/v1/whatsapp-webhook
//   Verify token  biofitness-whatsapp (ή η τιμή του secret WHATSAPP_VERIFY_TOKEN, αν οριστεί)
//   Πεδίο         messages (Subscribe)
// Secrets: WHATSAPP_APP_SECRET (App settings > Basic > App secret, για έλεγχο υπογραφής)
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";

async function validSignature(raw: string, header: string | null) {
  const secret = env("WHATSAPP_APP_SECRET");
  if (!secret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice(7);
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

type WaMessage = {
  id: string;
  from: string;
  timestamp?: string;
  type: string;
  text?: { body: string };
  button?: { text: string };
  interactive?: { button_reply?: { title: string }; list_reply?: { title: string } };
  image?: { caption?: string };
  document?: { caption?: string; filename?: string };
};

const describe = (m: WaMessage) =>
  m.text?.body ??
  m.button?.text ??
  m.interactive?.button_reply?.title ??
  m.interactive?.list_reply?.title ??
  (m.type === "image" ? `[Φωτογραφία] ${m.image?.caption ?? ""}`.trim()
    : m.type === "document" ? `[Αρχείο] ${m.document?.filename ?? m.document?.caption ?? ""}`.trim()
    : m.type === "audio" ? "[Φωνητικό μήνυμα]"
    : m.type === "video" ? "[Βίντεο]"
    : m.type === "sticker" ? "[Sticker]"
    : m.type === "location" ? "[Τοποθεσία]"
    : `[${m.type}]`);

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // Meta checks the webhook once when it is saved
  if (req.method === "GET") {
    // The verify token only confirms the address when it is saved in Meta; it is not a password.
    // Every message is checked against the app secret below.
    const ok = url.searchParams.get("hub.mode") === "subscribe" &&
      url.searchParams.get("hub.verify_token") === (env("WHATSAPP_VERIFY_TOKEN") || "biofitness-whatsapp");
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) {
    return new Response("Bad signature", { status: 401 });
  }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const payload = JSON.parse(raw);
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      const names = new Map<string, string>((value.contacts ?? []).map((c: { wa_id: string; profile?: { name?: string } }) => [c.wa_id, c.profile?.name ?? ""]));
      for (const m of (value.messages ?? []) as WaMessage[]) {
        const { data: memberId } = await db.rpc("member_by_phone", { digits: m.from });
        const { error } = await db.from("whatsapp_inbound").upsert(
          {
            wa_message_id: m.id,
            from_number: m.from,
            from_name: names.get(m.from) || null,
            member_id: memberId ?? null,
            body: describe(m).slice(0, 4000),
            received_at: m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : new Date().toISOString(),
          },
          { onConflict: "wa_message_id", ignoreDuplicates: true },
        );
        if (error) console.error(error.message);
      }
    }
  }
  // Always 200 so Meta doesn't keep retrying
  return new Response("ok");
});
