// Supabase Edge Function: το bot του Telegram (δωρεάν).
// Ανέβασμα: supabase functions deploy telegram-webhook --no-verify-jwt
// Secret: TELEGRAM_BOT_TOKEN (από τον @BotFather). Τίποτε άλλο: τη διεύθυνση webhook τη δηλώνει
// το κουμπί «Ρύθμιση Telegram» στη σελίδα Μηνύματα.
//
// Το μέλος πατάει «Σύνδεση με Telegram» στην εφαρμογή → ανοίγει t.me/<bot>?start=<κωδικός> → πατάει Start.
// Το Telegram στέλνει εδώ "/start <κωδικός>" και το μέλος συνδέεται (members.telegram_chat_id).
// "/stop" αποσυνδέει. Ό,τι άλλο γράψει το μέλος φαίνεται στη σελίδα Μηνύματα.
import { cors, env, functionUrl, isAdmin, sameText, serviceClient, sha256 } from "../_shared/common.ts";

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
