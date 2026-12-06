// Supabase Edge Function: το bot του Viber.
// ΠΡΟΣΟΧΗ ΚΟΣΤΟΥΣ: από το 2024 κάθε Viber bot χρεώνεται 100 €/μήνα από τη Rakuten Viber, και τα μηνύματα
// που ξεκινά το bot (υπενθυμίσεις) χρεώνονται επιπλέον ανά μήνυμα. Δωρεάν είναι μόνο το μήνυμα καλωσορίσματος
// και οι απαντήσεις μέσα σε 24 ώρες αφού γράψει το μέλος.
// Ανέβασμα: supabase functions deploy viber-webhook --no-verify-jwt
// Secret: VIBER_TOKEN (το token του bot). Τη διεύθυνση webhook τη δηλώνει το κουμπί «Ρύθμιση Viber» στη σελίδα Μηνύματα.
//
// Το μέλος πατάει «Σύνδεση με Viber» στην εφαρμογή → viber://pa?chatURI=<bot>&context=<κωδικός> →
// το bot απαντά με κουμπί «Ενεργοποίηση» → το μέλος το πατάει, γίνεται συνδρομητής και συνδέεται.
// ---- κοινά (ίδια και στις δύο functions, για να ανεβαίνει η καθεμιά ως ένα αρχείο) ----
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";

const serviceClient = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

/** Η διεύθυνση αυτής της function, π.χ. https://xxx.supabase.co/functions/v1/telegram-webhook */
const functionUrl = (name: string) => `${env("SUPABASE_URL")}/functions/v1/${name}`;

/** Ο καλών είναι ο διαχειριστής της εφαρμογής (το κουμπί «Ρύθμιση» στη σελίδα Μηνύματα στέλνει το token σύνδεσής του). */
async function isAdmin(db: SupabaseClient, req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  if (!data.user) return false;
  const { data: p } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return p?.role === "admin";
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function sha256(text: string) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

async function hmacSha256(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}

/** Σύγκριση χωρίς διαρροή χρόνου. */
function sameText(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};
// ----

const SENDER = { name: "BioFitness" };

const api = async (method: string, body: Record<string, unknown>) => {
  const res = await fetch(`https://chatapi.viber.com/pa/${method}`, {
    method: "POST",
    headers: { "X-Viber-Auth-Token": env("VIBER_TOKEN"), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (json.status !== 0) throw new Error(`Viber ${method}: ${json.status_message ?? res.status}`);
  return json;
};

const send = (receiver: string, text: string) => api("send_message", { receiver, type: "text", sender: SENDER, text }).catch(() => {});

const WELCOME =
  "✅ Συνδεθήκατε με το BioFitness! Από εδώ θα παίρνετε υπενθυμίσεις από το γυμναστήριο.\n" +
  "✅ You are connected to BioFitness! You will get reminders from the gym here.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const db = serviceClient();
  if (!env("VIBER_TOKEN")) return new Response("VIBER_TOKEN missing", { status: 503, headers: cors });

  // Ρύθμιση από την εφαρμογή (μόνο ο διαχειριστής)
  if (new URL(req.url).searchParams.has("setup")) {
    if (!(await isAdmin(db, req))) return new Response("Unauthorized", { status: 401, headers: cors });
    try {
      const info = await api("get_account_info", {});
      await db.from("messaging_bots").upsert({ channel: "viber", username: info.name, uri: info.uri, updated_at: new Date().toISOString() });
      await api("set_webhook", {
        url: functionUrl("viber-webhook"),
        event_types: ["subscribed", "unsubscribed", "conversation_started", "message"],
        send_name: true,
      });
      return Response.json({ ok: true, username: info.name, uri: info.uri }, { headers: cors });
    } catch (e) {
      return Response.json({ ok: false, error: String((e as Error).message) }, { status: 502, headers: cors });
    }
  }

  const raw = await req.text();
  if (!sameText(req.headers.get("X-Viber-Content-Signature") ?? "", await hmacSha256(env("VIBER_TOKEN"), raw))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const ev = JSON.parse(raw || "{}");

  try {
    switch (ev.event) {
      case "conversation_started": {
        // Απάντηση στο ίδιο αίτημα = μήνυμα καλωσορίσματος (δωρεάν). Το κουμπί κάνει το μέλος συνδρομητή.
        const token = String(ev.context ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
        if (!token) {
          return Response.json({
            sender: SENDER,
            type: "text",
            text: "Για να συνδεθείτε, ανοίξτε την εφαρμογή BioFitness > Λογαριασμός > «Σύνδεση με Viber».\nTo connect, open the BioFitness app > Account > “Connect Viber”.",
          });
        }
        return Response.json({
          sender: SENDER,
          type: "text",
          text: "Πατήστε το κουμπί για να παίρνετε υπενθυμίσεις από το BioFitness.\nTap the button to get reminders from BioFitness.",
          keyboard: {
            Type: "keyboard",
            DefaultHeight: false,
            Buttons: [{ ActionType: "reply", ActionBody: `link:${token}`, Text: "✅ Ενεργοποίηση / Enable", BgColor: "#10b981" }],
          },
        });
      }
      case "message": {
        const userId = String(ev.sender?.id ?? "");
        const text = String(ev.message?.text ?? "");
        const link = text.match(/^link:([A-Za-z0-9_-]{1,64})$/);
        if (link) {
          const { data: memberId } = await db.rpc("link_chat", { token: link[1], ch: "viber", external: userId });
          await send(userId, memberId ? WELCOME : "Ο σύνδεσμος έληξε. Ανοίξτε ξανά την εφαρμογή.\nThe link expired. Please open the app again.");
        } else if (text.trim()) {
          const { data: memberId } = await db.rpc("member_by_chat", { ch: "viber", external: userId });
          await db.from("chat_inbound").insert({ channel: "viber", external_id: userId, from_name: ev.sender?.name ?? null, member_id: memberId, body: text.slice(0, 4000) });
        }
        break;
      }
      case "unsubscribed":
        await db.rpc("unlink_chat", { ch: "viber", external: String(ev.user_id ?? "") });
        break;
    }
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
});
