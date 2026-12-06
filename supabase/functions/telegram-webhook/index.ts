// Supabase Edge Function: το bot του Telegram (δωρεάν).
// Ανέβασμα: supabase functions deploy telegram-webhook --no-verify-jwt
// Secret: TELEGRAM_BOT_TOKEN (από τον @BotFather). Τίποτε άλλο: τη διεύθυνση webhook τη δηλώνει
// το κουμπί «Ρύθμιση Telegram» στη σελίδα Μηνύματα.
//
// Το μέλος πατάει «Σύνδεση με Telegram» στην εφαρμογή → ανοίγει t.me/<bot>?start=<κωδικός> → πατάει Start.
// Το Telegram στέλνει εδώ "/start <κωδικός>" και το μέλος συνδέεται (members.telegram_chat_id).
// "/stop" αποσυνδέει. Ό,τι άλλο γράψει το μέλος φαίνεται στη σελίδα Μηνύματα.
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

const api = async (method: string, body: Record<string, unknown>) => {
  const res = await fetch(`https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description ?? res.status}`);
  return json.result;
};

/** Μυστικό που στέλνει το Telegram σε κάθε κλήση· βγαίνει από το token, ώστε να μη χρειάζεται δεύτερο secret. */
const webhookSecret = async () => (await sha256(`biofitness-telegram:${env("TELEGRAM_BOT_TOKEN")}`)).slice(0, 48);

const WELCOME =
  "✅ Συνδεθήκατε με το BioFitness! Από εδώ θα παίρνετε υπενθυμίσεις και μηνύματα από το γυμναστήριο.\n" +
  "✅ You are connected to BioFitness! You will get reminders and messages from the gym here.\n\n" +
  "Για διακοπή / to stop: /stop";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const db = serviceClient();
  if (!env("TELEGRAM_BOT_TOKEN")) return new Response("TELEGRAM_BOT_TOKEN missing", { status: 503, headers: cors });

  // Ρύθμιση από την εφαρμογή (μόνο ο διαχειριστής): δηλώνει το webhook και κρατά το όνομα του bot.
  if (new URL(req.url).searchParams.has("setup")) {
    if (!(await isAdmin(db, req))) return new Response("Unauthorized", { status: 401, headers: cors });
    try {
      const me = await api("getMe", {});
      await api("setWebhook", {
        url: functionUrl("telegram-webhook"),
        secret_token: await webhookSecret(),
        allowed_updates: ["message"],
        drop_pending_updates: true,
      });
      await api("setMyCommands", { commands: [{ command: "stop", description: "Διακοπή μηνυμάτων / Stop messages" }] });
      await db.from("messaging_bots").upsert({ channel: "telegram", username: me.username, updated_at: new Date().toISOString() });
      return Response.json({ ok: true, username: me.username }, { headers: cors });
    } catch (e) {
      return Response.json({ ok: false, error: String((e as Error).message) }, { status: 502, headers: cors });
    }
  }

  if (!sameText(req.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "", await webhookSecret())) {
    return new Response("Unauthorized", { status: 401 });
  }
  const update = await req.json().catch(() => null);
  const msg = update?.message;
  if (!msg?.chat?.id || msg.chat.type !== "private") return new Response("ok");
  const chatId = String(msg.chat.id);
  const text: string = msg.text ?? msg.caption ?? "";
  const reply = (t: string) => api("sendMessage", { chat_id: chatId, text: t }).catch(() => {});

  try {
    const start = text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{1,64}))?/);
    if (start) {
      const { data: memberId } = start[1]
        ? await db.rpc("link_chat", { token: start[1], ch: "telegram", external: chatId })
        : { data: null };
      if (memberId) await reply(WELCOME);
      else if (!(await db.rpc("member_by_chat", { ch: "telegram", external: chatId })).data) {
        await reply(
          "Για να συνδεθείτε, ανοίξτε την εφαρμογή BioFitness > Λογαριασμός και πατήστε «Σύνδεση με Telegram».\n" +
            "To connect, open the BioFitness app > Account and tap “Connect Telegram”.",
        );
      } else await reply(WELCOME);
    } else if (/^\/stop\b/.test(text)) {
      await db.rpc("unlink_chat", { ch: "telegram", external: chatId });
      await reply("Δεν θα παίρνετε πια μηνύματα εδώ. / You will no longer get messages here.");
    } else if (text.trim()) {
      const { data: memberId } = await db.rpc("member_by_chat", { ch: "telegram", external: chatId });
      const name = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || null;
      await db.from("chat_inbound").insert({ channel: "telegram", external_id: chatId, from_name: name, member_id: memberId, body: text.slice(0, 4000) });
    }
  } catch (e) {
    console.error(e);
  }
  // Πάντα 200, αλλιώς το Telegram ξαναστέλνει το ίδιο μήνυμα
  return new Response("ok");
});
