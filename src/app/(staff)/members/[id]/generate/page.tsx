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
  const { t, lang } = await getI18n();
  const { id } = await params;
  const { supabase } = await requireStaff();
  const { data: member } = await supabase.from("members").select("id, full_name, birth_date").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [saved, measurement, exercises] = await Promise.all([
    // Before the new SQL is run this table does not exist: the form still works, it just starts empty.
    supabase.from("member_profiles").select("profile, health, health_consent_at").eq("member_id", id).maybeSingle(),
    supabase.from("measurements").select("weight_kg").eq("member_id", id).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("exercises").select("name, name_en").in("name_en", ENGINE_EXERCISES).order("name"),
  ]);

  const stored = saved.data ? joinProfile(saved.data.profile, saved.data.health) : null;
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
      <Generator
        memberId={id}
        initial={initial}
        consentGiven={!!saved.data?.health_consent_at}
        ageFromCard={!!member.birth_date}
        exercises={(exercises.data ?? []).map((e) => ({ key: e.name_en!, label: exerciseName(e, lang) }))}
        L={generatorLabels(t)}
      />
    </>
  );
}
