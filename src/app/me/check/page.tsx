import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { currentPlan, requireMember } from "@/lib/member";
import { DEFAULT_PROFILE, joinProfile, type Profile } from "@/lib/engine";
import { generatorLabels } from "@/app/(staff)/members/[id]/generate/labels";
import { NotLinked } from "../not-linked";
import { Questionnaire } from "./questionnaire";

/** The member's questionnaire and strength tests. The coach reviews them before the program changes. */
export default async function CheckPage() {
  const { t, lang, date } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;

  const [plan, { data: last }, { data: tests }] = await Promise.all([
    currentPlan(supabase, member.id),
    supabase.from("profile_requests").select("profile, health, status, created_at").eq("member_id", member.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("fitness_tests").select("weight_kg, reps, tested_on, exercises(name, name_en)").eq("member_id", member.id).order("tested_on", { ascending: false }).limit(8),
  ]);
  const initial: Profile = last ? { ...DEFAULT_PROFILE, ...joinProfile(last.profile, last.health) } : DEFAULT_PROFILE;

  // Exercises of the current program that are done with weights and reps: the ones a strength test helps.
  const seen = new Set<string>();
  const testable: { id: string; label: string }[] = [];
  for (const d of plan?.days ?? []) {
    for (const r of d.program_exercises) {
      if (!r.reps || r.duration || seen.has(r.exercises.id) || !/RIR|kg/i.test(r.load ?? "")) continue;
      seen.add(r.exercises.id);
      testable.push({ id: r.exercises.id, label: exerciseName(r.exercises, lang) });
    }
  }

  const L = generatorLabels(t);
  return (
    <div className="space-y-4">
      <Link href="/me" className="text-sm text-zinc-500">← {t("Πίσω")}</Link>
      <h1 className="text-2xl font-semibold">{t("Ερωτηματολόγιο και τεστ")}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {t("Απάντησε όσο πιο σωστά μπορείς. Ο προπονητής σου θα τα ελέγξει και θα σου φτιάξει ή θα προσαρμόσει το πρόγραμμα. Καλό είναι να το ξανασυμπληρώνεις κάθε 4-6 εβδομάδες.")}
      </p>
      {last?.status === "pending" && (
        <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          ⏳ {t("Έστειλες ερωτηματολόγιο στις {date}. Ο προπονητής σου το ελέγχει. Αν το ξαναστείλεις, θα δει το νεότερο.", { date: date(last.created_at.slice(0, 10)) })}
        </p>
      )}
      <Questionnaire
        initial={initial}
        testable={testable}
        L={{
          ...L,
          s: {
            ...L.s,
            parq: t("Έχεις κάποιο από αυτά: πρόβλημα καρδιάς, πόνο στο στήθος, ζάλη ή λιποθυμία, φάρμακα για την πίεση ή την καρδιά;"),
            cleared: t("Έχω έγκριση γιατρού για άσκηση"),
            consent: t("Συμφωνώ να αποθηκευτούν τα στοιχεία υγείας μου, για να φτιαχτεί σωστά το πρόγραμμά μου."),
            consentNeeded: t("Για τα στοιχεία υγείας χρειάζεται η συγκατάθεσή σου."),
            years: t("Πόσα χρόνια γυμνάζεσαι;"),
            focus: t("Τι θέλεις να βελτιώσεις περισσότερο;"),
          },
          q: {
            tests: t("Τεστ δύναμης (προαιρετικά)"),
            testsHint: t("Κάνε ένα σετ με βάρος που σηκώνεις 3-10 φορές με καλή τεχνική, μέχρι να μείνουν 1-2 επαναλήψεις ακόμα. Γράψε το βάρος και τις επαναλήψεις. Από αυτά βγαίνει το σωστό βάρος για το πρόγραμμά σου."),
            exercise: t("Άσκηση"), kg: "kg", reps: t("Επαν."), addTest: t("+ Άλλο τεστ"),
            noTestable: t("Τα τεστ δύναμης γίνονται στις ασκήσεις του προγράμματός σου, όταν έχεις πρόγραμμα."),
            note: t("Κάτι άλλο που πρέπει να ξέρει ο προπονητής; (προαιρετικά)"),
            send: t("Αποστολή στον προπονητή"), sending: t("Αποστολή…"),
            sent: t("Στάλθηκε! Ο προπονητής σου θα το ελέγξει και θα σε ενημερώσει."),
            lastTests: t("Τελευταία τεστ"),
          },
        }}
        lastTests={(tests ?? []).map((x) => {
          const e = x.exercises as unknown as { name: string; name_en: string | null } | null;
          return `${e ? exerciseName(e, lang) : "—"}: ${x.weight_kg} kg × ${x.reps} · ${date(x.tested_on)}`;
        })}
      />
    </div>
  );
}
