import { Field } from "@/components/ui";

export type Prescription = {
  sets: number | null;
  reps: string | null;
  duration: string | null;
  distance: string | null;
  load: string | null;
  tempo: string | null;
  rest_seconds: number | null;
  superset: string | null;
  note: string | null;
};

const EMPTY: Prescription = { sets: 3, reps: "10", duration: null, distance: null, load: null, tempo: null, rest_seconds: 60, superset: null, note: null };

/** The per-exercise fields (sets, reps, time, distance, load, tempo, rest, superset, note) shared by the add and edit forms. */
export function PrescriptionFields({ value = EMPTY }: { value?: Prescription }) {
  return (
    <>
      <Field label="Σετ" name="sets" type="number" min={1} defaultValue={value.sets ?? ""} />
      <Field label="Επαναλήψεις" name="reps" defaultValue={value.reps ?? ""} placeholder="π.χ. 8-12" />
      <Field label="Χρόνος" name="duration" defaultValue={value.duration ?? ""} placeholder="π.χ. 30″ ή 5′" />
      <Field label="Βάρος / ένταση" name="load" defaultValue={value.load ?? ""} placeholder="π.χ. 20 kg, 70%, RPE 8" />
      <Field label="Απόσταση" name="distance" defaultValue={value.distance ?? ""} placeholder="π.χ. 400 m" />
      <Field label="Ρυθμός (tempo)" name="tempo" defaultValue={value.tempo ?? ""} placeholder="π.χ. 3-1-1" />
      <Field label="Διάλειμμα (″)" name="rest_seconds" type="number" min={0} defaultValue={value.rest_seconds ?? ""} />
      <Field label="Υπερσειρά" name="superset" defaultValue={value.superset ?? ""} placeholder="π.χ. A" maxLength={3} />
      <div className="sm:col-span-4"><Field label="Σημείωση" name="note" defaultValue={value.note ?? ""} placeholder="π.χ. κάθε πλευρά, αργή κατάβαση" /></div>
    </>
  );
}

/** One-line summary like "3 × 10 · 30″ · 20 kg · διάλειμμα 60″". */
export function prescriptionParts(p: Prescription) {
  const parts: string[] = [];
  if (p.reps) parts.push(`${p.sets ?? 1} × ${p.reps}`);
  if (p.duration) parts.push(p.sets && !p.reps ? `${p.sets} × ${p.duration}` : p.duration);
  if (p.sets && !p.reps && !p.duration) parts.push(`${p.sets} σετ`);
  if (p.distance) parts.push(p.distance);
  if (p.load) parts.push(p.load);
  if (p.tempo) parts.push(`ρυθμός ${p.tempo}`);
  if (p.rest_seconds != null) parts.push(`διάλειμμα ${p.rest_seconds}″`);
  return parts;
}
