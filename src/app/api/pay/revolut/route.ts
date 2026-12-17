import type { NextRequest } from "next/server";
import { confirmOrder, gymKeys, platformKeys, revolutOn, revolutSignatureOk, service, serviceOn } from "@/lib/pay";
import { GYM_CODE } from "@/lib/gym";

// Revolut webhook (optional): ORDER_COMPLETED, signed with the webhook secret; the order is checked with Revolut too.
// A gym with its own Revolut account adds https://<app>/api/pay/revolut?gym=<gym code>. Without ?gym: BioFitness / platform.
export async function POST(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("gym") ?? "").toLowerCase();
  let gymId: string | null = null;
  let keys = platformKeys();
  if (code) {
    if (!GYM_CODE.test(code) || !serviceOn()) return Response.json({ error: "off" }, { status: 404 });
    const { data: g } = await service().from("gyms").select("id").eq("code", code).maybeSingle();
    if (!g) return Response.json({ error: "off" }, { status: 404 });
    gymId = g.id as string;
    keys = await gymKeys(gymId);
  }
  if (!revolutOn(keys)) return Response.json({ error: "off" }, { status: 404 });
  const raw = await req.text();
  const ok = await revolutSignatureOk(keys, raw, req.headers.get("revolut-request-timestamp") ?? "", req.headers.get("revolut-signature") ?? "");
  if (!ok) return Response.json({ error: "sig" }, { status: 400 });
  let b: { event?: string; order_id?: string } = {};
  try { b = JSON.parse(raw); } catch {}
  if (b.order_id) await confirmOrder("revolut", String(b.order_id), undefined, gymId).catch((e) => console.error("revolut hook", e));
  return new Response(null, { status: 204 });
}
