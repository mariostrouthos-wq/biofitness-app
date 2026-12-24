import type { SupabaseClient } from "@supabase/supabase-js";
import { today } from "@/lib/format";

export type Facts = { program: boolean; email: boolean; account: boolean; ready: boolean };
export type ActiveMember = Facts & { id: string; full_name: string; visits: number };

const PAGE = 1000; // the most rows one request returns
const CHUNK = 100; // ids in one request, so that the address stays short

/** Every row of a query, page by page. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data } = await page(from, from + PAGE - 1);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

/** For each member: do they have a coach's program, an email and a BioZeus account. */
export async function facts(supabase: SupabaseClient, ids: string[]): Promise<Map<string, Facts>> {
  const out = new Map<string, Facts>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    const [members, programs] = await Promise.all([
      all<{ id: string; email: string | null; profile_id: string | null }>((a, b) => supabase.from("members").select("id, email, profile_id").in("id", part).order("id").range(a, b)),
      all<{ id: string; member_id: string }>((a, b) => supabase.from("programs").select("id, member_id").in("member_id", part).eq("is_template", false).order("id").range(a, b)),
    ]);
    const has = new Set(programs.map((p) => p.member_id));
    for (const m of members) {
      const f = { program: has.has(m.id), email: !!m.email, account: !!m.profile_id };
      out.set(m.id, { ...f, ready: f.program && (f.email || f.account) });
    }
  }
  return out;
}

/** Active members with a membership that has not ended, those who come most often first. */
export async function activeMembers(supabase: SupabaseClient): Promise<ActiveMember[]> {
  const subs = await all<{ id: string; member_id: string; members: { full_name: string } }>((a, b) =>
    supabase.from("memberships").select("id, member_id, members!inner(full_name, status)").eq("members.status", "active")
      .or(`ends_on.is.null,ends_on.gte.${today()}`).order("id").range(a, b));
  const names = new Map(subs.map((s) => [s.member_id, s.members.full_name]));
  const ids = [...names.keys()];
  const since = new Date(Date.now() - 28 * 86400_000).toISOString();
  const visits = new Map<string, number>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    for (const v of await all<{ id: string; member_id: string }>((a, b) => supabase.from("attendance").select("id, member_id").in("member_id", part).gt("checked_in_at", since).order("id").range(a, b))) {
      visits.set(v.member_id, (visits.get(v.member_id) ?? 0) + 1);
    }
  }
  const known = await facts(supabase, ids);
  return ids
    .map((id) => ({ id, full_name: names.get(id)!, visits: visits.get(id) ?? 0, ...(known.get(id) ?? { program: false, email: false, account: false, ready: false }) }))
    .sort((a, b) => b.visits - a.visits || a.full_name.localeCompare(b.full_name, "el"));
}
