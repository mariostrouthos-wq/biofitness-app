"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { BODY_FIELDS, RANGES, SEGMENTS, readingKey, type TanitaReading } from "@/lib/tanita";

export type SaveResult = { added: number; skipped: number; error?: string };

const INT_FIELDS = new Set(["metabolic_age", "bmr_kcal", "physique_rating"]);
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: unknown): s is string => typeof s === "string" && /^\d{2}:\d{2}$/.test(s);

/** Turns a parsed reading (sent from the browser, so checked again here) into a measurements row. */
function toRow(memberId: string, r: TanitaReading) {
  if (!r || !isDate(r.measured_on)) return null;
  const row: Record<string, unknown> = { member_id: memberId, measured_on: r.measured_on, measured_time: isTime(r.measured_time) ? r.measured_time : null, source: "tanita" };
  let any = false;
  for (const f of BODY_FIELDS) {
    const v = Number(r.values?.[f]);
    if (r.values?.[f] == null || !Number.isFinite(v)) continue;
    const [lo, hi] = RANGES[f];
    if (v < lo || v > hi) continue;
    row[f] = INT_FIELDS.has(f) ? Math.round(v) : Math.round(v * 100) / 100;
    any = true;
  }
  if (!any) return null;
  const seg: Record<string, Record<string, number>> = {};
  for (const part of ["fat_pct", "muscle_kg"] as const)
    for (const s of SEGMENTS) {
      const v = Number(r.segments?.[part]?.[s]);
      if (r.segments?.[part]?.[s] != null && Number.isFinite(v) && v >= 0 && v <= 100) (seg[part] ??= {})[s] = v;
    }
  if (Object.keys(seg).length) row.segments = seg;
  return row;
}

async function insertFor(t: Awaited<ReturnType<typeof getI18n>>["t"], supabase: Awaited<ReturnType<typeof createClient>>, items: { memberId: string; reading: TanitaReading }[]): Promise<SaveResult> {
  if (items.length > 5000) return { added: 0, skipped: 0, error: t("Πάρα πολλές μετρήσεις σε ένα αρχείο (όριο 5.000).") };
  const memberIds = [...new Set(items.map((i) => i.memberId))];
  // Skip readings already saved (same day, time and weight), so the same file can be uploaded again safely.
  const existing = new Set<string>();
  for (let i = 0; i < memberIds.length; i += 100) {
    const { data } = await supabase.from("measurements").select("member_id, measured_on, measured_time, weight_kg").in("member_id", memberIds.slice(i, i + 100)).eq("source", "tanita").limit(20000);
    for (const m of data ?? []) existing.add(`${m.member_id}|${readingKey(m.measured_on, m.measured_time, m.weight_kg)}`);
  }
  const rows: Record<string, unknown>[] = [];
  let skipped = 0;
  for (const { memberId, reading } of items) {
    const row = toRow(memberId, reading);
    const key = row && `${memberId}|${readingKey(row.measured_on as string, row.measured_time as string | null, row.weight_kg as number | undefined)}`;
    if (!row || !key || existing.has(key)) { skipped++; continue; }
    existing.add(key);
    rows.push(row);
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("measurements").insert(rows.slice(i, i + 500));
    if (error) return { added: i, skipped, error: error.code === "42501" ? t("Δεν έχετε δικαίωμα για αυτή την ενέργεια.") : t("Κάτι πήγε στραβά: {msg}", { msg: error.message }) };
  }
  return { added: rows.length, skipped };
}

/** Staff: save readings, each for the member chosen for it. */
export async function saveTanitaReadings(items: { memberId: string; reading: TanitaReading }[]): Promise<SaveResult> {
  const profile = await getProfile();
  const { t } = await getI18n();
  if (!profile || (profile.role !== "admin" && profile.role !== "trainer")) return { added: 0, skipped: 0, error: t("Δεν έχετε δικαίωμα για αυτή την ενέργεια.") };
  const supabase = await createClient();
  const result = await insertFor(t, supabase, items.filter((i) => typeof i.memberId === "string" && i.memberId));
  for (const id of new Set(items.map((i) => i.memberId))) revalidatePath(`/members/${id}`);
  return result;
}

/** Member: save readings from their own MyTANITA export to their own record. */
export async function saveMyTanitaReadings(readings: TanitaReading[]): Promise<SaveResult> {
  const profile = await getProfile();
  const { t } = await getI18n();
  if (!profile || profile.role !== "client") return { added: 0, skipped: 0, error: t("Δεν έχετε δικαίωμα για αυτή την ενέργεια.") };
  const supabase = await createClient();
  const { data: memberId } = await supabase.rpc("link_my_member");
  if (!memberId) return { added: 0, skipped: 0, error: t("Ο λογαριασμός σας δεν έχει συνδεθεί ακόμα με μέλος του γυμναστηρίου.") };
  const result = await insertFor(t, supabase, readings.map((reading) => ({ memberId: memberId as string, reading })));
  revalidatePath("/me/body");
  return result;
}

/** Deletes one measurement (staff: any; member: their own, through RLS). */
export async function deleteMeasurement(id: string, back: string) {
  const supabase = await createClient();
  await supabase.from("measurements").delete().eq("id", id);
  revalidatePath(back);
}
