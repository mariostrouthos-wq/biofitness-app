"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/member";
import { getI18n } from "@/lib/i18n/server";
import { contentLang } from "@/lib/i18n/core";
import { formSnapshot, HEALTH_FORM, HEALTH_FORM_VERSION } from "@/lib/health-form";
import { getMyGym } from "@/lib/gym";

export type HealthInput = {
  answers: Record<string, boolean>;
  details: string;
  medications: string;
  doctorClearance: boolean | null;
  guardian: boolean;
  emergencyName: string;
  emergencyPhone: string;
  declarations: Record<string, boolean>;
  signerName: string;
  signature: string;
};

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/**
 * Saves the member's signed health declaration. The form text is taken from the server (not the browser),
 * so what is stored is exactly the version the app showed.
 */
export async function signHealthDeclaration(input: HealthInput): Promise<{ error: string | null }> {
  const { t, lang: uiLang } = await getI18n();
  const lang = contentLang(uiLang);
  const { supabase, member } = await requireMember({ health: false });
  if (!member) return { error: t("Ο λογαριασμός σας δεν έχει συνδεθεί ακόμα με μέλος.") };

  const answers: Record<string, boolean> = {};
  for (const q of HEALTH_FORM.questions) {
    const a = input.answers?.[q.id];
    if (typeof a !== "boolean") return { error: t("Απάντησε σε όλες τις ερωτήσεις (ΝΑΙ ή ΟΧΙ).") };
    answers[q.id] = a;
  }
  if (!HEALTH_FORM.declarations.every((d) => input.declarations?.[d.id] === true)) return { error: t("Για να υπογράψεις, χρειάζεται να συμφωνήσεις με όλες τις δηλώσεις.") };
  const signerName = clip(input.signerName, 200);
  if (signerName.length < 2) return { error: t("Γράψε το ονοματεπώνυμό σου.") };
  const signature = typeof input.signature === "string" ? input.signature : "";
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > 400000) return { error: t("Βάλε την υπογραφή σου στο πλαίσιο.") };
  const hasRisk = Object.values(answers).some(Boolean);
  const details = clip(input.details, 4000);
  if (hasRisk && !details) return { error: t("Αφού απάντησες ΝΑΙ, γράψε λίγα λόγια για να το ξέρει ο προπονητής σου.") };
  if (hasRisk && typeof input.doctorClearance !== "boolean") return { error: t("Πες μας αν έχεις έγκριση γιατρού για άσκηση.") };
  const medications = clip(input.medications, 2000);
  if (answers.medication && !medications) return { error: t("Γράψε ποια φάρμακα παίρνεις.") };

  if (clip(input.emergencyName, 200).length < 2 || clip(input.emergencyPhone, 60).replace(/\D/g, "").length < 6) {
    return { error: t("Γράψε όνομα και τηλέφωνο για επικοινωνία σε περίπτωση ανάγκης.") };
  }

  const h = await headers();
  const { error } = await supabase.from("health_declarations").insert({
    member_id: member.id,
    form_version: HEALTH_FORM_VERSION,
    lang,
    form: formSnapshot(lang, (await getMyGym()).name),
    answers,
    has_risk: hasRisk,
    details: details || null,
    medications: medications || null,
    doctor_clearance: hasRisk ? input.doctorClearance : null,
    guardian: input.guardian === true,
    emergency_name: clip(input.emergencyName, 200) || null,
    emergency_phone: clip(input.emergencyPhone, 60) || null,
    signer_name: signerName,
    signature,
    ip: clip(h.get("x-forwarded-for")?.split(",")[0], 100) || null,
    user_agent: clip(h.get("user-agent"), 500) || null,
  });
  if (error) return { error: t("Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.") };
  revalidatePath("/me", "layout");
  return { error: null };
}
