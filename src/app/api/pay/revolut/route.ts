import { confirmOrder, revolutOn, revolutSignatureOk } from "@/lib/pay";

// Revolut webhook (optional): ORDER_COMPLETED. Signed with REVOLUT_WEBHOOK_SECRET; the order is checked with Revolut too.
export async function POST(req: Request) {
  if (!revolutOn()) return Response.json({ error: "off" }, { status: 404 });
  const raw = await req.text();
  const ok = await revolutSignatureOk(raw, req.headers.get("revolut-request-timestamp") ?? "", req.headers.get("revolut-signature") ?? "");
  if (!ok) return Response.json({ error: "sig" }, { status: 400 });
  let b: { event?: string; order_id?: string } = {};
  try { b = JSON.parse(raw); } catch {}
  if (b.order_id) await confirmOrder("revolut", String(b.order_id)).catch((e) => console.error("revolut hook", e));
  return new Response(null, { status: 204 });
}
