"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { fail } from "@/lib/actions";
import { str } from "@/lib/format";

const back = "/programs/settings";
const missingTable = (e: { code?: string } | null) => e?.code === "42P01" || e?.code === "PGRST205";

async function prefs(supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"]) {
  const { data, error } = await supabase.from("engine_settings").select("value").eq("key", "prefs").maybeSingle();
  if (missingTable(error)) fail(back, "Τρέξτε το νέο SQL στο Supabase για να ενεργοποιηθούν.");
  return { ...((data?.value ?? {}) as Record<string, number>) };
}

/** The gym's preference for an exercise (−3 avoid … +3 prefer), used for every member's program. */
export async function setGymPref(fd: FormData) {
  const { supabase } = await requireStaff();
  const name = str(fd, "name");
  const score = Math.max(-3, Math.min(3, Math.round(Number(fd.get("score")) || 0)));
  if (!name) fail(back, "Διαλέξτε άσκηση από τη λίστα.");
  const { data: ex } = await supabase.from("exercises").select("name_en").or(`name.eq.${JSON.stringify(name)},name_en.eq.${JSON.stringify(name)}`).not("name_en", "is", null).limit(1).maybeSingle();
  if (!ex?.name_en) fail(back, "Διαλέξτε άσκηση από τη λίστα.");
  const value = await prefs(supabase);
  if (score) value[ex.name_en] = score;
  else delete value[ex.name_en];
  const { error } = await supabase.from("engine_settings").upsert({ key: "prefs", value, updated_at: new Date().toISOString() });
  if (error) fail(back, "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.");
  revalidatePath(back);
}

export async function removeGymPref(nameEn: string) {
  const { supabase } = await requireStaff();
  const value = await prefs(supabase);
  delete value[nameEn];
  await supabase.from("engine_settings").upsert({ key: "prefs", value, updated_at: new Date().toISOString() });
  revalidatePath(back);
}

export async function deleteTemplate(id: string) {
  const { supabase } = await requireStaff();
  await supabase.from("profile_templates").delete().eq("id", id);
  revalidatePath(back);
}
