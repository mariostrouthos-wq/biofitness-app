import { chargeDueRenewals, settlePending } from "@/lib/pay";

// Daily Vercel cron (vercel.json): records Revolut card payments whose member never came back to the site,
// then charges the automatic renewals that are due (Viva recurring).
// With CRON_SECRET set, only Vercel's cron can call it. Without it, a call can only record orders Revolut says are paid,
// and renewals are claimed per day, so an extra call never charges twice.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  const settled = await settlePending({ limit: 50 });
  const renewals = await chargeDueRenewals(50);
  return Response.json({ settled, renewals });
}
