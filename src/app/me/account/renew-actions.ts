"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/member";

/** The member stops their automatic renewal. The membership they already paid for stays as it is. */
export async function stopMyRenewal(id: string) {
  const { supabase } = await requireMember({ health: false });
  await supabase.rpc("cancel_auto_renewal", { p_id: id });
  revalidatePath("/me/account");
  redirect("/me/account");
}
