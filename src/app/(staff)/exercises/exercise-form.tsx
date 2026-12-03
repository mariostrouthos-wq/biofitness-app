import { Button, Field, TextArea } from "@/components/ui";

export const muscleGroups = ["Στήθος", "Πλάτη", "Ώμοι", "Δικέφαλα", "Τρικέφαλα", "Πόδια", "Γλουτοί", "Κοιλιακοί", "Ολόσωμη", "Καρδιο", "Κινητικότητα"];

type Exercise = { name: string; muscle_group: string | null; youtube_url: string | null; instructions: string | null };

export function ExerciseForm({ action, exercise }: { action: (fd: FormData) => Promise<void>; exercise?: Exercise }) {
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label="Όνομα άσκησης *" name="name" required defaultValue={exercise?.name} />
      <Field label="Μυϊκή ομάδα" name="muscle_group" list="muscle-groups" defaultValue={exercise?.muscle_group ?? ""} />
      <datalist id="muscle-groups">{muscleGroups.map((g) => <option key={g} value={g} />)}</datalist>
      <div className="sm:col-span-2">
        <Field label="Σύνδεσμος YouTube" name="youtube_url" type="url" placeholder="https://www.youtube.com/watch?v=..." defaultValue={exercise?.youtube_url ?? ""} />
      </div>
      <div className="sm:col-span-2"><TextArea label="Οδηγίες εκτέλεσης" name="instructions" rows={3} defaultValue={exercise?.instructions ?? ""} /></div>
      <div><Button type="submit">Αποθήκευση</Button></div>
    </form>
  );
}
