import { Button, Field, Select, TextArea } from "@/components/ui";
import { goals, programLevels } from "@/lib/library";
import { getI18n } from "@/lib/i18n/server";
import { createProgram } from "./actions";

/**
 * One form for a new program: name, times per week, duration, level, goal and the day titles.
 * With a memberId it becomes that member's personal program; otherwise a reusable template.
 */
export async function NewProgramForm({ memberId }: { memberId?: string }) {
  const { t } = await getI18n();
  return (
    <form action={createProgram} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      {memberId && <input type="hidden" name="member_id" value={memberId} />}
      <div className="sm:col-span-4"><Field label={t("Όνομα προγράμματος *")} name="name" required placeholder={t("π.χ. Full body αρχάριοι")} /></div>
      <Select label={t("Ημέρες την εβδομάδα")} name="days_per_week" defaultValue="3">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
      </Select>
      <Field label={t("Διάρκεια (εβδομάδες)")} name="duration_weeks" type="number" min={1} max={52} defaultValue={8} />
      <Select label={t("Επίπεδο")} name="level" defaultValue="">
        <option value="">—</option>
        {Object.entries(programLevels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
      </Select>
      <Select label={t("Στόχος")} name="goal" defaultValue="">
        <option value="">—</option>
        {goals.map((g) => <option key={g} value={g}>{t(g)}</option>)}
      </Select>
      <div className="sm:col-span-4">
        <Field label={t("Τίτλοι ημερών (προαιρετικά, με κόμμα)")} name="day_titles" placeholder={t("π.χ. Πόδια, Στήθος & Πλάτη, Ώμοι & Χέρια")} />
      </div>
      <div className="sm:col-span-4"><TextArea label={t("Περιγραφή")} name="description" rows={2} /></div>
      <div className="sm:col-span-4 text-sm text-zinc-500">
        {t("Δημιουργούνται αμέσως οι ημέρες της εβδομάδας. Μετά προσθέτεις σε κάθε ημέρα ασκήσεις με σετ, επαναλήψεις, κιλά και διάλειμμα. Ο ασκούμενος κάνει τις ημέρες με τη σειρά, κάθε εβδομάδα, για όσες εβδομάδες όρισες.")}
      </div>
      <div><Button type="submit">{t("Δημιουργία προγράμματος")}</Button></div>
    </form>
  );
}
