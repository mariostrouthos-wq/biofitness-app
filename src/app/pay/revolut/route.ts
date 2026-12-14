import { NextResponse, type NextRequest } from "next/server";
import { confirmOrder, service, serviceOn } from "@/lib/pay";

// Revolut sends the member back here after the card page: /pay/revolut?id=<our order id>.
// The order is checked with Revolut before it is recorded.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const pid = req.nextUrl.searchParams.get("p") ?? "";
  const to = req.nextUrl.clone();
  to.search = "";
  to.pathname = "/";
  // A gym paying its platform subscription
  if (serviceOn() && /^[0-9a-f-]{36}$/.test(pid)) {
    const { data: p } = await service().from("platform_payments").select("order_ref").eq("id", pid).eq("provider", "revolut").maybeSingle();
    const res = p?.order_ref ? await confirmOrder("revolut", p.order_ref).catch(() => null) : null;
    to.pathname = "/gym";
    to.searchParams.set(res?.paid ? "billing_paid" : "billing_pending", "1");
    return NextResponse.redirect(to);
  }
  if (!serviceOn() || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(to);
  const { data: o } = await service().from("online_payments").select("order_ref, members(pay_token)").eq("id", id).eq("provider", "revolut").maybeSingle();
  if (!o) return NextResponse.redirect(to);
  const res = await confirmOrder("revolut", o.order_ref).catch(() => null);
  to.pathname = `/pay/${(o.members as unknown as { pay_token: string } | null)?.pay_token}`;
  // Revolut may still be processing: "pending" tells the member to look again in a few minutes (the webhook records it).
  to.searchParams.set(res?.paid ? "paid" : "pending", "1");
  return NextResponse.redirect(to);
}
