"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail } from "@/lib/actions";
import { requireStaff } from "@/lib/auth";
import { str } from "@/lib/format";

/** One click: a "we miss you" message to one member (or all shown). At most one per member per week. */
export async function sendWinBack(ids: string[], fd: FormData) {
  const { supabase } = await requireStaff();
  const text = str(fd, "text");
  if (!text) fail("/members/at-risk", "Γράψτε το μήνυμα.");
  const { data: members } = await supabase.from("members").select("id, full_name").in("id", ids.slice(0, 500));
  const week = Math.floor(Date.now() / (7 * 86400_000));
  let sent = 0;
  for (const m of members ?? []) {
    const first = m.full_name.split(" ")[0];
    const { data, error } = await supabase.rpc("queue_member_message", {
      p_member: m.id,
      p_subject: "Σου έχουμε λείψει;",
      p_body: text.replaceAll("{{first_name}}", first).replaceAll("{{name}}", m.full_name),
      p_key: `winback:${m.id}:${week}`,
    });
    if (error) fail("/members/at-risk", dbMessage(error));
    if (data) sent++;
  }
  revalidatePath("/members/at-risk");
  redirect(`/members/at-risk?sent=${sent}`);
}
