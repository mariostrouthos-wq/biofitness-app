import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { contentLang } from "@/lib/i18n/core";
import { requireMember } from "@/lib/member";
import { formSnapshot, HEALTH_FORM_VERSION } from "@/lib/health-form";
import { getMyGym } from "@/lib/gym";
import { NotLinked } from "../not-linked";
import { HealthForm } from "./health-form";
import { SignedDeclaration } from "@/components/health-declaration";
import { LangSwitch } from "@/components/lang-switch";

/** The health declaration: every member signs it before using the app (and again when the form changes). */
export default async function HealthPage({ searchParams }: PageProps<"/me/health">) {
  const { signed } = await searchParams;
  const { t, lang: uiLang } = await getI18n();
  const lang = contentLang(uiLang);
  const { supabase, member, profile } = await requireMember({ health: false });
  if (!member) return <NotLinked email={profile.email} />;

  const { data: last } = await supabase
    .from("health_declarations")
    .select("form_version, form, answers, has_risk, details, medications, doctor_clearance, guardian, emergency_name, emergency_phone, signer_name, signature, signed_at")
    .eq("member_id", member.id)
    .order("signed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (last?.form_version === HEALTH_FORM_VERSION) {
    return (
      <div className="space-y-4">
        {signed && (
          <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            ✅ {t("Ευχαριστούμε! Η κάρτα υγείας σου υπογράφηκε και αποθηκεύτηκε.")}
          </p>
        )}
        <Link href="/me" className="block rounded-xl bg-emerald-600 px-5 py-3 text-center font-semibold text-white">{t("Συνέχεια στην εφαρμογή")} →</Link>
        <SignedDeclaration d={last} />
      </div>
    );
  }

  const form = formSnapshot(lang, (await getMyGym()).name);
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold">📋 {form.title}</h1>
        <LangSwitch />
      </div>
      {last && (
        <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          {t("Η κάρτα υγείας άλλαξε. Συμπλήρωσέ την και υπόγραψέ την ξανά.")}
        </p>
      )}
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{form.intro}</p>
      <HealthForm
        form={form}
        fullName={member.full_name}
        L={{
          yes: t("ΝΑΙ"),
          no: t("ΟΧΙ"),
          medications: t("Ποια φάρμακα παίρνεις;"),
          medicationsHint: t("Ποια φάρμακα παίρνεις και για ποιο λόγο;"),
          clearance: t("Έχεις έγκριση από γιατρό ότι μπορείς να γυμναστείς;"),
          guardian: t("Το μέλος είναι κάτω των 18: υπογράφω ως γονέας ή κηδεμόνας"),
          guardianName: t("Ονοματεπώνυμο γονέα ή κηδεμόνα"),
          riskNote: t("Απάντησες ΝΑΙ σε κάποια ερώτηση. Μπορείς να υπογράψεις, αλλά μίλησε με τον γιατρό σου πριν αυξήσεις την άσκηση. Ο προπονητής σου θα το δει."),
          details: t("Πες μας λίγα λόγια (τι, από πότε, αν παίρνεις φάρμακα)"),
          detailsHint: t("π.χ. Πίεση από το 2020, παίρνω χάπι κάθε πρωί"),
          emergency: t("Άτομο επικοινωνίας σε περίπτωση ανάγκης"),
          emergencyName: t("Όνομα"),
          emergencyPhone: t("Τηλέφωνο"),
          declare: t("Δηλώσεις"),
          name: t("Ονοματεπώνυμο"),
          sign: t("Υπογραφή"),
          signHint: t("Υπόγραψε με το δάχτυλο ή το ποντίκι"),
          clear: t("Καθαρισμός"),
          submit: t("Υπογραφή και αποθήκευση"),
          sending: t("Αποθήκευση…"),
          progress: t("Συμπληρώθηκαν {done} από {total}. Γίνεται μία φορά."),
        }}
      />
    </div>
  );
}
