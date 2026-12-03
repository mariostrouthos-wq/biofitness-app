import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "trainer" | "client";
export type Profile = { id: string; role: Role; full_name: string; email: string | null };

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, role, full_name, email")
    .eq("id", user.id)
    .single();
  return (data as Profile) ?? null;
}

/** For pages and server actions that only staff (admin or trainer) may use. */
export async function requireStaff() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role === "client") redirect("/me");
  const supabase = await createClient();
  return { profile, supabase };
}

export async function requireAdmin() {
  const { profile, supabase } = await requireStaff();
  if (profile.role !== "admin") redirect("/");
  return { profile, supabase };
}
