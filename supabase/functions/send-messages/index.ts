// Supabase Edge Function: στέλνει τα μηνύματα της ουράς (message_outbox).
// Ανέβασμα: supabase functions deploy send-messages --no-verify-jwt  (προστατεύεται με το μυστικό του pg_cron, δείτε supabase/cron.sql)
// Καλείται κάθε λίγα λεπτά από pg_cron (δείτε supabase/cron.sql).
// Κάθε κανάλι ενεργοποιείται μόλις οριστούν τα secrets του:
//   email     RESEND_API_KEY, EMAIL_FROM. Δωρεάν Resend = 100 email τη μέρα (μαζί με τους κωδικούς σύνδεσης):
//             οι μαζικές αποστολές (vars.bulk = "true") περιορίζονται σε EMAIL_BULK_DAILY (προεπιλογή 80) τη μέρα,
//             μόνο 10:00 με 20:00 ώρα Κύπρου, και τα υπόλοιπα περιμένουν την επόμενη μέρα.
//   sms       TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
//   whatsapp  WHATSAPP_TOKEN, WHATSAPP_PHONE_ID. Στέλνει τα εγκεκριμένα πρότυπα της Meta (WA_TEMPLATES πιο κάτω)
//             ανάλογα με την αφορμή του κανόνα. Προαιρετικά WHATSAPP_LANG (προεπιλογή "en", η γλώσσα των προτύπων).
//   viber     VIBER_TOKEN (Viber bot, 100 €/μήνα + χρέωση ανά μήνυμα από τη Viber· το μέλος συνδέεται από /me, δείτε viber-webhook)
//   telegram  TELEGRAM_BOT_TOKEN (δωρεάν· το μέλος συνδέεται από /me και πατάει Start, δείτε telegram-webhook)
//   push      Ειδοποιήσεις της εφαρμογής BioZeus. iPhone: APNS_KEY_P8 (το περιεχόμενο του αρχείου .p8), APNS_KEY_ID,
//             APNS_TEAM_ID, APNS_BUNDLE_ID (προεπιλογή com.biozeusfitness.app), APNS_SANDBOX=true μόνο για Xcode builds.
//             Android: FCM_SERVICE_ACCOUNT (το JSON του service account του Firebase). Το πολύ PUSH_WEEKLY (προεπιλογή 3)
//             την εβδομάδα ανά άτομο· οι σημαντικές (vars.important = "true", π.χ. «ελευθερώθηκε θέση») δεν μετράνε.
//             Αν το push δεν γίνεται (χωρίς συσκευή, χωρίς ρύθμιση, πάνω από το όριο) το μήνυμα πάει με email.
import { createClient } from "npm:@supabase/supabase-js@2";

type Msg = {
  id: string;
  member_id: string | null;
  channel: "email" | "sms" | "whatsapp" | "viber" | "telegram" | "push";
  recipient: string | null;
  subject: string | null;
  body: string;
  attempts: number;
  vars: Record<string, string> | null;
  message_rules: { trigger: string } | null;
};

const NICOSIA = "Europe/Nicosia";
/** Hour (0-23) and the start of today, in Cyprus time. */
function nicosiaNow() {
  const now = new Date();
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: NICOSIA, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(now).map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour) % 24;
  const sinceMidnightMs = ((hour * 60 + Number(parts.minute)) * 60 + Number(parts.second)) * 1000;
  return { hour, dayStart: new Date(now.getTime() - sinceMidnightMs - now.getMilliseconds()) };
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Εγκεκριμένα πρότυπα WhatsApp (WhatsApp Manager > Πρότυπα μηνυμάτων) ανά αφορμή κανόνα,
// με τις τιμές που μπαίνουν στα {{1}}, {{2}} με τη σειρά.
const WA_TEMPLATES: Record<string, { name: string; params: string[] }> = {
  membership_expiring: { name: "biofitness_expiry", params: ["first_name", "end_date"] },
  balance_due: { name: "biofitness_balance", params: ["first_name", "balance"] },
  birthday: { name: "biofitness_birthday", params: ["first_name"] },
};

/** WhatsApp number: digits with country code; Cyprus (+357) when none. */
const waNumber = (phone: string) => {
  let s = phone.replace(/[^\d+]/g, "");
  if (s.startsWith("+")) s = s.slice(1);
  else if (s.startsWith("00")) s = s.slice(2);
  else if (/^[29]\d{7}$/.test(s)) s = "357" + s;
  return s.replace(/\D/g, "");
};

class NotConfigured extends Error {}
/** Push could not go out (no device, not set up, weekly limit): the message is sent by email instead. */
class PushFallback extends Error {}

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
    need("WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID");
    const send = async (payload: Record<string, unknown>) =>
      ok(await fetch(`https://graph.facebook.com/v23.0/${env("WHATSAPP_PHONE_ID")}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: waNumber(m.recipient!), ...payload }),
      }));
    // Free text only reaches a member who wrote to us in the last 24 hours (e.g. a staff reply or a test).
    if (String(m.vars?.wa_text) === "true") return await send({ type: "text", text: { body: m.body } });
    const trigger = m.message_rules?.trigger ?? "";
    // A message can name its own template (e.g. a test with Meta's "hello_world"); otherwise the rule's trigger decides.
    const tpl = m.vars?.wa_template ? { name: m.vars.wa_template, params: [] as string[] } : WA_TEMPLATES[trigger];
    if (!tpl) throw new NotConfigured(`Δεν υπάρχει εγκεκριμένο πρότυπο WhatsApp για αυτή την αφορμή (${trigger || "χωρίς κανόνα"})`);
    // Template parameters can't hold new lines, tabs or more than 4 spaces in a row
    const text = (k: string) => String(m.vars?.[k] ?? "").replace(/\s+/g, " ").trim() || "-";
    await send({
      type: "template",
      template: {
        name: tpl.name,
        language: { code: m.vars?.wa_lang || env("WHATSAPP_LANG") || "en" },
        ...(tpl.params.length
          ? { components: [{ type: "body", parameters: tpl.params.map((k) => ({ type: "text", text: text(k) })) }] }
          : {}),
      },
    });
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
  async push(m) {
    // recipient = the member's account; every device of that account gets it
    const { data: tokens } = await db().from("push_tokens").select("token, platform").eq("profile_id", m.recipient!);
    if (!tokens?.length) throw new PushFallback("Καμία συσκευή με ειδοποιήσεις");
    if (String(m.vars?.important) !== "true") {
      const weekly = Number(env("PUSH_WEEKLY") || 3);
      const { count } = await db().from("message_outbox").select("id", { count: "exact", head: true })
        .eq("channel", "push").eq("recipient", m.recipient!).eq("status", "sent")
        .or("vars->>important.is.null,vars->>important.neq.true")
        .gte("sent_at", new Date(Date.now() - 7 * 864e5).toISOString());
      if ((count ?? 0) >= weekly) throw new PushFallback(`Όριο ${weekly} ειδοποιήσεων την εβδομάδα`);
    }
    const title = m.subject ?? "BioZeus";
    const data = { url: m.vars?.url || "/me" };
    let delivered = 0;
    let lastError = "";
    for (const t of tokens) {
      try {
        const r = t.platform === "ios" ? await apns(t.token, title, m.body, data) : await fcm(t.token, title, m.body, data);
        if (r === "gone") await db().from("push_tokens").delete().eq("token", t.token);
        else delivered++;
      } catch (e) {
        if (e instanceof NotConfigured) { lastError = e.message; continue; }
        throw e;
      }
    }
    if (!delivered) throw new PushFallback(lastError || "Οι συσκευές δεν δέχονται πια ειδοποιήσεις");
  },
};

// ---- Push: APNs (iPhone) and FCM (Android) ----

const makeDb = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
let _db: ReturnType<typeof makeDb> | null = null;
const db = () => (_db ??= makeDb());

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const pemBytes = (pem: string) =>
  Uint8Array.from(atob(pem.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));

async function signJwt(header: object, claims: object, key: CryptoKey, alg: AlgorithmIdentifier | EcdsaParams) {
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const sig = await crypto.subtle.sign(alg, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64url(sig)}`;
}

// Apple accepts the same token for up to an hour (and refuses a new one more often than every 20 minutes)
let apnsJwt: { token: string; at: number } | null = null;
async function apnsToken() {
  need("APNS_KEY_P8", "APNS_KEY_ID", "APNS_TEAM_ID");
  if (apnsJwt && Date.now() - apnsJwt.at < 40 * 60e3) return apnsJwt.token;
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(env("APNS_KEY_P8")), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const iat = Math.floor(Date.now() / 1000);
  const token = await signJwt({ alg: "ES256", kid: env("APNS_KEY_ID") }, { iss: env("APNS_TEAM_ID"), iat }, key, { name: "ECDSA", hash: "SHA-256" });
  apnsJwt = { token, at: Date.now() };
  return token;
}

/** Sends one notification to an iPhone. "gone" = the app was removed or the token is no longer valid. */
async function apns(token: string, title: string, body: string, data: Record<string, string>): Promise<"ok" | "gone"> {
  const host = env("APNS_SANDBOX") === "true" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
  const res = await fetch(`https://${host}/3/device/${token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${await apnsToken()}`,
      "apns-topic": env("APNS_BUNDLE_ID") || "com.biozeusfitness.app",
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    },
    body: JSON.stringify({ aps: { alert: { title, body }, sound: "default" }, ...data }),
  });
  if (res.ok) return "ok";
  const text = await res.text();
  if (res.status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(text)) return "gone";
  throw new Error(`APNs ${res.status} ${text}`);
}

let fcmAccess: { token: string; until: number; project: string } | null = null;
async function fcmToken() {
  need("FCM_SERVICE_ACCOUNT");
  if (fcmAccess && Date.now() < fcmAccess.until) return fcmAccess;
  const sa = JSON.parse(env("FCM_SERVICE_ACCOUNT")) as { client_email: string; private_key: string; project_id: string };
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const iat = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({ alg: "RS256", typ: "JWT" }, {
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600,
  }, key, { name: "RSASSA-PKCS1-v1_5" });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  await ok(res);
  const json = await res.json();
  fcmAccess = { token: json.access_token, until: Date.now() + 50 * 60e3, project: sa.project_id };
  return fcmAccess;
}

/** Sends one notification to an Android phone through Firebase Cloud Messaging. */
async function fcm(token: string, title: string, body: string, data: Record<string, string>): Promise<"ok" | "gone"> {
  const a = await fcmToken();
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: { title, body }, data } }),
  });
  if (res.ok) return "ok";
  const text = await res.text();
  if (res.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(text)) return "gone";
  throw new Error(`FCM ${res.status} ${text}`);
}

/** Moves a push message to the member's email (the same text), or skips it when there is no email. */
async function pushToEmail(m: Msg, reason: string) {
  const { data: mem } = m.member_id
    ? await db().from("members").select("email").eq("id", m.member_id).maybeSingle()
    : { data: null };
  const email = (mem as { email: string | null } | null)?.email;
  if (!email) return false;
  await db().from("message_outbox")
    .update({ channel: "email", recipient: email, status: "pending", error: `push → email: ${reason}`.slice(0, 500) })
    .eq("id", m.id);
  return true;
}

Deno.serve(async (req) => {
  const db = makeDb();
  _db = db;

  // Only pg_cron may call this: it sends the secret the database keeps in private.settings
  // (or CRON_SECRET, if one is set as a function secret).
  const given = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const allowed = given !== "" && (given === env("CRON_SECRET") ||
    (await db.rpc("cron_secret_ok", { secret: given })).data === true);
  if (!allowed) return new Response("Unauthorized", { status: 401 });
  const { data: batch, error } = await db
    .from("message_outbox")
    .select("id, member_id, channel, recipient, subject, body, attempts, vars, message_rules(trigger)")
    .eq("status", "pending")
    .or(`not_before.is.null,not_before.lte.${new Date().toISOString()}`)
    .order("not_before", { ascending: true, nullsFirst: true })
    .order("created_at")
    .limit(50);
  if (error) return new Response(error.message, { status: 500 });

  const result = { sent: 0, failed: 0, skipped: 0, waiting: 0 };
  // Bulk email: daily cap and daytime window (Cyprus time)
  const { hour, dayStart } = nicosiaNow();
  const bulkDaily = Number(env("EMAIL_BULK_DAILY") || 80);
  let bulkLeft = 0;
  if ((batch ?? []).some((m) => m.channel === "email" && String((m.vars as Msg["vars"])?.bulk) === "true")) {
    const { count } = await db.from("message_outbox").select("id", { count: "exact", head: true })
      .eq("channel", "email").eq("status", "sent").eq("vars->>bulk", "true").gte("sent_at", dayStart.toISOString());
    bulkLeft = hour >= 10 && hour < 20 ? Math.max(0, bulkDaily - (count ?? 0)) : 0;
  }
  for (const m of (batch ?? []) as unknown as Msg[]) {
    const bulk = m.channel === "email" && String(m.vars?.bulk) === "true";
    if (bulk) {
      if (bulkLeft <= 0) { result.waiting++; continue; } // stays pending for later / tomorrow
      bulkLeft--;
      await sleep(600); // Resend allows 2 requests a second
    }
    try {
      await senders[m.channel](m);
      await db.from("message_outbox").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", m.id);
      result.sent++;
    } catch (e) {
      if (e instanceof PushFallback || (m.channel === "push" && e instanceof NotConfigured)) {
        if (await pushToEmail(m, (e as Error).message)) { result.waiting++; continue; }
      }
      const notConfigured = e instanceof PushFallback || e instanceof NotConfigured;
      const attempts = m.attempts + 1;
      const status = notConfigured ? "skipped" : attempts >= 3 ? "failed" : "pending";
      await db.from("message_outbox").update({ status, attempts, error: String((e as Error).message).slice(0, 500) }).eq("id", m.id);
      if (notConfigured) result.skipped++;
      else result.failed++;
    }
  }
  return Response.json(result);
});
