import { getI18n } from "@/lib/i18n/server";
import type { FormSnapshot } from "@/lib/health-form";

export type DeclarationRow = {
  form_version: string;
  form: unknown;
  answers: unknown;
  has_risk: boolean;
  details: string | null;
  medications?: string | null;
  doctor_clearance?: boolean | null;
  guardian?: boolean;
  emergency_name: string | null;
  emergency_phone: string | null;
  signer_name: string;
  signature: string;
  signed_at: string;
  ip?: string | null;
  user_agent?: string | null;
};

/** A signed health declaration, shown exactly as the member saw and signed it (the saved text, not today's form). */
export async function SignedDeclaration({ d, audit = false }: { d: DeclarationRow; audit?: boolean }) {
  const { t, dateTime } = await getI18n();
  const form = d.form as FormSnapshot;
  const answers = (d.answers ?? {}) as Record<string, boolean>;
  return (
    <article className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 text-sm dark:border-zinc-800 dark:bg-zinc-900 print:border-0 print:p-0">
      <header>
        <h2 className="text-xl font-semibold">{form.title}</h2>
        <p className="text-zinc-500">{form.intro}</p>
      </header>
      {d.has_risk && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-200">⚠️ {t("Απάντησε ΝΑΙ σε τουλάχιστον μία ερώτηση.")}</p>
      )}
      {(form.sections ?? [{ id: "", title: "" }]).map((sec) => (
        <section key={sec.id}>
          {sec.title && <h3 className="mb-1 font-semibold">{sec.title}</h3>}
          <ol className="space-y-2">
            {form.questions.filter((q) => !sec.id || q.section === sec.id).map((q) => (
              <li key={q.id} className="flex justify-between gap-4 border-b border-zinc-100 pb-2 dark:border-zinc-800">
                <span>{form.questions.indexOf(q) + 1}. {q.text}</span>
                <strong className={answers[q.id] ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}>
                  {answers[q.id] ? t("ΝΑΙ") : t("ΟΧΙ")}
                </strong>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {d.medications && <p><span className="font-medium">{t("Φάρμακα")}:</span> {d.medications}</p>}
      {d.details && <p><span className="font-medium">{t("Λεπτομέρειες")}:</span> {d.details}</p>}
      {d.doctor_clearance != null && (
        <p><span className="font-medium">{t("Έγκριση γιατρού")}:</span> {d.doctor_clearance ? t("ΝΑΙ") : t("ΟΧΙ")}</p>
      )}
      {(d.emergency_name || d.emergency_phone) && (
        <p><span className="font-medium">{t("Επαφή έκτακτης ανάγκης")}:</span> {[d.emergency_name, d.emergency_phone].filter(Boolean).join(" · ")}</p>
      )}
      <ul className="space-y-1">
        {form.declarations.map((x) => <li key={x.id}>☑ {x.text}</li>)}
      </ul>
      <footer className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <div>
          <p className="font-medium">{d.signer_name}</p>
          {d.guardian && <p className="text-zinc-500">{t("Υπογραφή γονέα ή κηδεμόνα (ανήλικο μέλος)")}</p>}
          <p className="text-zinc-500">{t("Υπογράφηκε ηλεκτρονικά στις {date}", { date: dateTime(d.signed_at) })}</p>
          <p className="text-xs text-zinc-400">{t("Έκδοση φόρμας")}: {d.form_version}</p>
          {audit && (d.ip || d.user_agent) && <p className="max-w-md text-xs text-zinc-400">IP {d.ip ?? "—"} · {d.user_agent ?? ""}</p>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- a stored data URL, not a remote image */}
        <img src={d.signature} alt={t("Υπογραφή")} className="h-24 rounded-lg border border-zinc-200 bg-white dark:border-zinc-700" />
      </footer>
    </article>
  );
}
