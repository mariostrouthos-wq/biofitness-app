"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/actions";
import { str } from "@/lib/format";

export async function signIn(formData: FormData) {
  const email = str(formData, "email");
  const password = str(formData, "password");
  if (!email || !password) fail("/login", "Συμπληρώστε email και κωδικό.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail("/login", "Λάθος email ή κωδικός.");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
