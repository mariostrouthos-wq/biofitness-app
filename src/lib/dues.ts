import type { createClient } from "@/lib/supabase/server";

export type Overdue = { member_id: string; due_now: number; balance: number; full_name: string; phone: string | null };

/**
 * Members who owe money now, the largest amounts first. The names are read separately: member_dues is a view and
 * members has more than one link to itself (family, referral), so the database cannot join the two by itself.
 */
export async function overdueMembers(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Overdue[]> {
  const { data: dues, error } = await supabase
    .from("member_dues").select("member_id, balance, due_now").gt("due_now", 0).order("due_now", { ascending: false }).limit(1000);
  // Never show "nobody owes" because a query failed.
  if (error) throw new Error(`member_dues: ${error.message}`);
  const people = new Map<string, { full_name: string; phone: string | null }>();
  for (let i = 0; i < dues.length; i += 200) {
    const { data } = await supabase.from("members").select("id, full_name, phone").in("id", dues.slice(i, i + 200).map((d) => d.member_id));
    for (const m of data ?? []) people.set(m.id, m);
  }
  return dues.flatMap((d) => {
    const m = people.get(d.member_id);
    return m ? [{ member_id: d.member_id, due_now: Number(d.due_now), balance: Number(d.balance), full_name: m.full_name, phone: m.phone }] : [];
  });
}
