"use server";

import { requireStaff } from "@/lib/auth";

export type KioskResult =
  | { found: false }
  | { found: true; ok: boolean; already: boolean; name: string; status: string; package: string | null; ends_on: string | null; sessions_left: number | null; due: number };

const ID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

/** The tablet at the front desk scanned a member card QR (it holds …/members/<id>). */
export async function kioskScan(text: string): Promise<KioskResult | { error: string }> {
  const { supabase } = await requireStaff();
  const id = ID.exec(text)?.[1];
  if (!id) return { found: false };
  const { data, error } = await supabase.rpc("kiosk_check_in", { p_member: id.toLowerCase() });
  if (error) return { error: error.message };
  return data as KioskResult;
}
