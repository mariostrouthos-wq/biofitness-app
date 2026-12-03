import { Button, Field, Select, TextArea } from "@/components/ui";
import { categories, levels, muscleGroups } from "@/lib/library";
import { getI18n } from "@/lib/i18n/server";


type Exercise = {
  name: string;
  name_en?: string | null;
  muscle_group: string | null;
  secondary_muscles?: string[] | null;
  equipment?: string | null;
  level?: string | null;
  category?: string | null;
  youtube_url: string | null;
  instructions: string | null;
};

export async function ExerciseForm({ action, exercise }: { action: (fd: FormData) => Promise<void>; exercise?: Exercise }) {
  const { t } = await getI18n();
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label={t("Όνομα άσκησης *")} name="name" required defaultValue={exercise?.name} />
      <Field label={t("Αγγλικό όνομα")} name="name_en" defaultValue={exercise?.name_en ?? ""} placeholder={t("π.χ. Back Squat")} />
      <Field label={t("Κύρια μυϊκή ομάδα")} name="muscle_group" list="muscle-groups" defaultValue={exercise?.muscle_group ?? ""} />
      <Field label={t("Δευτερεύοντες μύες (με κόμμα)")} name="secondary_muscles" defaultValue={exercise?.secondary_muscles?.join(", ") ?? ""} placeholder={t("π.χ. Γλουτοί, Μέση")} />
      <datalist id="muscle-groups">{muscleGroups.map((g) => <option key={g} value={g} />)}</datalist>
      <Field label={t("Εξοπλισμός")} name="equipment" defaultValue={exercise?.equipment ?? ""} placeholder={t("π.χ. Αλτήρες")} />
      <Select label={t("Επίπεδο")} name="level" defaultValue={exercise?.level ?? ""}>
        <option value="">—</option>
        {Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
      </Select>
      <Select label={t("Κατηγορία")} name="category" defaultValue={exercise?.category ?? ""}>
        <option value="">—</option>
        {categories.map((c) => <option key={c} value={c}>{t(c)}</option>)}
      </Select>
      <Field label={t("Σύνδεσμος YouTube")} name="youtube_url" type="url" placeholder="https://www.youtube.com/watch?v=..." defaultValue={exercise?.youtube_url ?? ""} />
      <div className="sm:col-span-2"><TextArea label={t("Οδηγίες εκτέλεσης")} name="instructions" rows={3} defaultValue={exercise?.instructions ?? ""} /></div>
      <div><Button type="submit">{t("Αποθήκευση")}</Button></div>
    </form>
  );
}
