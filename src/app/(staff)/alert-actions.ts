"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";

/** The coach has seen an alert: it stops showing (for everyone on the staff). */
export async function dismissAlert(key: string) {
  const { supabase } = await requireStaff();
  await supabase.from("alert_dismissals").upsert({ key: key.slice(0, 200) });
  revalidatePath("/");
}
