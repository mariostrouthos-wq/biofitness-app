import type { NextRequest } from "next/server";
import { confirmOrder, gymKeys, platformKeys, service, serviceOn, vivaNumber, vivaOn, vivaWebhookKey, type Keys } from "@/lib/pay";
import { GYM_CODE } from "@/lib/gym";

// Viva webhook (a safety net if the member closes the page before coming back).
// GET: Viva asks for the verification key when the URL is added. POST: "Transaction Payment Created" (1796),
// always checked with Viva's API (with the keys of the order's gym) before it is recorded.
// Each gym with its own Viva account adds https://<app>/api/pay/viva?gym=<gym code>. Without ?gym: BioFitness and the
// platform's own account (gyms paying their subscription).

async function keysFor(req: NextRequest): Promise<{ keys: Keys; gymId: string | null } | null> {
  const code = (req.nextUrl.searchParams.get("gym") ?? "").toLowerCase();
  if (!code) return { keys: platformKeys(), gymId: null };
  if (!GYM_CODE.test(code) || !serviceOn()) return null;
  const { data: g } = await service().from("gyms").select("id").eq("code", code).maybeSingle();
  if (!g) return null;
  return { keys: await gymKeys(g.id as string), gymId: g.id as string };
}

export async function GET(req: NextRequest) {
  const k = await keysFor(req);
  if (!k || !vivaOn(k.keys) || !k.keys.vivaMerchant) return Response.json({ error: "off" }, { status: 404 });
  return Response.json(await vivaWebhookKey(k.keys));
}

export async function POST(req: NextRequest) {
  const k = await keysFor(req);
  if (!k || !vivaOn(k.keys)) return Response.json({ error: "off" }, { status: 404 });
  const raw = await req.text().catch(() => "");
  let b: { EventTypeId?: number; EventData?: { TransactionId?: string } } = {};
  try { b = JSON.parse(raw); } catch {}
  const tx = String(b?.EventData?.TransactionId ?? "").slice(0, 64);
  const order = vivaNumber(raw, "OrderCode"); // read from the text: a 16-digit number loses digits in JSON.parse
  if (b?.EventTypeId === 1796 && tx && order) {
    await confirmOrder("viva", order, tx, k.gymId).catch((e) => console.error("viva hook", e));
  }
  return Response.json({ ok: true });
}
