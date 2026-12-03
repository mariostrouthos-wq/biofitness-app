import { Button, Field, Select, TextArea } from "@/components/ui";
import { categories, levels, muscleGroups } from "@/lib/library";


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

export function ExerciseForm({ action, exercise }: { action: (fd: FormData) => Promise<void>; exercise?: Exercise }) {
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label="Όνομα άσκησης *" name="name" required defaultValue={exercise?.name} />
      <Field label="Αγγλικό όνομα" name="name_en" defaultValue={exercise?.name_en ?? ""} placeholder="π.χ. Back Squat" />
      <Field label="Κύρια μυϊκή ομάδα" name="muscle_group" list="muscle-groups" defaultValue={exercise?.muscle_group ?? ""} />
      <Field label="Δευτερεύοντες μύες (με κόμμα)" name="secondary_muscles" defaultValue={exercise?.secondary_muscles?.join(", ") ?? ""} placeholder="π.χ. Γλουτοί, Μέση" />
      <datalist id="muscle-groups">{muscleGroups.map((g) => <option key={g} value={g} />)}</datalist>
      <Field label="Εξοπλισμός" name="equipment" defaultValue={exercise?.equipment ?? ""} placeholder="π.χ. Αλτήρες" />
      <Select label="Επίπεδο" name="level" defaultValue={exercise?.level ?? ""}>
        <option value="">—</option>
        {Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </Select>
      <Select label="Κατηγορία" name="category" defaultValue={exercise?.category ?? ""}>
        <option value="">—</option>
        {categories.map((c) => <option key={c}>{c}</option>)}
      </Select>
      <Field label="Σύνδεσμος YouTube" name="youtube_url" type="url" placeholder="https://www.youtube.com/watch?v=..." defaultValue={exercise?.youtube_url ?? ""} />
      <div className="sm:col-span-2"><TextArea label="Οδηγίες εκτέλεσης" name="instructions" rows={3} defaultValue={exercise?.instructions ?? ""} /></div>
      <div><Button type="submit">Αποθήκευση</Button></div>
    </form>
  );
}
