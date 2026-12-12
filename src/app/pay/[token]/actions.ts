"use server";

import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { getLang } from "@/lib/i18n/server";
import { providers, revolutOrder, service, vivaOrder, type Provider } from "@/lib/pay";
import { payable } from "./payable";

/** The member picked an amount and a provider: make the order there and send them to its card page. */
export async function startPayment(token: string, fd: FormData) {
  const back = `/pay/${token}`;
  const provider = String(fd.get("provider") ?? "") as Provider;
  if (!providers().includes(provider)) redirect(`${back}?failed=1`);
  const info = await payable(token, fd.get("a"));
  if (!info) redirect(back);
  const amount = Number(fd.get("amount"));
  if (!info.choices.some((c) => Math.abs(c.amount - amount) < 0.005)) redirect(back);

  const db = service();
  const id = crypto.randomUUID();
  const description = `${info.gymName} · ${info.fullName}`;
  let order: { orderRef: string; url: string };
  try {
    order = provider === "viva"
      ? await vivaOrder({ amount, description, email: info.email, fullName: info.fullName, ref: `bf:${id}`, lang: await getLang() })
      : await revolutOrder({ amount, description, email: info.email, ref: `bf:${id}`, redirectUrl: `${await appUrl()}/pay/revolut?id=${id}` });
  } catch (e) {
    console.error("pay start", provider, e);
    redirect(`${back}?failed=1`);
  }
  const { error } = await db.from("online_payments").insert({
    id, member_id: info.memberId, membership_id: info.membershipId, amount, provider, order_ref: order.orderRef,
  });
  if (error) {
    console.error("online_payments insert", error.message);
    redirect(`${back}?failed=1`);
  }
  redirect(order.url);
}
