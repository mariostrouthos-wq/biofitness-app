"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { appUrl } from "@/lib/app-url";
import { getMyGym } from "@/lib/gym";

/** Sends a member the pay link for what is left on a subscription (their preferred channel, else email). */
export async function remindPayment(memberId: string, amount: number, backTo: string) {
  const { supabase } = await requireStaff();
  const back = backTo.startsWith("/payments") ? backTo.replace(/#.*$/, "") : "/payments";
  const [{ data: m }, gym] = await Promise.all([
    supabase.from("members").select("full_name, pay_token").eq("id", memberId).single(),
    getMyGym(),
  ]);
  if (!m) fail(back, "Δεν βρέθηκε το μέλος.");
  const a = Number(amount) > 0 ? Number(amount) : 0;
  const link = `${await appUrl()}/pay/${m.pay_token}${a ? `?a=${a.toFixed(2)}` : ""}`;
  const name = m.full_name.split(" ")[0];
  const sum = a ? ` ${a.toFixed(2).replace(".", ",")} €` : "";
  const { data: ch, error } = await supabase.rpc("queue_member_message", {
    p_member: memberId,
    p_subject: `${gym.name}: πληρωμή online`, // i18n-ignore
    p_body: `Γεια σου ${name}! Μπορείς να πληρώσεις${sum} online με κάρτα εδώ: ${link}\n\nHi ${name}! You can pay${sum} online by card here: ${link}`, // i18n-ignore
  });
  if (error) fail(back, dbMessage(error));
  if (!ch) fail(back, "Το μέλος δεν έχει email, Telegram ή Viber. Στείλτε τον σύνδεσμο με WhatsApp.");
  redirect(`${back}${back.includes("?") ? "&" : "?"}sent=${ch}#status`);
}
