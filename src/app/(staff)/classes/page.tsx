import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { addDays, date, dayStartIso, time, today } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Select } from "@/components/ui";
import { createClass } from "./actions";

export default async function ClassesPage({ searchParams }: PageProps<"/classes">) {
  const { supabase } = await requireStaff();
  const { error, from } = await searchParams;
  const start = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : today();
  const end = addDays(start, 7);

  const [{ data: classes }, { data: trainers }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, starts_at, duration_min, capacity, trainer:profiles(full_name, email), bookings(status)")
      .gte("starts_at", dayStartIso(start))
      .lt("starts_at", dayStartIso(end))
      .order("starts_at"),
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = new Map<string, NonNullable<typeof classes>>();
  for (const c of classes ?? []) {
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(c.starts_at));
    byDay.set(d, [...(byDay.get(d) ?? []), c]);
  }

  return (
    <>
      <PageTitle
        action={
          <div className="flex gap-2 text-sm">
            <Link className="rounded-lg border px-3 py-2" href={`/classes?from=${addDays(start, -7)}`}>← Προηγούμενη</Link>
            <Link className="rounded-lg border px-3 py-2" href="/classes">Σήμερα</Link>
            <Link className="rounded-lg border px-3 py-2" href={`/classes?from=${end}`}>Επόμενη →</Link>
          </div>
        }
      >
        Πρόγραμμα μαθημάτων
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((d) => (
          <div key={d} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="mb-2 text-sm font-semibold">{date(d)}</p>
            <ul className="space-y-2">
              {byDay.get(d)?.map((c) => {
                const booked = (c.bookings as { status: string }[]).filter((b) => b.status !== "cancelled").length;
                const trainer = c.trainer as unknown as { full_name: string; email: string } | null;
                return (
                  <li key={c.id}>
                    <Link href={`/classes/${c.id}`} className="block rounded-lg bg-emerald-50 p-2 text-sm hover:bg-emerald-100 dark:bg-emerald-950">
                      <span className="font-medium">{time(c.starts_at)} {c.title}</span>
                      <br />
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        {booked}/{c.capacity}{trainer ? ` · ${trainer.full_name || trainer.email}` : ""}
                      </span>
                    </Link>
                  </li>
                );
              }) ?? <li className="text-xs text-zinc-400">—</li>}
            </ul>
          </div>
        ))}
      </div>

      <Card title="Νέο μάθημα">
        <form action={createClass} className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8 sm:items-end">
          <div className="sm:col-span-2"><Field label="Τίτλος" name="title" required placeholder="π.χ. HIIT" /></div>
          <Field label="Ημέρα" name="day" type="date" required defaultValue={start} />
          <Field label="Ώρα" name="time" type="time" required defaultValue="18:00" />
          <Field label="Διάρκεια (λεπτά)" name="duration_min" type="number" min={15} defaultValue={60} />
          <Field label="Θέσεις" name="capacity" type="number" min={1} defaultValue={10} />
          <Select label="Προπονητής" name="trainer_id">
            <option value="">—</option>
            {trainers?.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
          </Select>
          <Field label="Επανάληψη (εβδομάδες)" name="repeat_weeks" type="number" min={1} max={26} defaultValue={1} />
          <Button type="submit">Προσθήκη</Button>
        </form>
      </Card>
    </>
  );
}
