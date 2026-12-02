// Supabase Edge Function: στέλνει τα μηνύματα της ουράς (message_outbox).
// Ανέβασμα: supabase functions deploy send-messages --no-verify-jwt  (προστατεύεται με CRON_SECRET)
// Καλείται κάθε λίγα λεπτά από pg_cron (δείτε supabase/cron.sql).
// Κάθε κανάλι ενεργοποιείται μόλις οριστούν τα secrets του:
//   email     RESEND_API_KEY, EMAIL_FROM
//   sms       TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
//   whatsapp  WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE (εγκεκριμένο πρότυπο με μία παράμετρο {{1}})
//   viber     VIBER_TOKEN (Viber bot, ο πελάτης πρέπει να έχει κάνει subscribe)
//   telegram  TELEGRAM_BOT_TOKEN (ο πελάτης πρέπει να έχει πατήσει Start)
import { createClient } from "npm:@supabase/supabase-js@2";

type Msg = {
  id: string;
  channel: "email" | "sms" | "whatsapp" | "viber" | "telegram" | "push";
  recipient: string | null;
  subject: string | null;
  body: string;
  attempts: number;
};

class NotConfigured extends Error {}

const env = (k: string) => Deno.env.get(k) ?? "";
const need = (...keys: string[]) => {
  const missing = keys.filter((k) => !env(k));
  if (missing.length) throw new NotConfigured(`Το κανάλι δεν έχει ρυθμιστεί (${missing.join(", ")})`);
};

async function ok(res: Response) {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
}

const senders: Record<Msg["channel"], (m: Msg) => Promise<void>> = {
  async email(m) {
    need("RESEND_API_KEY", "EMAIL_FROM");
    await ok(await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env("EMAIL_FROM"), to: m.recipient, subject: m.subject ?? "BioFitness", text: m.body }),
    }));
  },
  async sms(m) {
    need("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM");
    const sid = env("TWILIO_ACCOUNT_SID");
    await ok(await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: "Basic " + btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`) },
      body: new URLSearchParams({ From: env("TWILIO_FROM"), To: m.recipient!, Body: m.body }),
    }));
  },
  async whatsapp(m) {
    need("WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_TEMPLATE");
    await ok(await fetch(`https://graph.facebook.com/v21.0/${env("WHATSAPP_PHONE_ID")}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: m.recipient!.replace(/[^\d]/g, ""),
        type: "template",
        template: {
          name: env("WHATSAPP_TEMPLATE"),
          language: { code: "el" },
          components: [{ type: "body", parameters: [{ type: "text", text: m.body }] }],
        },
      }),
    }));
  },
  async viber(m) {
    need("VIBER_TOKEN");
    const res = await fetch("https://chatapi.viber.com/pa/send_message", {
      method: "POST",
      headers: { "X-Viber-Auth-Token": env("VIBER_TOKEN"), "Content-Type": "application/json" },
      body: JSON.stringify({ receiver: m.recipient, type: "text", sender: { name: "BioFitness" }, text: m.body }),
    });
    await ok(res);
    const json = await res.json();
    if (json.status !== 0) throw new Error(`Viber: ${json.status_message}`);
  },
  async telegram(m) {
    need("TELEGRAM_BOT_TOKEN");
    await ok(await fetch(`https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: m.recipient, text: m.body }),
    }));
  },
  async push() {
    throw new NotConfigured("Οι ειδοποιήσεις push έρχονται με την εφαρμογή κινητού");
  },
};

Deno.serve(async (req) => {
  if (req.headers.get("Authorization") !== `Bearer ${env("CRON_SECRET")}` || !env("CRON_SECRET")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: batch, error } = await db
    .from("message_outbox")
    .select("id, channel, recipient, subject, body, attempts")
    .eq("status", "pending")
    .order("created_at")
    .limit(50);
  if (error) return new Response(error.message, { status: 500 });

  const result = { sent: 0, failed: 0, skipped: 0 };
  for (const m of (batch ?? []) as Msg[]) {
    try {
      await senders[m.channel](m);
      await db.from("message_outbox").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", m.id);
      result.sent++;
    } catch (e) {
      const notConfigured = e instanceof NotConfigured;
      const attempts = m.attempts + 1;
      const status = notConfigured ? "skipped" : attempts >= 3 ? "failed" : "pending";
      await db.from("message_outbox").update({ status, attempts, error: String((e as Error).message).slice(0, 500) }).eq("id", m.id);
      if (notConfigured) result.skipped++;
      else result.failed++;
    }
  }
  return Response.json(result);
});
