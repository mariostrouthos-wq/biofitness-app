"use server";

import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { getLang } from "@/lib/i18n/server";
import { canRecur, gymKeys, providers, revolutOrder, service, vivaOrder, type Provider } from "@/lib/pay";
import { payable } from "./payable";

/** The member picked an amount and a provider: make the order there and send them to its card page. */
export async function startPayment(token: string, fd: FormData) {
  const back = `/pay/${token}`;
  const provider = String(fd.get("provider") ?? "") as Provider;
  const info = await payable(token, fd.get("a"));
  if (!info) redirect(back);
  // The member's own gym's keys: the money goes to that gym's account.
  const keys = await gymKeys(info.gymId);
  if (!providers(keys).includes(provider)) redirect(`${back}?failed=1`);
  // Either an amount owed, or a package to buy ("pkg:<id>"): the price always comes from the database.
  const pick = String(fd.get("amount") ?? "");
  const pkg = pick.startsWith("pkg:") ? info.packages.find((p) => p.id === pick.slice(4)) : undefined;
  const amount = pkg ? pkg.price : Number(pick);
  if (!pkg && !info.choices.some((c) => Math.abs(c.amount - amount) < 0.005)) redirect(back);

  const db = service();
  // "Renew automatically": a membership of a month or more, by Viva, when the gym offers it.
  let autoRenew = false;
  if (fd.get("auto_renew") === "on" && pkg && provider === "viva" && (pkg.days ?? 0) >= 28 && canRecur(keys)) {
    const { data: g } = await db.from("gyms").select("*").eq("id", info.gymId ?? "").maybeSingle();
    autoRenew = !!(g as { auto_billing?: boolean } | null)?.auto_billing;
  }
  const id = crypto.randomUUID();
  const description = `${info.gymName} · ${pkg ? `${pkg.name} · ` : ""}${info.fullName}`;
  let order: { orderRef: string; url: string };
  try {
    order = provider === "viva"
      ? await vivaOrder(keys, { amount, description, email: info.email, fullName: info.fullName, ref: `bf:${id}`, lang: await getLang(), recurring: autoRenew })
      : await revolutOrder(keys, { amount, description, email: info.email, ref: `bf:${id}`, redirectUrl: `${await appUrl()}/pay/revolut?id=${id}` });
  } catch (e) {
    console.error("pay start", provider, e);
    redirect(`${back}?failed=1`);
  }
  const { error } = await db.from("online_payments").insert({
    id, member_id: info.memberId, membership_id: pkg ? null : info.membershipId, package_id: pkg?.id ?? null,
    amount, provider, order_ref: order.orderRef, ...(autoRenew ? { auto_renew: true } : {}),
  });
  if (error) {
    console.error("online_payments insert", error.message);
    redirect(`${back}?failed=1`);
  }
  redirect(order.url);
}
