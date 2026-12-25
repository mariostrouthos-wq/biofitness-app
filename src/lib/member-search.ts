import type { createClient } from "@/lib/supabase/server";

export type FoundMember = { id: string; full_name: string; phone: string | null; email: string | null; status: string; ends_on: string | null; sessions_left: number | null; balance: number };

/**
 * Members by any part of the name, phone, email or card number. Accents, capitals and Greek/Latin letters don't
 * matter ("maria" finds «Μαρία»). Before the search SQL runs: the plain search (exact accents).
 */
export async function searchMembers(supabase: Awaited<ReturnType<typeof createClient>>, q: string, limit = 12): Promise<FoundMember[]> {
  const text = q.trim().slice(0, 80);
  if (!text) return [];
  const { data, error } = await supabase.rpc("search_members", { q: text, lim: limit });
  if (!error) return (data ?? []) as FoundMember[];
  const s = text.replace(/[%,()]/g, " ");
  const { data: plain } = await supabase
    .from("members")
    .select("id, full_name, phone, email, status, memberships(ends_on, sessions_left)")
    .or(`full_name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`)
    .order("status")
    .order("full_name")
    .limit(limit);
  return (plain ?? []).map(({ memberships, ...m }) => {
    const last = [...(memberships as { ends_on: string | null; sessions_left: number | null }[])].sort((a, b) => (b.ends_on ?? "9999").localeCompare(a.ends_on ?? "9999"))[0];
    return { ...m, ends_on: last?.ends_on ?? null, sessions_left: last?.sessions_left ?? null, balance: 0 };
  });
}
