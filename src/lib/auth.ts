import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "trainer" | "client";
export type Profile = { id: string; role: Role; full_name: string; email: string | null; gym_id?: string; is_platform_admin?: boolean };

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, gym_id, is_platform_admin")
    .eq("id", user.id)
    .single();
  if (error?.code === "42703") {
    // Before the multi-gym SQL runs these columns do not exist yet.
    const { data: old } = await supabase.from("profiles").select("id, role, full_name, email").eq("id", user.id).single();
    return (old as Profile) ?? null;
  }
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

/** The owner of the platform (creates gyms for other businesses). */
export async function requirePlatformAdmin() {
  const { profile, supabase } = await requireStaff();
  if (!profile.is_platform_admin) redirect("/");
  return { profile, supabase };
}

export async function requireAdmin() {
  const { profile, supabase } = await requireStaff();
  if (profile.role !== "admin") redirect("/");
  return { profile, supabase };
}
