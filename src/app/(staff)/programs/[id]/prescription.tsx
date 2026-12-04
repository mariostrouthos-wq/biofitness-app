import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/core";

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
export async function PrescriptionFields({ value = EMPTY }: { value?: Prescription }) {
  const { t } = await getI18n();
  return (
    <>
      <Field label={t("Σετ")} name="sets" type="number" min={1} defaultValue={value.sets ?? ""} />
      <Field label={t("Επαναλήψεις")} name="reps" defaultValue={value.reps ?? ""} placeholder={t("π.χ. 8-12")} />
      <Field label={t("Χρόνος")} name="duration" defaultValue={value.duration ?? ""} placeholder={t("π.χ. 30″ ή 5′")} />
      <Field label={t("Βάρος / ένταση")} name="load" defaultValue={value.load ?? ""} placeholder={t("π.χ. 20 kg, 70%, RPE 8")} />
      <Field label={t("Απόσταση")} name="distance" defaultValue={value.distance ?? ""} placeholder={t("π.χ. 400 m")} />
      <Field label={t("Ρυθμός (tempo)")} name="tempo" defaultValue={value.tempo ?? ""} placeholder={t("π.χ. 3-1-1")} />
      <Field label={t("Διάλειμμα (″)")} name="rest_seconds" type="number" min={0} defaultValue={value.rest_seconds ?? ""} />
      <Field label={t("Υπερσειρά")} name="superset" defaultValue={value.superset ?? ""} placeholder={t("π.χ. A")} maxLength={3} />
      <div className="sm:col-span-4"><Field label={t("Σημείωση")} name="note" defaultValue={value.note ?? ""} placeholder={t("π.χ. κάθε πλευρά, αργή κατάβαση")} /></div>
    </>
  );
}

/** One-line summary like 3 × 10 · 30″ · 20 kg · διάλειμμα 60″ (in the chosen language when t is given). */
export function prescriptionParts(p: Prescription, t: T = (s) => s ?? "") {
  const parts: string[] = [];
  if (p.reps) parts.push(`${p.sets ?? 1} × ${t(p.reps)}`);
  if (p.duration) parts.push(p.sets && !p.reps ? `${p.sets} × ${t(p.duration)}` : t(p.duration));
  if (p.distance) parts.push(p.sets && p.sets > 1 && !p.reps && !p.duration ? `${p.sets} × ${t(p.distance)}` : t(p.distance));
  if (p.sets && !p.reps && !p.duration && !p.distance) parts.push(t("{n} σετ", { n: p.sets }));
  if (p.load) parts.push(t(p.load));
  if (p.tempo) parts.push(`${t("ρυθμός")} ${p.tempo}`);
  if (p.rest_seconds != null) parts.push(`${t("διάλειμμα")} ${p.rest_seconds}″`);
  return parts;
}
