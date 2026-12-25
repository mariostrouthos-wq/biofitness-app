import { requireStaff } from "@/lib/auth";
import { searchMembers } from "@/lib/member-search";

/** Results for the search box of the CRM (staff only; the database also checks the gym). */
export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(await searchMembers(supabase, q, 10), { headers: { "Cache-Control": "no-store" } });
}
