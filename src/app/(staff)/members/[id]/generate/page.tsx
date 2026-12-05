import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { today } from "@/lib/format";
import { PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { DEFAULT_PROFILE, ENGINE_EXERCISES, joinProfile, type Profile } from "@/lib/engine";
import { generatorLabels } from "./labels";
import { Generator } from "./generator";

const ageOn = (birth: string, on: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = on.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};

export default async function GeneratePage({ params }: PageProps<"/members/[id]/generate">) {
  const { t, lang, date } = await getI18n();
  const { id } = await params;
  const { supabase } = await requireStaff();
  const { data: member } = await supabase.from("members").select("id, full_name, birth_date").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [saved, measurement, exercises, request, templates] = await Promise.all([
    // Before the new SQL is run this table does not exist: the form still works, it just starts empty.
    supabase.from("member_profiles").select("profile, health, health_consent_at").eq("member_id", id).maybeSingle(),
    supabase.from("measurements").select("weight_kg").eq("member_id", id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("exercises").select("name, name_en").in("name_en", ENGINE_EXERCISES).order("name"),
    // The member's latest questionnaire that the coach has not reviewed yet (table missing before the new SQL: none).
    supabase.from("profile_requests").select("id, profile, health, health_consent_at, note, created_at").eq("member_id", id).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("profile_templates").select("id, name, profile").order("name"),
  ]);
  const asked = request.data;

  // The member's answers win over the stored profile: the coach reviews them here before creating the program.
  const stored = asked ? joinProfile(asked.profile, asked.health) : saved.data ? joinProfile(saved.data.profile, saved.data.health) : null;
  const initial: Profile = {
    ...DEFAULT_PROFILE,
    ...(stored ?? {}),
    // Age from the member card and weight from the latest measurement always win.
    age: member.birth_date ? ageOn(member.birth_date, today()) : stored?.age ?? null,
    weight_kg: measurement.data?.weight_kg != null ? Number(measurement.data.weight_kg) : stored?.weight_kg ?? null,
  };

  return (
    <>
      <PageTitle>{t("Πρόγραμμα από το προφίλ")}: {member.full_name}</PageTitle>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
        {t("Συμπληρώστε το προφίλ. Η προεπισκόπηση αλλάζει αμέσως. Τίποτα δεν αποθηκεύεται μέχρι να πατήσετε αποθήκευση ή δημιουργία.")}{" "}
        <Link className="underline" href={`/members/${id}`}>{t("Πίσω στο μέλος")}</Link>
      </p>
      {asked && (
        <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200">
          <p className="font-medium">📝 {t("Το μέλος συμπλήρωσε το ερωτηματολόγιο στις {date}. Η φόρμα έχει τις απαντήσεις του: ελέγξτε τις και δημιουργήστε το πρόγραμμα.", { date: date(asked.created_at.slice(0, 10)) })}</p>
          {asked.note && <p className="mt-1 italic">“{asked.note}”</p>}
        </div>
      )}
      <Generator
        memberId={id}
        initial={initial}
        consentGiven={!!saved.data?.health_consent_at || !!asked?.health_consent_at}
        ageFromCard={!!member.birth_date}
        templates={(templates.data ?? []).map((x) => ({ id: x.id, name: x.name, profile: x.profile as Partial<Profile> }))}
        exercises={(exercises.data ?? []).map((e) => ({ key: e.name_en!, label: exerciseName(e, lang) }))}
        L={generatorLabels(t)}
      />
    </>
  );
}
