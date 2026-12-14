import { NextResponse, type NextRequest } from "next/server";
import { confirmOrder } from "@/lib/pay";

// Viva sends the member back here after the card page (Success and Failure URL of the payment source):
// /pay/viva?t=<transaction id>&s=<order code>. The transaction is checked with Viva before it is recorded.
export async function GET(req: NextRequest) {
  const tx = (req.nextUrl.searchParams.get("t") ?? "").slice(0, 64);
  const order = (req.nextUrl.searchParams.get("s") ?? "").replace(/\D/g, "").slice(0, 32);
  const res = order ? await confirmOrder("viva", order, tx || undefined).catch(() => null) : null;
  const to = req.nextUrl.clone();
  to.search = "";
  if (res?.platform) {
    // A gym paid its platform subscription
    to.pathname = "/gym";
    to.searchParams.set(res.paid ? "billing_paid" : "billing_failed", "1");
    return NextResponse.redirect(to);
  }
  if (!res?.token) { to.pathname = "/"; return NextResponse.redirect(to); }
  to.pathname = `/pay/${res.token}`;
  to.searchParams.set(res.paid ? "paid" : "failed", "1");
  return NextResponse.redirect(to);
}
