"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { dbMessage, fail } from "@/lib/actions";
import { str } from "@/lib/format";
import { isYoutubeUrl } from "@/lib/youtube";

function fields(fd: FormData, back: string) {
  const name = str(fd, "name");
  const youtube_url = str(fd, "youtube_url");
  if (!name) fail(back, "Το όνομα της άσκησης είναι υποχρεωτικό.");
  if (youtube_url && !isYoutubeUrl(youtube_url)) fail(back, "Ο σύνδεσμος πρέπει να είναι βίντεο YouTube.");
  const level = str(fd, "level");
  return {
    name,
    youtube_url,
    name_en: str(fd, "name_en"),
    muscle_group: str(fd, "muscle_group"),
    secondary_muscles: (str(fd, "secondary_muscles") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    equipment: str(fd, "equipment"),
    level: level && ["beginner", "intermediate", "advanced"].includes(level) ? level : null,
    category: str(fd, "category"),
    instructions: str(fd, "instructions"),
  };
}

export async function createExercise(fd: FormData) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("exercises").insert(fields(fd, "/exercises"));
  if (error) fail("/exercises", error.code === "23505" ? "Υπάρχει ήδη άσκηση με αυτό το αγγλικό όνομα." : dbMessage(error));
  revalidatePath("/exercises");
  redirect("/exercises");
}

export async function updateExercise(id: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const back = `/exercises/${id}`;
  const { error } = await supabase.from("exercises").update(fields(fd, back)).eq("id", id);
  if (error) fail(back, dbMessage(error));
  revalidatePath("/exercises");
  redirect(back);
}

export async function deleteExercise(id: string) {
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("exercises").delete().eq("id", id);
  if (error) fail(`/exercises/${id}`, error.code === "23503" ? "Η άσκηση χρησιμοποιείται σε πρόγραμμα και δεν μπορεί να διαγραφεί." : dbMessage(error));
  revalidatePath("/exercises");
  redirect("/exercises");
}
