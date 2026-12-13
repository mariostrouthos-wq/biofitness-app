import { confirmOrder, vivaOn, vivaWebhookKey } from "@/lib/pay";

// Viva webhook (optional, a safety net if the member closes the page before coming back).
// GET: Viva asks for the verification key when the URL is added. POST: "Transaction Payment Created" (1796),
// always checked with Viva's API before it is recorded.
export async function GET() {
  if (!vivaOn()) return Response.json({ error: "off" }, { status: 404 });
  return Response.json(await vivaWebhookKey());
}

export async function POST(req: Request) {
  if (!vivaOn()) return Response.json({ error: "off" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const d = b?.EventData ?? {};
  if (b?.EventTypeId === 1796 && d.TransactionId && d.OrderCode) {
    await confirmOrder("viva", String(d.OrderCode), String(d.TransactionId)).catch((e) => console.error("viva hook", e));
  }
  return Response.json({ ok: true });
}
