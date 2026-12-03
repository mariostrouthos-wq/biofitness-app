import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, Field, PageTitle, Select, TextArea } from "@/components/ui";
import { Badge, goals, levelLabel, levels, muscleGroups } from "@/lib/library";
import { addDay, addProgramExercise, deleteDay, deleteProgram, duplicateProgram, removeProgramExercise, updateProgramInfo } from "../actions";

type Row = {
  id: string;
  position: number;
  sets: number | null;
  reps: string | null;
  rest_seconds: number | null;
  note: string | null;
  exercises: { id: string; name: string; youtube_url: string | null };
};
type Day = { id: string; week: number; day: number; title: string | null; program_exercises: Row[] };

export default async function ProgramPage({ params, searchParams }: PageProps<"/programs/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: program } = await supabase
    .from("programs")
    .select("id, name, description, is_template, library_key, level, goal, sport, condition, days_per_week, duration_weeks, notes, members(id, full_name), program_days(id, week, day, title, program_exercises(id, position, sets, reps, rest_seconds, note, exercises(id, name, youtube_url)))")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();
  const { data: exercises } = await supabase.from("exercises").select("id, name, muscle_group").order("name").range(0, 4999);
  const byGroup = new Map<string, { id: string; name: string }[]>();
  for (const e of exercises ?? []) {
    const g = e.muscle_group ?? "Άλλες";
    byGroup.set(g, [...(byGroup.get(g) ?? []), e]);
  }
  const groupOrder = [...new Set([...muscleGroups, ...byGroup.keys()])].filter((g) => byGroup.has(g));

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
              {d.program_exercises.sort((a, b) => a.position - b.position).map((r, i) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className="w-6 text-zinc-400">{i + 1}.</span>
                  <Link href={`/exercises/${r.exercises.id}`} className="font-medium underline">{r.exercises.name}</Link>
                  {r.exercises.youtube_url && <a href={r.exercises.youtube_url} target="_blank" rel="noreferrer" className="text-xs text-red-600">▶ YouTube</a>}
                  <span>{r.sets ?? "—"} × {r.reps ?? "—"}</span>
                  {r.rest_seconds != null && <span className="text-zinc-500">διάλειμμα {r.rest_seconds}″</span>}
                  {r.note && <span className="text-zinc-500">{r.note}</span>}
                  <form action={removeProgramExercise.bind(null, id, r.id)} className="ml-auto"><button className="text-xs text-red-600 underline">Αφαίρεση</button></form>
                </li>
              ))}
              {!d.program_exercises.length && <li className="py-2 text-zinc-500">Καμία άσκηση ακόμα.</li>}
            </ol>
            <form action={addProgramExercise.bind(null, id, d.id)} className="grid gap-2 sm:grid-cols-6 sm:items-end">
              <div className="sm:col-span-2">
                <Select label="Άσκηση" name="exercise_id" required>
                  {groupOrder.map((g) => (
                    <optgroup key={g} label={g}>
                      {byGroup.get(g)!.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </optgroup>
                  ))}
                </Select>
              </div>
              <Field label="Σετ" name="sets" type="number" min={1} defaultValue={3} />
              <Field label="Επαναλήψεις" name="reps" defaultValue="10" placeholder="π.χ. 8-12" />
              <Field label="Διάλειμμα (″)" name="rest_seconds" type="number" min={0} defaultValue={60} />
              <Button type="submit">Προσθήκη</Button>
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
