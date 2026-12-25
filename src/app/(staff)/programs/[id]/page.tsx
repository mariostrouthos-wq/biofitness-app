import { MemberPicker } from "@/components/member-picker";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, Field, PageTitle, Select, TextArea, TextButton } from "@/components/ui";
import { Badge, LinkedText, goals, isRehabProtocol, levelLabel, programLevels, youtubeSearchUrl } from "@/lib/library";
import { addDay, addProgramExercise, assignTemplate, copyDay, copyWeek, deleteDay, deleteProgram, duplicateProgram, moveProgramExercise, removeProgramExercise, showWeek, updateDay, updateProgramExercise, updateProgramInfo } from "../actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ExercisePicker } from "./exercise-picker";
import { PrescriptionFields, prescriptionParts, type Prescription } from "./prescription";
import { getI18n } from "@/lib/i18n/server";
import { TrainingTabs } from "@/components/training-tabs";
import { cookies } from "next/headers";
import { exerciseName } from "@/lib/i18n/core";

type Row = Prescription & {
  id: string;
  position: number;
  exercises: { id: string; name: string; name_en: string | null; youtube_url: string | null; image_urls: string[] | null };
};
type Day = { id: string; week: number; day: number; title: string | null; program_exercises: Row[] };

export default async function ProgramPage({ params, searchParams }: PageProps<"/programs/[id]">) {
  const { t, lang } = await getI18n();
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: program } = await supabase
    .from("programs")
    .select("id, name, description, is_template, library_key, level, goal, sport, condition, days_per_week, duration_weeks, notes, members(id, full_name), program_days(id, week, day, title, program_exercises(id, position, sets, reps, rest_seconds, note, duration, distance, load, tempo, superset, exercises(id, name, name_en, youtube_url, image_urls)))")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();
  const [{ count: exerciseCount }, { data: activeMembers }] = await Promise.all([
    supabase.from("exercises").select("id", { count: "exact", head: true }),
    program.is_template ? supabase.from("members").select("id, full_name, phone, email").eq("status", "active").order("full_name").range(0, 4999) : Promise.resolve({ data: [] }),
  ]);

  const member = program.members as unknown as { id: string; full_name: string } | null;
  const days = (program.program_days as unknown as Day[]).sort((a, b) => a.week - b.week || a.day - b.day);
  const last = days.at(-1);
  const weeks = [...new Set(days.map((d) => d.week))];
  const nextWeek = (weeks.at(-1) ?? 0) + 1;
  const isRehab = isRehabProtocol(program.library_key);
  // Long programs (3+ weeks) show one week at a time; the choice is kept per program (see WeekTabs).
  const kept = (await cookies()).get("pweek")?.value?.split(":");
  const keptWeek = kept?.[0] === id ? kept[1] : undefined;
  const shownWeek = weeks.length < 3 || keptWeek === "all" ? null : weeks.includes(Number(keptWeek)) ? Number(keptWeek) : weeks[0];
  const shownDays = shownWeek == null ? days : days.filter((d) => d.week === shownWeek);

  return (
    <>
      <TrainingTabs active="programs" />
      <PageTitle
        action={
          <div className="flex gap-2">
            <Link href={`/programs/${id}/print`} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">{t("🖨 Εκτύπωση")}</Link>
            <form action={duplicateProgram.bind(null, id)}><Button variant="ghost" type="submit">{t("Αντίγραφο για προσαρμογή")}</Button></form>
            <form action={deleteProgram.bind(null, id)}>
              <ConfirmButton
                message={t("Να διαγραφεί οριστικά το πρόγραμμα «{name}» με όλες τις ημέρες και τις ασκήσεις του;", { name: t(program.name) })}
                className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
              >
                {t("Διαγραφή")}
              </ConfirmButton>
            </form>
          </div>
        }
      >
        {t(program.name)}
      </PageTitle>
      <div className="-mt-3 mb-3 flex flex-wrap gap-1.5">
        {levelLabel(program.level) && <Badge tone="sky">{t(levelLabel(program.level))}</Badge>}
        {program.goal && <Badge tone="emerald">{t(program.goal)}</Badge>}
        {program.sport && <Badge>{t(program.sport)}</Badge>}
        {program.condition && <Badge tone="amber">{t(program.condition)}</Badge>}
        {program.days_per_week && <Badge>{t("{n} φορές/εβδομάδα", { n: program.days_per_week })}</Badge>}
        {program.duration_weeks && <Badge>{t("{n} εβδομάδες", { n: program.duration_weeks })}</Badge>}
      </div>
      {program.description && <LinkedText text={t(program.description)} className="mb-3 max-w-3xl text-sm text-zinc-700 dark:text-zinc-300" />}
      {program.notes && (
        <p className="mb-4 max-w-3xl rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ⚠️ {t(program.notes)}
        </p>
      )}
      {program.is_template && !!activeMembers?.length && (
        <form action={assignTemplate.bind(null, id)} className="mb-4 flex max-w-xl flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <MemberPicker members={activeMembers} label={t("Ανάθεση σε μέλος")} searchPlaceholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")} noMatch={t("Κανένα μέλος δεν ταιριάζει")} />
          </div>
          <Button type="submit">{t("Ανάθεση")}</Button>
        </form>
      )}
      {member && (
        <p className="-mt-4 mb-4 text-sm text-zinc-600">
          {t("Προσωπικό πρόγραμμα του")} <Link className="underline" href={`/members/${member.id}`}>{member.full_name}</Link>
        </p>
      )}
      <details className="mb-4">
        <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("Στοιχεία προγράμματος (όνομα, ημέρες/εβδομάδα, διάρκεια…)")}</summary>
        <div className="mt-3">
          <Card>
            <form action={updateProgramInfo.bind(null, id)} className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3"><Field label={t("Όνομα *")} name="name" required defaultValue={program.name} /></div>
              <Select label={t("Επίπεδο")} name="level" defaultValue={program.level ?? ""}>
                <option value="">—</option>
                {Object.entries(programLevels).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </Select>
              <Select label={t("Στόχος")} name="goal" defaultValue={program.goal ?? ""}>
                <option value="">—</option>
                {goals.map((g) => <option key={g} value={g}>{t(g)}</option>)}
              </Select>
              <Field label={t("Άθλημα")} name="sport" defaultValue={program.sport ?? ""} placeholder={t("π.χ. Ποδόσφαιρο")} />
              <Field label={t("Πάθηση / ομάδα")} name="condition" defaultValue={program.condition ?? ""} placeholder={t("π.χ. Πόνος μέσης")} />
              <Field label={t("Φορές την εβδομάδα")} name="days_per_week" type="number" min={1} max={7} defaultValue={program.days_per_week ?? ""} />
              <Field label={t("Διάρκεια (εβδομάδες)")} name="duration_weeks" type="number" min={1} defaultValue={program.duration_weeks ?? ""} />
              <div className="sm:col-span-3"><TextArea label={t("Περιγραφή")} name="description" rows={2} defaultValue={program.description ?? ""} /></div>
              <div className="sm:col-span-3"><TextArea label={t("Σημειώσεις ασφαλείας")} name="notes" rows={2} defaultValue={program.notes ?? ""} /></div>
              <div><Button type="submit">{t("Αποθήκευση")}</Button></div>
            </form>
          </Card>
        </div>
      </details>
      {!!days.length && (program.days_per_week || program.duration_weeks) && !isRehab && (
        <p className="mb-3 max-w-3xl rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {t("Πλάνο: {d} ημέρες την εβδομάδα για {w} εβδομάδες. Ο ασκούμενος κάνει τις ημέρες με τη σειρά και μετά ξαναρχίζει από την πρώτη.", { d: program.days_per_week ?? days.filter((x) => x.week === 1).length, w: program.duration_weeks ?? "—" })}
        </p>
      )}
      <ErrorNote message={typeof error === "string" ? error : null} />
      {!exerciseCount && (
        <p className="mb-4 text-sm text-zinc-500">{t("Προσθέστε πρώτα ασκήσεις στο")} <Link className="underline" href="/exercises">{t("ασκησιολόγιο")}</Link>.</p>
      )}

      {weeks.length >= 3 && (
        <div className="sticky top-0 z-10 -mx-1 mb-3 flex gap-1.5 overflow-x-auto bg-zinc-50/90 px-1 py-2 backdrop-blur dark:bg-zinc-950/90">
          {[...weeks, null].map((w) => (
            <form key={w ?? "all"} action={showWeek.bind(null, id, w)}>
              <button className={`shrink-0 rounded-lg border px-3 py-1.5 text-sm ${shownWeek === w ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"}`}>
                {w == null ? t("Όλες") : t("Εβδ. {n}", { n: w })}
              </button>
            </form>
          ))}
        </div>
      )}
      <div className="space-y-4">
        {shownDays.map((d) => (
          <Card
            key={d.id}
            title={
              <span className="flex items-center justify-between">
                <span>{t("Εβδομάδα {n}", { n: d.week })} · {d.title ? t(d.title) : t("Ημέρα {n}", { n: d.day })}</span>
                <form action={deleteDay.bind(null, id, d.id)}>
                  <ConfirmButton message={t("Να διαγραφεί η ημέρα με όλες τις ασκήσεις της;")} className="text-xs font-normal text-red-600 underline">{t("Διαγραφή ημέρας")}</ConfirmButton>
                </form>
              </span>
            }
          >
            <details className="mb-3">
              <summary className="cursor-pointer text-xs text-emerald-700 dark:text-emerald-400">{t("Μετονομασία ή αντιγραφή ημέρας")}</summary>
              <div className="mt-2 space-y-3 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
                <form action={updateDay.bind(null, id, d.id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
                  <Field label={t("Εβδομάδα")} name="week" type="number" min={1} required defaultValue={d.week} />
                  <Field label={t("Ημέρα")} name="day" type="number" min={1} required defaultValue={d.day} />
                  <Field label={t("Τίτλος")} name="title" defaultValue={d.title ?? ""} placeholder={t("π.χ. Πόδια")} />
                  <Button type="submit">{t("Αποθήκευση")}</Button>
                </form>
                <form action={copyDay.bind(null, id, d.id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
                  <Field label={t("Αντιγραφή στην εβδομάδα")} name="week" type="number" min={1} required defaultValue={d.week + 1} />
                  <Field label={t("Ημέρα")} name="day" type="number" min={1} required defaultValue={d.day} />
                  <Field label={t("Νέος τίτλος (προαιρετικά)")} name="title" placeholder={d.title ? t(d.title) : ""} />
                  <Button type="submit" variant="ghost">{t("Αντιγραφή ημέρας")}</Button>
                </form>
              </div>
            </details>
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
                      {r.superset && <Badge tone="violet">{t("Υπερσειρά")} {r.superset}</Badge>}
                      <Link href={`/exercises/${r.exercises.id}`} className="font-medium underline">{exerciseName(r.exercises, lang)}</Link>
                      <a href={r.exercises.youtube_url || youtubeSearchUrl(r.exercises.name, r.exercises.name_en)} target="_blank" rel="noreferrer" className="text-xs text-red-600">▶ YouTube</a>
                      <span>{prescriptionParts(r, t).join(" · ")}</span>
                      {r.note && <span className="text-zinc-500">{t(r.note)}</span>}
                      <span className="ml-auto flex items-center gap-2 text-xs">
                        {i > 0 && <form action={moveProgramExercise.bind(null, id, d.id, r.id, -1)}><button title={t("Πάνω")} className="px-1 text-zinc-500 hover:text-zinc-900">↑</button></form>}
                        {i < all.length - 1 && <form action={moveProgramExercise.bind(null, id, d.id, r.id, 1)}><button title={t("Κάτω")} className="px-1 text-zinc-500 hover:text-zinc-900">↓</button></form>}
                        <form action={removeProgramExercise.bind(null, id, r.id)}><TextButton confirm={t("Να αφαιρεθεί η άσκηση από το πρόγραμμα;")} className="text-red-600 underline">{t("Αφαίρεση")}</TextButton></form>
                      </span>
                    </div>
                    <details className="mt-1 pl-9">
                      <summary className="cursor-pointer text-xs text-emerald-700 dark:text-emerald-400">{t("Αλλαγή σετ, επαναλήψεων, χρόνου…")}</summary>
                      <form action={updateProgramExercise.bind(null, id, r.id)} className="mt-2 grid gap-2 sm:grid-cols-4 sm:items-end">
                        <PrescriptionFields value={r} />
                        <Button type="submit">{t("Αποθήκευση")}</Button>
                      </form>
                    </details>
                  </li>
                );
              })}
              {!d.program_exercises.length && <li className="py-2 text-zinc-500">{t("Καμία άσκηση ακόμα.")}</li>}
            </ol>
            <Link
              href={`/exercises?to=${d.id}`}
              className="mb-3 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-emerald-300 px-3 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950"
            >
              📚 {t("Διάλεξε ασκήσεις από το ασκησιολόγιο (με φωτογραφίες και φίλτρα)")}
            </Link>
            <p className="mb-2 text-xs text-zinc-500">{t("ή γράψε το όνομα εδώ:")}</p>
            <form action={addProgramExercise.bind(null, id, d.id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
              <div className="sm:col-span-4"><ExercisePicker label={t("Άσκηση")} placeholder={t("Γράψε π.χ. πιεσεις, squat, πλατη…")} empty={t("Δεν βρέθηκαν ασκήσεις.")} createLabel={t("+ Νέα άσκηση «{name}»")} creatingNote={t("Θα δημιουργηθεί νέα άσκηση με αυτό το όνομα. Συμπληρώνεις βίντεο και οδηγίες αργότερα από το ασκησιολόγιο.")} /></div>
              <PrescriptionFields />
              <Button type="submit">{t("Προσθήκη άσκησης")}</Button>
            </form>
          </Card>
        ))}
      </div>

      <div className="mt-4">
        <Card title={t("Νέα ημέρα")}>
          <form action={addDay.bind(null, id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
            <Field label={t("Εβδομάδα")} name="week" type="number" min={1} defaultValue={last?.week ?? 1} />
            <Field label={t("Ημέρα")} name="day" type="number" min={1} defaultValue={(last?.day ?? 0) + 1} />
            <Field label={t("Τίτλος")} name="title" placeholder={t("π.χ. Πόδια")} />
            <Button type="submit">{t("Προσθήκη ημέρας")}</Button>
          </form>
        </Card>
      </div>

      {weeks.length > 0 && (
        <div className="mt-4">
          <Card title={t("Αντιγραφή εβδομάδας")}>
            <p className="mb-3 text-sm text-zinc-500">{t("Αντιγράφει όλες τις ημέρες μιας εβδομάδας με τις ασκήσεις, τα σετ και τις επαναλήψεις τους σε νέα εβδομάδα. Μετά αλλάζεις μόνο ό,τι προχωράει (π.χ. κιλά, επαναλήψεις).")}</p>
            <form action={copyWeek.bind(null, id)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
              <Select label={t("Από την εβδομάδα")} name="from_week" defaultValue={weeks.at(-1)}>
                {weeks.map((w) => <option key={w} value={w}>{t("Εβδομάδα {n}", { n: w })}</option>)}
              </Select>
              <Field label={t("Στην εβδομάδα")} name="to_week" type="number" min={1} required defaultValue={nextWeek} />
              <div className="hidden sm:block" />
              <Button type="submit">{t("Αντιγραφή εβδομάδας")}</Button>
            </form>
          </Card>
        </div>
      )}

    </>
  );
}
