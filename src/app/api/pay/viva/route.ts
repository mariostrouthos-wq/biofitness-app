import { confirmOrder, vivaNumber, vivaOn, vivaWebhookKey } from "@/lib/pay";

// Viva webhook (optional, a safety net if the member closes the page before coming back).
// GET: Viva asks for the verification key when the URL is added. POST: "Transaction Payment Created" (1796),
// always checked with Viva's API before it is recorded.
export async function GET() {
  if (!vivaOn()) return Response.json({ error: "off" }, { status: 404 });
  return Response.json(await vivaWebhookKey());
}

export async function POST(req: Request) {
  if (!vivaOn()) return Response.json({ error: "off" }, { status: 404 });
  const raw = await req.text().catch(() => "");
  let b: { EventTypeId?: number; EventData?: { TransactionId?: string } } = {};
  try { b = JSON.parse(raw); } catch {}
  const tx = String(b?.EventData?.TransactionId ?? "").slice(0, 64);
  const order = vivaNumber(raw, "OrderCode"); // read from the text: a 16-digit number loses digits in JSON.parse
  if (b?.EventTypeId === 1796 && tx && order) {
    await confirmOrder("viva", order, tx).catch((e) => console.error("viva hook", e));
  }
  return Response.json({ ok: true });
}
