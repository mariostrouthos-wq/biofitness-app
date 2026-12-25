import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { addDays, dayStartIso, today } from "@/lib/format";
import { AddCard, Button, ErrorNote, Field, PageTitle, Select } from "@/components/ui";
import { LocationSelect } from "@/components/location-select";
import { createClass } from "./actions";
import { getI18n } from "@/lib/i18n/server";

export default async function ClassesPage({ searchParams }: PageProps<"/classes">) {
  const { t, time, locale } = await getI18n();
  const { supabase } = await requireStaff();
  const { error, from, loc } = await searchParams;
  const location = typeof loc === "string" && loc ? loc : null;
  const start = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : today();
  const end = addDays(start, 7);

  let query = supabase
    .from("class_sessions")
    .select("id, title, starts_at, duration_min, capacity, location_id, trainer:profiles(full_name, email), bookings(status)")
    .gte("starts_at", dayStartIso(start))
    .lt("starts_at", dayStartIso(end))
    .order("starts_at");
  if (location) query = query.eq("location_id", location);
  const [{ data: classes }, { data: trainers }, { data: locations }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
  ]);
  const locName = new Map(locations?.map((l) => [l.id, l.name]));
  const q = (f: string) => `/classes?from=${f}${location ? `&loc=${location}` : ""}`;

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = new Map<string, NonNullable<typeof classes>>();
  for (const c of classes ?? []) {
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(c.starts_at));
    byDay.set(d, [...(byDay.get(d) ?? []), c]);
  }

  const dayName = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <PageTitle
        action={
          <div className="flex gap-2 text-sm">
            <Link className="rounded-lg border px-3 py-2" href={q(addDays(start, -7))}>{t("← Προηγούμενη")}</Link>
            <Link className="rounded-lg border px-3 py-2" href={q(today())}>{t("Σήμερα")}</Link>
            <Link className="rounded-lg border px-3 py-2" href={q(end)}>{t("Επόμενη →")}</Link>
          </div>
        }
      >
        {t("Πρόγραμμα μαθημάτων")}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {!!locations?.length && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          <Link href={`/classes?from=${start}`} className={`rounded-full border px-3 py-1 ${!location ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>{t("Όλα")}</Link>
          {locations.map((l) => (
            <Link key={l.id} href={`/classes?from=${start}&loc=${l.id}`} className={`rounded-full border px-3 py-1 ${location === l.id ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>{l.name}</Link>
          ))}
        </div>
      )}

      <div className="mb-4">
        <AddCard title={t("Νέο μάθημα")} open={!!error}>
          <form action={createClass} className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8 sm:items-end">
            <div className="sm:col-span-2"><Field label={t("Τίτλος")} name="title" required placeholder={t("π.χ. HIIT")} /></div>
            <Field label={t("Ημέρα")} name="day" type="date" required defaultValue={start} />
            <Field label={t("Ώρα")} name="time" type="time" required defaultValue="18:00" />
            <Field label={t("Διάρκεια (λεπτά)")} name="duration_min" type="number" min={15} defaultValue={60} />
            <Field label={t("Θέσεις")} name="capacity" type="number" min={1} defaultValue={10} />
            <Select label={t("Προπονητής")} name="trainer_id">
              <option value="">—</option>
              {trainers?.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
            </Select>
            <LocationSelect locations={locations ?? []} defaultValue={location} />
            <Field label={t("Credits ανά κράτηση")} name="credits_cost" type="number" min={0} defaultValue={0} />
            <Field label={t("Επανάληψη (εβδομάδες)")} name="repeat_weeks" type="number" min={1} max={26} defaultValue={1} />
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
        </AddCard>
      </div>

      {!byDay.size && <p className="mb-4 text-sm text-zinc-500 sm:hidden">{t("Δεν υπάρχουν μαθήματα αυτές τις μέρες.")}</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((d) => (
          <div key={d} className={`${byDay.has(d) ? "" : "max-sm:hidden"} rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900`}>
            <p className="mb-2 text-sm font-semibold first-letter:uppercase">{dayName.format(new Date(`${d}T12:00:00Z`))}</p>
            <ul className="space-y-2">
              {byDay.get(d)?.map((c) => {
                const booked = (c.bookings as { status: string }[]).filter((b) => b.status === "booked" || b.status === "attended").length;
                const trainer = c.trainer as unknown as { full_name: string; email: string } | null;
                return (
                  <li key={c.id}>
                    <Link href={`/classes/${c.id}`} className="block rounded-lg bg-emerald-50 p-2 text-sm hover:bg-emerald-100 dark:bg-emerald-950">
                      <span className="font-medium">{time(c.starts_at)} {c.title}</span>
                      <br />
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        {booked}/{c.capacity}{trainer ? ` · ${trainer.full_name || trainer.email}` : ""}
                        {c.location_id && locName.has(c.location_id) ? ` · ${locName.get(c.location_id)}` : ""}
                      </span>
                    </Link>
                  </li>
                );
              }) ?? <li className="text-xs text-zinc-400">—</li>}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
