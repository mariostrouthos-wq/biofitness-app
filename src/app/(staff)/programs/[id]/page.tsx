import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, Field, PageTitle, Select, TextArea } from "@/components/ui";
import { Badge, goals, levelLabel, levels } from "@/lib/library";
import { addDay, addProgramExercise, deleteDay, deleteProgram, duplicateProgram, moveProgramExercise, removeProgramExercise, updateProgramExercise, updateProgramInfo } from "../actions";
import { ExercisePicker } from "./exercise-picker";
import { PrescriptionFields, prescriptionParts, type Prescription } from "./prescription";

type Row = Prescription & {
  id: string;
  position: number;
  exercises: { id: string; name: string; youtube_url: string | null; image_urls: string[] | null };
};
type Day = { id: string; week: number; day: number; title: string | null; program_exercises: Row[] };

export default async function ProgramPage({ params, searchParams }: PageProps<"/programs/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: program } = await supabase
    .from("programs")
    .select("id, name, description, is_template, library_key, level, goal, sport, condition, days_per_week, duration_weeks, notes, members(id, full_name), program_days(id, week, day, title, program_exercises(id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset, exercises(id, name, youtube_url, image_urls)))")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();
  const { data: exercises } = await supabase.from("exercises").select("id, name, name_en, muscle_group, equipment").order("name").range(0, 4999);

  const member = program.members as unknown as { id: string; full_name: string } | null;
  const days = (program.program_days as unknown as Day[]).sort((a, b) => a.week - b.week || a.day - b.day);
  const last = days.at(-1);

  return (
    <>
      <PageTitle
        action={
          <div className="flex gap-2">
            <form action={duplicateProgram.bind(null, id)}><Button variant="ghost" type="submit">Αντίγραφο για προσαρμογή</Button></form>
            <form action={deleteProgram.bind(null, id)}><Button variant="ghost" type="submit">Διαγραφή</Button></form>
          </div>
        }
      >
        {program.name}
      </PageTitle>
      <div className="-mt-3 mb-3 flex flex-wrap gap-1.5">
        {levelLabel(program.level) && <Badge tone="sky">{levelLabel(program.level)}</Badge>}
        {program.goal && <Badge tone="emerald">{program.goal}</Badge>}
        {program.sport && <Badge>{program.sport}</Badge>}
        {program.condition && <Badge tone="amber">{program.condition}</Badge>}
        {program.days_per_week && <Badge>{program.days_per_week} φορές/εβδομάδα</Badge>}
        {program.duration_weeks && <Badge>{program.duration_weeks} εβδομάδες</Badge>}
      </div>
      {program.description && <p className="mb-3 max-w-3xl text-sm text-zinc-700 dark:text-zinc-300">{program.description}</p>}
      {program.notes && (
        <p className="mb-4 max-w-3xl rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ⚠️ {program.notes}
        </p>
      )}
      {member && (
        <p className="-mt-4 mb-4 text-sm text-zinc-600">
          Προσωπικό πρόγραμμα του <Link className="underline" href={`/members/${member.id}`}>{member.full_name}</Link>
        </p>
      )}
      <ErrorNote message={typeof error === "string" ? error : null} />
      {!exercises?.length && (
        <p className="mb-4 text-sm text-zinc-500">Προσθέστε πρώτα ασκήσεις στο <Link className="underline" href="/exercises">ασκησιολόγιο</Link>.</p>
      )}

      <div className="space-y-4">
        {days.map((d) => (
          <Card
            key={d.id}
            title={
              <span className="flex items-center justify-between">
                <span>Εβδομάδα {d.week} · {d.title ?? `Ημέρα ${d.day}`}</span>
                <form action={deleteDay.bind(null, id, d.id)}><button className="text-xs font-normal text-red-600 underline">Διαγραφή ημέρας</button></form>
              </span>
            }
          >
            <ol className="mb-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {d.program_exercises.sort((x, y) => x.position - y.position).map((r, i, all) => {
                const thumb = r.exercises.image_urls?.[0];
                return (
                  <li key={r.id} className={`py-2 ${r.superset ? "border-l-2 border-l-violet-400 pl-2" : ""}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="w-6 text-zinc-400">{i + 1}.</span>
                      {thumb && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" className="h-10 w-14 rounded object-cover" loading="lazy" />
                      )}
                      {r.superset && <Badge tone="violet">Υπερσειρά {r.superset}</Badge>}
                      <Link href={`/exercises/${r.exercises.id}`} className="font-medium underline">{r.exercises.name}</Link>
                      {r.exercises.youtube_url && <a href={r.exercises.youtube_url} target="_blank" rel="noreferrer" className="text-xs text-red-600">▶ YouTube</a>}
                      <span>{prescriptionParts(r).join(" · ")}</span>
                      {r.note && <span className="text-zinc-500">{r.note}</span>}
                      <span className="ml-auto flex items-center gap-2 text-xs">
                        {i > 0 && <form action={moveProgramExercise.bind(null, id, d.id, r.id, -1)}><button title="Πάνω" className="px-1 text-zinc-500 hover:text-zinc-900">↑</button></form>}
                        {i < all.length - 1 && <form action={moveProgramExercise.bind(null, id, d.id, r.id, 1)}><button title="Κάτω" className="px-1 text-zinc-500 hover:text-zinc-900">↓</button></form>}
                        <form action={removeProgramExercise.bind(null, id, r.id)}><button className="text-red-600 underline">Αφαίρεση</button></form>
                      </span>
                    </div>
                    <details className="mt-1 pl-9">
                      <summary className="cursor-pointer text-xs text-emerald-700 dark:text-emerald-400">Αλλαγή σετ, επαναλήψεων, χρόνου…</summary>
                      <form action={updateProgramExercise.bind(null, id, r.id)} className="mt-2 grid gap-2 sm:grid-cols-4 sm:items-end">
                        <PrescriptionFields value={r} />
                        <Button type="submit">Αποθήκευση</Button>
                      </form>
                    </details>
                  </li>
                );
              })}
              {!d.program_exercises.length && <li className="py-2 text-zinc-500">Καμία άσκηση ακόμα.</li>}
            </ol>
            <form action={addProgramExercise.bind(null, id, d.id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
              <div className="sm:col-span-4"><ExercisePicker options={exercises ?? []} /></div>
              <PrescriptionFields />
              <Button type="submit">Προσθήκη άσκησης</Button>
            </form>
          </Card>
        ))}
      </div>

      <div className="mt-4">
        <Card title="Νέα ημέρα">
          <form action={addDay.bind(null, id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
            <Field label="Εβδομάδα" name="week" type="number" min={1} defaultValue={last?.week ?? 1} />
            <Field label="Ημέρα" name="day" type="number" min={1} defaultValue={(last?.day ?? 0) + 1} />
            <Field label="Τίτλος" name="title" placeholder="π.χ. Πόδια" />
            <Button type="submit">Προσθήκη ημέρας</Button>
          </form>
        </Card>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">Στοιχεία προγράμματος</summary>
        <div className="mt-3">
          <Card>
            <form action={updateProgramInfo.bind(null, id)} className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3"><Field label="Όνομα *" name="name" required defaultValue={program.name} /></div>
              <Select label="Επίπεδο" name="level" defaultValue={program.level ?? ""}>
                <option value="">—</option>
                {Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Select label="Στόχος" name="goal" defaultValue={program.goal ?? ""}>
                <option value="">—</option>
                {goals.map((g) => <option key={g}>{g}</option>)}
              </Select>
              <Field label="Άθλημα" name="sport" defaultValue={program.sport ?? ""} placeholder="π.χ. Ποδόσφαιρο" />
              <Field label="Πάθηση / ομάδα" name="condition" defaultValue={program.condition ?? ""} placeholder="π.χ. Πόνος μέσης" />
              <Field label="Φορές την εβδομάδα" name="days_per_week" type="number" min={1} max={7} defaultValue={program.days_per_week ?? ""} />
              <Field label="Διάρκεια (εβδομάδες)" name="duration_weeks" type="number" min={1} defaultValue={program.duration_weeks ?? ""} />
              <div className="sm:col-span-3"><TextArea label="Περιγραφή" name="description" rows={2} defaultValue={program.description ?? ""} /></div>
              <div className="sm:col-span-3"><TextArea label="Σημειώσεις ασφαλείας" name="notes" rows={2} defaultValue={program.notes ?? ""} /></div>
              <div><Button type="submit">Αποθήκευση</Button></div>
            </form>
          </Card>
        </div>
      </details>
    </>
  );
}
