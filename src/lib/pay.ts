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

/**
 * A gym's payment keys. Each gym enters its own on /gym (table gym_payment_keys, read only here, by the server),
 * so members pay into their own gym's account. BioFitness (the default gym) falls back to the Vercel variables.
 */
export type Keys = {
  gymId: string | null;
  vivaId: string;
  vivaSecret: string;
  vivaSource: string;
  vivaMerchant: string;
  vivaApiKey: string;
  revolut: string;
  revolutHook: string;
};
export const NO_KEYS: Keys = { gymId: null, vivaId: "", vivaSecret: "", vivaSource: "", vivaMerchant: "", vivaApiKey: "", revolut: "", revolutHook: "" };

/** The platform's own keys (Vercel): BioFitness's members, and the gyms' platform subscription. */
export const platformKeys = (gymId: string | null = null): Keys => ({
  gymId,
  vivaId: env("VIVA_CLIENT_ID"),
  vivaSecret: env("VIVA_CLIENT_SECRET"),
  vivaSource: env("VIVA_SOURCE_CODE"),
  vivaMerchant: env("VIVA_MERCHANT_ID"),
  vivaApiKey: env("VIVA_API_KEY"),
  revolut: env("REVOLUT_SECRET_KEY"),
  revolutHook: env("REVOLUT_WEBHOOK_SECRET"),
});

/** The keys members of this gym pay with. A gym without its own keys has no online payment (except BioFitness). */
export async function gymKeys(gymId: string | null | undefined): Promise<Keys> {
  if (!gymId) return platformKeys(); // before the multi-gym SQL: BioFitness only
  if (!serviceOn()) return { ...NO_KEYS, gymId };
  const db = service();
  const [{ data: k }, { data: g }] = await Promise.all([
    db.from("gym_payment_keys").select("*").eq("gym_id", gymId).maybeSingle(),
    db.from("gyms").select("is_default").eq("id", gymId).maybeSingle(),
  ]);
  const own: Keys = {
    gymId,
    vivaId: k?.viva_client_id ?? "",
    vivaSecret: k?.viva_client_secret ?? "",
    vivaSource: k?.viva_source_code ?? "",
    vivaMerchant: k?.viva_merchant_id ?? "",
    vivaApiKey: k?.viva_api_key ?? "",
    revolut: k?.revolut_secret_key ?? "",
    revolutHook: k?.revolut_webhook_secret ?? "",
  };
  const hasOwn = !!(own.vivaId || own.revolut);
  if (hasOwn) return own;
  // The default gym (BioFitness) uses the Vercel keys until it enters its own.
  return g?.is_default ? platformKeys(gymId) : own;
}

export const vivaOn = (k: Keys) => !!(k.vivaId && k.vivaSecret);
export const revolutOn = (k: Keys) => !!k.revolut;
export const serviceOn = () => !!env("SUPABASE_SERVICE_ROLE_KEY");
export function providers(k: Keys): Provider[] {
  if (!serviceOn()) {
    console.error("payments: SUPABASE_SERVICE_ROLE_KEY is not set");
    return [];
  }
  return [vivaOn(k) ? "viva" : null, revolutOn(k) ? "revolut" : null].filter(Boolean) as Provider[];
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

async function vivaToken(k: Keys) {
  const r = await fetch(V().acc + "/connect/token", {
    method: "POST",
    headers: { authorization: "Basic " + btoa(k.vivaId + ":" + k.vivaSecret), "content-type": "application/x-www-form-urlencoded" },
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

export async function vivaOrder(k: Keys, o: { amount: number; description: string; email?: string | null; fullName: string; ref: string; lang: string; recurring?: boolean }) {
  const tok = await vivaToken(k);
  const r = await fetch(V().api + "/checkout/v2/orders", {
    method: "POST",
    headers: { authorization: "Bearer " + tok, "content-type": "application/json" },
    body: JSON.stringify({
      amount: cents(o.amount),
      customerTrns: o.description,
      merchantTrns: o.ref,
      sourceCode: k.vivaSource || "Default",
      paymentTimeout: 1800,
      ...(o.recurring ? { allowRecurring: true } : {}),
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
export async function vivaTransaction(k: Keys, id: string) {
  const tok = await vivaToken(k);
  const r = await fetch(V().api + "/checkout/v2/transactions/" + encodeURIComponent(id), { headers: { authorization: "Bearer " + tok }, cache: "no-store" });
  if (!r.ok) return null;
  const raw = await r.text().catch(() => "");
  let j: { statusId?: string; amount?: number } | null = null;
  try { j = JSON.parse(raw); } catch {}
  if (!j) return null;
  return { paid: j.statusId === "F", orderRef: vivaNumber(raw, "orderCode"), amount: Number(j.amount) };
}

/** The key Viva asks for when a webhook URL is added (GET on the webhook). */
/** Automatic monthly charge needs the Viva merchant id + API key (Basic auth) and "Allow recurring payments" in Viva. */
export const canRecur = (k: Keys) => vivaOn(k) && !!(k.vivaMerchant && k.vivaApiKey);

/**
 * Charges the card of an earlier payment again, without the customer (Viva "recurring payment").
 * The first payment must have been made with allowRecurring, with the customer present (their consent).
 */
export async function vivaRecurringCharge(k: Keys, initialTx: string, o: { amount: number; description: string; ref: string }) {
  const r = await fetch(V().www + "/api/transactions/" + encodeURIComponent(initialTx), {
    method: "POST",
    headers: { authorization: "Basic " + btoa(k.vivaMerchant + ":" + k.vivaApiKey), "content-type": "application/json" },
    body: JSON.stringify({ amount: cents(o.amount), customerTrns: o.description, merchantTrns: o.ref, sourceCode: k.vivaSource || "Default", currencyCode: "978" }),
    cache: "no-store",
  });
  const raw = await r.text().catch(() => "");
  let j: { Success?: boolean; StatusId?: string; TransactionId?: string; ErrorText?: string; Amount?: number } = {};
  try { j = JSON.parse(raw); } catch {}
  const ok = r.ok && j.Success !== false && j.StatusId === "F" && !!j.TransactionId && Math.abs(Number(j.Amount) - o.amount) <= 0.005;
  return { ok, tx: j.TransactionId ?? "", error: ok ? "" : (j.ErrorText || `Viva ${r.status} ${j.StatusId ?? ""}`).slice(0, 200) };
}

export async function vivaWebhookKey(k: Keys) {
  const r = await fetch(V().www + "/api/messages/config/token", {
    headers: { authorization: "Basic " + btoa(k.vivaMerchant + ":" + k.vivaApiKey) },
    cache: "no-store",
  });
  return r.json().catch(() => ({}));
}

// ---------------------------------------------------------------- Revolut
const R = () => (env("REVOLUT_SANDBOX") === "1" ? "https://sandbox-merchant.revolut.com" : "https://merchant.revolut.com");
async function rev(k: Keys, method: string, path: string, body?: unknown) {
  const r = await fetch(R() + path, {
    method,
    headers: {
      authorization: "Bearer " + k.revolut,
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

export async function revolutOrder(k: Keys, o: { amount: number; description: string; email?: string | null; ref: string; redirectUrl: string }) {
  const j = await rev(k, "POST", "/api/orders", {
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

export async function revolutOrderState(k: Keys, id: string) {
  const j = await rev(k, "GET", "/api/orders/" + encodeURIComponent(id));
  if (!j) return null;
  return { paid: j.state === "completed" && String(j.currency ?? "EUR").toUpperCase() === "EUR", amount: Number(j.amount) / 100 };
}

export async function revolutSignatureOk(k: Keys, raw: string, ts: string, signature: string) {
  const secret = k.revolutHook;
  if (!secret || !ts || Math.abs(Date.now() - Number(ts)) > 5 * 60_000) return false;
  const hk = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", hk, new TextEncoder().encode(`v1.${ts}.${raw}`)));
  const mine = "v1=" + [...mac].map((x) => x.toString(16).padStart(2, "0")).join("");
  return signature.split(",").map((s) => s.trim()).includes(mine);
}

// ---------------------------------------------------------------- confirmation (shared by return pages and webhooks)

/** Asks the provider whether an order is paid with this amount. Returns the reference to keep, or "" if not paid. */
async function providerPaid(k: Keys, provider: Provider, orderRef: string, amount: number, vivaTx?: string) {
  if (provider === "viva") {
    if (!vivaTx || !vivaOn(k)) return "";
    const tx = await vivaTransaction(k, vivaTx).catch(() => null);
    return tx?.paid && tx.orderRef === orderRef && Math.abs(tx.amount - amount) <= 0.005 ? vivaTx : "";
  }
  if (!revolutOn(k)) return "";
  const st = await revolutOrderState(k, orderRef).catch(() => null);
  return st?.paid && Math.abs(st.amount - amount) <= 0.005 ? orderRef : "";
}

/**
 * Checks an order with its provider and, if it is paid with the right amount, records the payment once
 * and queues a receipt message for the member. Returns the member's pay token, or null if there is no such order.
 * The keys are always the ones of the order's gym. Orders of a gym's platform subscription are handled here too.
 */
export async function confirmOrder(provider: Provider, orderRef: string, vivaTx?: string, gymId?: string | null): Promise<{ token: string; paid: boolean; platform?: boolean } | null> {
  const db = service();
  let q = db.from("online_payments").select("id, amount, status, payment_id, gym_id, member_id, package_id, membership_id, auto_renew, members(pay_token)").eq("provider", provider).eq("order_ref", orderRef);
  if (gymId) q = q.eq("gym_id", gymId);
  const { data: order } = await q.maybeSingle();
  if (!order) return confirmPlatformOrder(provider, orderRef, vivaTx);
  const token = (order.members as unknown as { pay_token: string } | null)?.pay_token ?? "";
  if (order.status === "paid") return { token, paid: true };

  const ref = await providerPaid(await gymKeys(order.gym_id as string | null), provider, orderRef, Number(order.amount), vivaTx);
  if (!ref) return { token, paid: false };

  const { data: paymentId, error } = await db.rpc("record_online_payment", { p_id: order.id, p_ref: ref });
  if (error || !paymentId) {
    console.error("record_online_payment", error?.message);
    return { token, paid: false };
  }
  await queueReceipt(db, String(paymentId)).catch((e) => console.error("receipt", e));
  if (order.auto_renew && provider === "viva") await startMemberRenewal(db, String(order.id), ref).catch((e) => console.error("auto renew start", e));
  return { token, paid: true };
}

/** A gym paying its platform subscription (into the platform's own account, so with the Vercel keys). */
async function confirmPlatformOrder(provider: Provider, orderRef: string, vivaTx?: string) {
  const db = service();
  const { data: p, error } = await db.from("platform_payments").select("id, amount, status, gym_id, months, auto_renew").eq("provider", provider).eq("order_ref", orderRef).maybeSingle();
  if (error || !p) return null;
  if (p.status === "paid") return { token: "", paid: true, platform: true };
  const ref = await providerPaid(platformKeys(), provider, orderRef, Number(p.amount), vivaTx);
  if (!ref) return { token: "", paid: false, platform: true };
  const { error: e2 } = await db.rpc("record_platform_payment", { p_id: p.id });
  if (e2) console.error("record_platform_payment", e2.message);
  if (!e2 && p.auto_renew && provider === "viva") await startPlatformRenewal(db, p as { gym_id: string; months: number; amount: number }, ref).catch((e) => console.error("auto renew start", e));
  return { token: "", paid: !e2, platform: true };
}

/**
 * Records card payments whose payer never came back from the card page (closed the tab, slow bank, "pending").
 * Only Revolut can be asked by our order id alone; Viva needs its webhook. Safe to run often: confirmOrder checks
 * every order with Revolut (with the keys of the order's gym) and records it once.
 */
export async function settlePending(opts: { memberId?: string; payToken?: string; gymId?: string | null; limit?: number } = {}) {
  if (!serviceOn()) return 0;
  const db = service();
  let memberId = opts.memberId;
  if (!memberId && opts.payToken) {
    const { data: m } = await db.from("members").select("id").eq("pay_token", opts.payToken).maybeSingle();
    if (!m) return 0;
    memberId = m.id as string;
  }
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  let q = db
    .from("online_payments")
    .select("order_ref, gym_id")
    .eq("provider", "revolut")
    .eq("status", "pending")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 10);
  if (memberId) q = q.eq("member_id", memberId);
  if (opts.gymId) q = q.eq("gym_id", opts.gymId);
  const { data } = await q;
  let n = 0;
  for (const o of data ?? []) {
    const r = await confirmOrder("revolut", String(o.order_ref), undefined, o.gym_id as string | null).catch(() => null);
    if (r?.paid) n++;
  }
  if (!memberId) {
    let pq = db.from("platform_payments").select("order_ref").eq("provider", "revolut").eq("status", "pending").gte("created_at", since).limit(opts.limit ?? 10);
    if (opts.gymId) pq = pq.eq("gym_id", opts.gymId);
    const { data: pp } = await pq;
    for (const o of pp ?? []) {
      const r = await confirmPlatformOrder("revolut", String(o.order_ref)).catch(() => null);
      if (r?.paid) n++;
    }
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


// ---------------------------------------------------------------- Automatic renewal (Viva recurring)
/** After the first (consenting) payment of a membership bought with "renew automatically": remember the card. */
async function startMemberRenewal(db: SupabaseClient, onlinePaymentId: string, tx: string) {
  const { data: o } = await db.from("online_payments").select("member_id, package_id, membership_id, gym_id, amount").eq("id", onlinePaymentId).single();
  if (!o?.package_id || !o.membership_id) return;
  const { data: ms } = await db.from("memberships").select("ends_on").eq("id", o.membership_id).single();
  if (!ms?.ends_on) return;
  await db.from("auto_renewals").update({ active: false, cancelled_at: new Date().toISOString() }).eq("member_id", o.member_id).eq("kind", "member").eq("active", true);
  const { error } = await db.from("auto_renewals").insert({
    gym_id: o.gym_id, kind: "member", member_id: o.member_id, package_id: o.package_id, amount: o.amount, initial_tx: tx, next_charge_on: ms.ends_on,
  });
  if (error) console.error("auto_renewals insert", error.message);
}

async function startPlatformRenewal(db: SupabaseClient, p: { gym_id: string; months: number; amount: number }, tx: string) {
  const { data: g } = await db.from("gyms").select("paid_until").eq("id", p.gym_id).single();
  if (!g?.paid_until) return;
  await db.from("auto_renewals").update({ active: false, cancelled_at: new Date().toISOString() }).eq("gym_id", p.gym_id).eq("kind", "platform").eq("active", true);
  const { error } = await db.from("auto_renewals").insert({
    gym_id: p.gym_id, kind: "platform", months: p.months, amount: p.amount, initial_tx: tx, next_charge_on: g.paid_until,
  });
  if (error) console.error("auto_renewals insert", error.message);
}

const RETRY_DAYS = 2;
const MAX_FAILS = 3;

/**
 * Daily cron: charges every automatic renewal that is due. Each renewal is claimed first (last_attempt_at),
 * so two runs at the same time never charge twice. On failure: retry after 2 days, at most 3 times, and a
 * message to the member (or the gym's email) with the pay link.
 */
export async function chargeDueRenewals(limit = 50) {
  if (!serviceOn()) return { charged: 0, failed: 0 };
  const db = service();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date());
  const { data: due } = await db.from("auto_renewals").select("*").eq("active", true).lte("next_charge_on", today).order("next_charge_on").limit(limit);
  let charged = 0;
  let failed = 0;
  for (const r of due ?? []) {
    const wait = r.fails > 0 ? RETRY_DAYS * 86_400_000 : 20 * 3_600_000;
    const before = new Date(Date.now() - wait).toISOString();
    const { data: claimed } = await db
      .from("auto_renewals")
      .update({ last_attempt_at: new Date().toISOString() })
      .eq("id", r.id)
      .eq("active", true)
      .or(`last_attempt_at.is.null,last_attempt_at.lt.${before}`)
      .select("id");
    if (!claimed?.length) continue;
    const ok = r.kind === "member" ? await chargeMember(db, r) : await chargePlatform(db, r);
    if (ok === true) charged++;
    else failed++;
  }
  return { charged, failed };
}

type Renewal = { id: string; gym_id: string; member_id: string | null; package_id: string | null; months: number; amount: number | string; initial_tx: string; fails: number };

async function renewalFailed(db: SupabaseClient, r: Renewal, error: string, notify: (stop: boolean) => Promise<void>) {
  const fails = r.fails + 1;
  const stop = fails >= MAX_FAILS;
  await db.from("auto_renewals").update({ fails, last_error: error, ...(stop ? { active: false, cancelled_at: new Date().toISOString() } : {}) }).eq("id", r.id);
  await notify(stop).catch((e) => console.error("renewal notify", e));
  return false;
}

async function chargeMember(db: SupabaseClient, r: Renewal) {
  const k = await gymKeys(r.gym_id);
  const [{ data: m }, { data: pkg }, { data: gym }] = await Promise.all([
    db.from("members").select("id, full_name, status, pay_token").eq("id", r.member_id!).single(),
    db.from("packages").select("id, name, price, active, duration_days").eq("id", r.package_id ?? "").maybeSingle(),
    db.from("gym_settings").select("app_url").eq("gym_id", r.gym_id).maybeSingle(),
  ]);
  const payLink = `${(gym?.app_url ?? "https://biofitness-app.vercel.app").replace(/\/$/, "")}/pay/${m?.pay_token ?? ""}`;
  const notify = (stop: boolean) => async () => {
    await db.rpc("queue_member_message", {
      p_member: r.member_id,
      p_subject: "Η αυτόματη πληρωμή δεν έγινε",
      p_body: stop
        ? `Γεια ${m?.full_name?.split(" ")[0] ?? ""}! Δεν μπορέσαμε να χρεώσουμε την κάρτα σου για την ανανέωση της συνδρομής, οπότε η αυτόματη ανανέωση σταμάτησε. Μπορείς να πληρώσεις εδώ: ${payLink}`
        : `Γεια ${m?.full_name?.split(" ")[0] ?? ""}! Δεν μπορέσαμε να χρεώσουμε την κάρτα σου για την ανανέωση της συνδρομής. Θα ξαναδοκιμάσουμε σε 2 μέρες, ή πλήρωσε εδώ: ${payLink}`,
      p_key: `renew-fail:${r.id}:${new Date().toISOString().slice(0, 10)}`,
    });
  };
  // Member left, package gone or price changed: stop, never charge something they did not agree to.
  if (!m || m.status !== "active" || !pkg || !pkg.active || Math.abs(Number(pkg.price) - Number(r.amount)) > 0.005 || !canRecur(k)) {
    await db.from("auto_renewals").update({ active: false, cancelled_at: new Date().toISOString(), last_error: "stopped: member, package, price or keys changed" }).eq("id", r.id);
    return false;
  }
  const id = crypto.randomUUID();
  const amount = Number(r.amount);
  const { error: insErr } = await db.from("online_payments").insert({
    id, member_id: m.id, package_id: pkg.id, amount, provider: "viva", order_ref: `rec:${id}`, auto_renew: true, gym_id: r.gym_id,
  });
  if (insErr) return renewalFailed(db, r, insErr.message, (s) => notify(s)());
  const res = await vivaRecurringCharge(k, r.initial_tx, { amount, description: `${pkg.name} · ${m.full_name}`, ref: `bf:${id}` }).catch((e) => ({ ok: false, tx: "", error: String(e).slice(0, 200) }));
  if (!res.ok) {
    await db.from("online_payments").update({ status: "failed" }).eq("id", id);
    return renewalFailed(db, r, res.error, (s) => notify(s)());
  }
  await db.from("online_payments").update({ order_ref: `rec:${res.tx}` }).eq("id", id);
  const { data: paymentId, error } = await db.rpc("record_online_payment", { p_id: id, p_ref: res.tx });
  if (error || !paymentId) {
    // The card WAS charged: keep the renewal waiting (no retry) and leave a trace for the staff.
    console.error("renewal record", r.id, res.tx, error?.message);
    await db.from("auto_renewals").update({ last_error: `charged ${res.tx} but not recorded: ${error?.message ?? ""}`.slice(0, 200), next_charge_on: "2999-12-31" }).eq("id", r.id);
    return false;
  }
  await queueReceipt(db, String(paymentId)).catch((e) => console.error("receipt", e));
  const { data: o } = await db.from("online_payments").select("membership_id").eq("id", id).single();
  const { data: ms } = await db.from("memberships").select("ends_on").eq("id", o?.membership_id ?? "").maybeSingle();
  await db.from("auto_renewals").update({
    fails: 0, last_error: null, last_charge_at: new Date().toISOString(),
    ...(ms?.ends_on ? { next_charge_on: ms.ends_on } : { active: false, cancelled_at: new Date().toISOString() }),
  }).eq("id", r.id);
  return true;
}

async function chargePlatform(db: SupabaseClient, r: Renewal) {
  const k = platformKeys();
  const { data: g } = await db.from("gyms").select("*").eq("id", r.gym_id).single();
  const notify = (stop: boolean) => async () => {
    if (!g?.email) return;
    await db.from("message_outbox").insert({
      gym_id: r.gym_id, channel: "email", recipient: g.email, subject: "BioZeus: η αυτόματη πληρωμή δεν έγινε",
      body: stop
        ? "Δεν μπορέσαμε να χρεώσουμε την κάρτα για τη συνδρομή της πλατφόρμας και η αυτόματη πληρωμή σταμάτησε. Πληρώστε από τη σελίδα Γυμναστήριο."
        : "Δεν μπορέσαμε να χρεώσουμε την κάρτα για τη συνδρομή της πλατφόρμας. Θα ξαναδοκιμάσουμε σε 2 μέρες, ή πληρώστε από τη σελίδα Γυμναστήριο.",
      dedupe_key: `renew-fail:${r.id}:${new Date().toISOString().slice(0, 10)}`,
    });
  };
  const fee = g ? Number(g.plan_price) + (g.nutrition_enabled ? Number(g.nutrition_price) : 0) : 0;
  const amount = Math.round(fee * r.months * 100) / 100;
  // Price changed (e.g. nutrition switched on): charge the new price only after the gym agrees again.
  if (!g || !g.active || Math.abs(amount - Number(r.amount)) > 0.005 || !canRecur(k)) {
    await db.from("auto_renewals").update({ active: false, cancelled_at: new Date().toISOString(), last_error: "stopped: gym, price or keys changed" }).eq("id", r.id);
    await notify(true)().catch(() => {});
    return false;
  }
  const id = crypto.randomUUID();
  const { error: insErr } = await db.from("platform_payments").insert({ id, gym_id: r.gym_id, months: r.months, amount, provider: "viva", order_ref: `rec:${id}`, auto_renew: true, created_by: null });
  if (insErr) return renewalFailed(db, r, insErr.message, (s) => notify(s)());
  const res = await vivaRecurringCharge(k, r.initial_tx, { amount, description: `BioZeus · ${g.name} · ${r.months} month(s)`, ref: `gym:${id}` }).catch((e) => ({ ok: false, tx: "", error: String(e).slice(0, 200) }));
  if (!res.ok) {
    await db.from("platform_payments").update({ status: "failed" }).eq("id", id);
    return renewalFailed(db, r, res.error, (s) => notify(s)());
  }
  await db.from("platform_payments").update({ order_ref: `rec:${res.tx}` }).eq("id", id);
  const { error } = await db.rpc("record_platform_payment", { p_id: id });
  if (error) {
    console.error("platform renewal record", r.id, res.tx, error.message);
    await db.from("auto_renewals").update({ last_error: `charged ${res.tx} but not recorded: ${error.message}`.slice(0, 200), next_charge_on: "2999-12-31" }).eq("id", r.id);
    return false;
  }
  const { data: after } = await db.from("gyms").select("paid_until").eq("id", r.gym_id).single();
  await db.from("auto_renewals").update({ fails: 0, last_error: null, last_charge_at: new Date().toISOString(), next_charge_on: after?.paid_until ?? "2999-12-31" }).eq("id", r.id);
  return true;
}
