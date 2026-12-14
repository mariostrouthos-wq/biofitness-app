import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Language of the Viva checkout page (it has no Russian: English instead). */
const VIVA_LANG: Record<string, string> = { el: "el-GR", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL", pl: "pl-PL" };

/*
 * Online πληρωμές μελών με κάρτα: Viva Wallet (Smart Checkout) ή Revolut Business (Merchant API).
 * Το μέλος διαλέγει. Ό,τι λέει ο πάροχος (επιστροφή ή webhook) ελέγχεται πάντα στο API του πριν καταχωριστεί.
 *
 * Μεταβλητές στο Vercel (κανένα κλειδί σε αρχεία):
 *   SUPABASE_SERVICE_ROLE_KEY                    για να γράφει ο server την πληρωμή χωρίς συνδεδεμένο χρήστη
 *   VIVA_CLIENT_ID, VIVA_CLIENT_SECRET            Smart Checkout credentials
 *   VIVA_SOURCE_CODE                              πηγή πληρωμών με Success/Failure URL = <app>/pay/viva
 *   VIVA_MERCHANT_ID, VIVA_API_KEY                (προαιρετικά) για το webhook της Viva
 *   VIVA_DEMO = "1"                               δοκιμές στο demo της Viva
 *   REVOLUT_SECRET_KEY                            Merchant API secret key
 *   REVOLUT_WEBHOOK_SECRET                        (προαιρετικό) για το webhook της Revolut
 *   REVOLUT_SANDBOX = "1"                         δοκιμές στο sandbox της Revolut
 */

export type Provider = "viva" | "revolut";
const env = (k: string) => process.env[k]?.trim() || "";

export const vivaOn = () => !!(env("VIVA_CLIENT_ID") && env("VIVA_CLIENT_SECRET"));
export const revolutOn = () => !!env("REVOLUT_SECRET_KEY");
export const serviceOn = () => !!env("SUPABASE_SERVICE_ROLE_KEY");
export function providers(): Provider[] {
  if (!serviceOn()) {
    console.error("payments: SUPABASE_SERVICE_ROLE_KEY is not set");
    return [];
  }
  return [vivaOn() ? "viva" : null, revolutOn() ? "revolut" : null].filter(Boolean) as Provider[];
}

/** Server-only client that bypasses RLS. Used only for the pay link and confirmations. */
export function service(): SupabaseClient {
  // A wrong key (e.g. the anon key) silently sees no rows: warn when the key is not a service key.
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  if (k.startsWith("eyJ")) {
    try {
      const role = JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
      if (role !== "service_role") console.error("payments: SUPABASE_SERVICE_ROLE_KEY has role", role, "(needs service_role)");
    } catch {}
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
}

const cents = (amount: number) => Math.round(amount * 100);

// ---------------------------------------------------------------- Viva
const V = () =>
  env("VIVA_DEMO") === "1"
    ? { acc: "https://demo-accounts.vivapayments.com", api: "https://demo-api.vivapayments.com", www: "https://demo.vivapayments.com" }
    : { acc: "https://accounts.vivapayments.com", api: "https://api.vivapayments.com", www: "https://www.vivapayments.com" };

async function vivaToken() {
  const r = await fetch(V().acc + "/connect/token", {
    method: "POST",
    headers: { authorization: "Basic " + btoa(env("VIVA_CLIENT_ID") + ":" + env("VIVA_CLIENT_SECRET")), "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error("viva token " + r.status);
  return j.access_token as string;
}

/**
 * Viva order codes are 16-digit numbers, sent as JSON numbers: above 2^53 JSON.parse would round them
 * (and the payment would never match its order), so they are read from the raw text.
 */
export function vivaNumber(raw: string, field: string) {
  return raw.match(new RegExp(`"${field}"\\s*:\\s*"?(\\d{1,32})`, "i"))?.[1] ?? "";
}

export async function vivaOrder(o: { amount: number; description: string; email?: string | null; fullName: string; ref: string; lang: string }) {
  const tok = await vivaToken();
  const r = await fetch(V().api + "/checkout/v2/orders", {
    method: "POST",
    headers: { authorization: "Bearer " + tok, "content-type": "application/json" },
    body: JSON.stringify({
      amount: cents(o.amount),
      customerTrns: o.description,
      merchantTrns: o.ref,
      sourceCode: env("VIVA_SOURCE_CODE") || "Default",
      paymentTimeout: 1800,
      customer: { email: o.email || undefined, fullName: o.fullName, requestLang: VIVA_LANG[o.lang] ?? "en-GB" },
    }),
    cache: "no-store",
  });
  const raw = await r.text().catch(() => "");
  const code = vivaNumber(raw, "orderCode");
  if (!code) throw new Error("viva order " + r.status + " " + raw.slice(0, 200));
  return { orderRef: code, url: V().www + "/web2?ref=" + code };
}

/** A Viva transaction: paid (statusId F), with its order code and amount in euros. */
export async function vivaTransaction(id: string) {
  const tok = await vivaToken();
  const r = await fetch(V().api + "/checkout/v2/transactions/" + encodeURIComponent(id), { headers: { authorization: "Bearer " + tok }, cache: "no-store" });
  if (!r.ok) return null;
  const raw = await r.text().catch(() => "");
  let j: { statusId?: string; amount?: number } | null = null;
  try { j = JSON.parse(raw); } catch {}
  if (!j) return null;
  return { paid: j.statusId === "F", orderRef: vivaNumber(raw, "orderCode"), amount: Number(j.amount) };
}

/** The key Viva asks for when a webhook URL is added (GET on the webhook). */
export async function vivaWebhookKey() {
  const r = await fetch(V().www + "/api/messages/config/token", {
    headers: { authorization: "Basic " + btoa(env("VIVA_MERCHANT_ID") + ":" + env("VIVA_API_KEY")) },
    cache: "no-store",
  });
  return r.json().catch(() => ({}));
}

// ---------------------------------------------------------------- Revolut
const R = () => (env("REVOLUT_SANDBOX") === "1" ? "https://sandbox-merchant.revolut.com" : "https://merchant.revolut.com");
async function rev(method: string, path: string, body?: unknown) {
  const r = await fetch(R() + path, {
    method,
    headers: {
      authorization: "Bearer " + env("REVOLUT_SECRET_KEY"),
      "Revolut-Api-Version": env("REVOLUT_API_VERSION") || "2025-10-16",
      "content-type": "application/json",
      accept: "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) console.error("revolut", method, path, r.status, JSON.stringify(j).slice(0, 300));
  return r.ok ? j : null;
}

export async function revolutOrder(o: { amount: number; description: string; email?: string | null; ref: string; redirectUrl: string }) {
  const j = await rev("POST", "/api/orders", {
    amount: cents(o.amount),
    currency: "EUR",
    description: o.description,
    merchant_order_data: { reference: o.ref },
    redirect_url: o.redirectUrl,
    ...(o.email ? { customer: { email: o.email } } : {}),
  });
  if (!j?.id || !j?.checkout_url) throw new Error("revolut order");
  return { orderRef: String(j.id), url: String(j.checkout_url) };
}

export async function revolutOrderState(id: string) {
  const j = await rev("GET", "/api/orders/" + encodeURIComponent(id));
  if (!j) return null;
  return { paid: j.state === "completed" && String(j.currency ?? "EUR").toUpperCase() === "EUR", amount: Number(j.amount) / 100 };
}

export async function revolutSignatureOk(raw: string, ts: string, signature: string) {
  const secret = env("REVOLUT_WEBHOOK_SECRET");
  if (!secret || !ts || Math.abs(Date.now() - Number(ts)) > 5 * 60_000) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`v1.${ts}.${raw}`)));
  const mine = "v1=" + [...mac].map((x) => x.toString(16).padStart(2, "0")).join("");
  return signature.split(",").map((s) => s.trim()).includes(mine);
}

// ---------------------------------------------------------------- confirmation (shared by return pages and webhooks)

/**
 * Checks an order with its provider and, if it is paid with the right amount, records the payment once
 * and queues a receipt message for the member. Returns the member's pay token, or null if not paid.
 */
export async function confirmOrder(provider: Provider, orderRef: string, vivaTx?: string): Promise<{ token: string; paid: boolean } | null> {
  const db = service();
  const { data: order } = await db
    .from("online_payments")
    .select("id, amount, status, payment_id, members(pay_token)")
    .eq("provider", provider)
    .eq("order_ref", orderRef)
    .maybeSingle();
  if (!order) return null;
  const token = (order.members as unknown as { pay_token: string } | null)?.pay_token ?? "";
  if (order.status === "paid") return { token, paid: true };

  let ref = "";
  if (provider === "viva") {
    if (!vivaTx) return { token, paid: false };
    const tx = await vivaTransaction(vivaTx).catch(() => null);
    if (!tx?.paid || tx.orderRef !== orderRef || Math.abs(tx.amount - Number(order.amount)) > 0.005) return { token, paid: false };
    ref = vivaTx;
  } else {
    const st = await revolutOrderState(orderRef).catch(() => null);
    if (!st?.paid || Math.abs(st.amount - Number(order.amount)) > 0.005) return { token, paid: false };
    ref = orderRef;
  }

  const { data: paymentId, error } = await db.rpc("record_online_payment", { p_id: order.id, p_ref: ref });
  if (error || !paymentId) {
    console.error("record_online_payment", error?.message);
    return { token, paid: false };
  }
  await queueReceipt(db, String(paymentId)).catch((e) => console.error("receipt", e));
  return { token, paid: true };
}

/**
 * Records card payments whose member never came back from the card page (closed the tab, slow bank, "pending").
 * Only Revolut can be asked by our order id alone; Viva needs its webhook. Safe to run often: confirmOrder checks
 * every order with Revolut and records it once.
 */
export async function settlePending(opts: { memberId?: string; payToken?: string; limit?: number } = {}) {
  if (!serviceOn() || !env("REVOLUT_SECRET_KEY")) return 0;
  const db = service();
  let memberId = opts.memberId;
  if (!memberId && opts.payToken) {
    const { data: m } = await db.from("members").select("id").eq("pay_token", opts.payToken).maybeSingle();
    if (!m) return 0;
    memberId = m.id as string;
  }
  let q = db
    .from("online_payments")
    .select("order_ref")
    .eq("provider", "revolut")
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 10);
  if (memberId) q = q.eq("member_id", memberId);
  const { data } = await q;
  let n = 0;
  for (const o of data ?? []) {
    const r = await confirmOrder("revolut", String(o.order_ref)).catch(() => null);
    if (r?.paid) n++;
  }
  return n;
}

/** Queues the receipt message (Telegram / Viber / email, as the member prefers). Once per payment, unless it is a resend. */
export async function queueReceipt(db: SupabaseClient, paymentId: string, resend = false) {
  const { data: p } = await db.from("payments").select("id, gym_id, member_id, amount, paid_on, receipt_no, members(full_name, pay_token)").eq("id", paymentId).single();
  if (!p) return null;
  const { data: gym } = await db.from("gym_settings").select("name, app_url").eq("gym_id", p.gym_id).maybeSingle();
  const name = (p.members as unknown as { full_name: string } | null)?.full_name?.split(" ")[0] ?? "";
  const amount = Number(p.amount).toFixed(2).replace(".", ",") + " €";
  const url = `${(gym?.app_url ?? "https://biofitness-app.vercel.app").replace(/\/$/, "")}/pay/${(p.members as unknown as { pay_token: string } | null)?.pay_token}/r/${p.id}`;
  const gymName = gym?.name ?? "BioFitness";
  const { data: ch } = await db.rpc("queue_member_message", {
    p_member: p.member_id,
    p_subject: `${gymName}: τιμολόγιο / απόδειξη Νο ${p.receipt_no}`,
    p_body: `Γεια σου ${name}! Λάβαμε την πληρωμή σου ${amount}. Ευχαριστούμε!\nΤιμολόγιο / Απόδειξη Νο ${p.receipt_no}: ${url}\n\nHi ${name}! We received your payment of ${amount}. Thank you!\nInvoice / Receipt No ${p.receipt_no}: ${url}`,
    p_key: resend ? null : `receipt:${p.id}`,
  });
  return ch as string | null;
}
