import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { addDays, dayStartIso, today } from "@/lib/format";
import { appUrl } from "@/lib/app-url";
import { AddCard, Button, Card, ErrorNote, Field, PageTitle, Select, TextButton } from "@/components/ui";
import { MemberPicker } from "@/components/member-picker";
import { LocationSelect } from "@/components/location-select";
import { CalendarLinks } from "@/components/calendar-links";
import { getI18n } from "@/lib/i18n/server";
import { addAvailability, addPtPackage, createAppointment, deleteAvailability, resetCalendarLink, togglePtPackage } from "./actions";

const WEEKDAYS = ["Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο", "Κυριακή"];
const MODE_LABEL: Record<string, string> = { gym: "Στο γυμναστήριο", online: "Online", both: "Γυμναστήριο ή online" };

const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(iso));

type Row = {
  id: string; title: string; kind: string | null; mode: string | null; video_url: string | null; starts_at: string; duration_min: number; capacity: number;
  location_id: string | null; trainer_id: string | null;
  trainer: { full_name: string; email: string } | null;
  bookings: { status: string; members: { id: string; full_name: string } | null }[];
};

/** Each trainer's week: personal training (at the gym or online), classes, who is coming and who owes money. */
export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const { t, time, euro, locale } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const { error, from, trainer, reset } = await searchParams;
  const start = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : today();
  const end = addDays(start, 7);
  const who = typeof trainer === "string" && (trainer === "all" || /^[0-9a-f-]{36}$/.test(trainer)) ? trainer : profile.id;

  let query = supabase
    .from("class_sessions")
    .select("*, trainer:profiles(full_name, email), bookings(status, members(id, full_name))")
    .gte("starts_at", dayStartIso(start))
    .lt("starts_at", dayStartIso(end))
    .order("starts_at");
  if (who !== "all") query = query.eq("trainer_id", who);
  const [{ data, error: qErr }, { data: trainers }, { data: locations }, { data: members }, { data: token }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]).order("full_name"),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
    supabase.from("members").select("id, full_name, phone, email").eq("status", "active").order("full_name").range(0, 4999),
    supabase.rpc("my_calendar_token"),
  ]);
  const hoursOf = who === "all" ? profile.id : who;
  const { data: hours } = await supabase.from("trainer_availability").select("*").eq("trainer_id", hoursOf).order("weekday").order("start_time");
  const canEditHours = profile.role === "admin" || hoursOf === profile.id;
  const hoursName = hoursOf === profile.id ? null : trainers?.find((x) => x.id === hoursOf);
  const monthStart = `${today().slice(0, 7)}-01`;
  const [{ data: ptPackages }, { data: sales }, { data: ptMonth }] = await Promise.all([
    supabase.from("packages").select("*").eq("trainer_id", hoursOf).order("active", { ascending: false }).order("price"),
    supabase.from("payments").select("amount, memberships!inner(packages!inner(trainer_id))").eq("memberships.packages.trainer_id", hoursOf).gte("paid_on", monthStart),
    supabase.from("class_sessions").select("id, bookings(status)").eq("trainer_id", hoursOf).eq("kind", "pt").gte("starts_at", dayStartIso(monthStart)).lt("starts_at", new Date().toISOString()),
  ]);
  const salesTotal = (sales ?? []).reduce((a, x) => a + Number(x.amount), 0);
  const ptDone = (ptMonth ?? []).filter((x) => (x.bookings as { status: string }[]).some((b) => b.status === "attended" || b.status === "booked")).length;
  const ptNoShow = (ptMonth ?? []).filter((x) => (x.bookings as { status: string }[]).some((b) => b.status === "no_show")).length;
  const sessions = (data ?? []) as unknown as Row[];
  const locName = new Map(locations?.map((l) => [l.id, l.name]));
  const people = (s: Row) => s.bookings.filter((b) => b.status === "booked" || b.status === "attended").map((b) => b.members).filter(Boolean) as { id: string; full_name: string }[];

  // Who owes money among today's people
  const todayKey = today();
  const todays = sessions.filter((s) => dayKey(s.starts_at) === todayKey);
  const todayIds = [...new Set(todays.flatMap((s) => people(s).map((p) => p.id)))];
  const { data: dues } = todayIds.length
    ? await supabase.from("member_dues").select("member_id, due_now").in("member_id", todayIds).gt("due_now", 0)
    : { data: [] };
  const owes = new Map((dues ?? []).map((d) => [d.member_id as string, Number(d.due_now)]));

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = new Map<string, Row[]>();
  for (const s of sessions) byDay.set(dayKey(s.starts_at), [...(byDay.get(dayKey(s.starts_at)) ?? []), s]);
  const q = (f: string, w = who) => `/calendar?from=${f}${w !== profile.id ? `&trainer=${w}` : ""}`;
  const back = q(start);
  const base = await appUrl();
  const label = (s: Row) => {
    const p = people(s);
    if (s.kind === "pt") return p.length ? p.map((x) => x.full_name).join(", ") : t("Ελεύθερη ώρα");
    return `${s.title} · ${p.length}/${s.capacity}`;
  };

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
        {t("Ημερολόγιο")}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : qErr ? t("Τρέξτε πρώτα το νέο SQL (ημερολόγιο γυμναστών) στο Supabase.") : null} />

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {[{ id: "all", full_name: t("Όλοι"), email: "" }, ...(trainers ?? [])].map((tr) => (
          <Link key={tr.id} href={q(start, tr.id)} className={`rounded-full border px-3 py-1 ${who === tr.id ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>
            {tr.id === profile.id ? t("Εγώ") : tr.full_name || tr.email}
          </Link>
        ))}
      </div>

      {start <= todayKey && todayKey < end && (
        <div className="mb-4">
          <Card title={t("Σήμερα ({n})", { n: todays.length })}>
            {todays.length ? (
              <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {todays.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <Link href={`/classes/${s.id}`} className="font-medium underline">{time(s.starts_at)}</Link>
                    <span>{s.kind === "pt" ? "🏋️ PT" : s.title}</span>
                    {s.mode === "online" && (s.video_url ? <a href={s.video_url} target="_blank" rel="noreferrer" className="text-sky-700 underline">💻 {t("Βιντεοκλήση")}</a> : <span>💻 Online</span>)}
                    {people(s).map((p) => (
                      <Link key={p.id} href={`/members/${p.id}`} className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                        {p.full_name}
                        {owes.has(p.id) && <span className="ml-1 font-semibold text-red-600" title={t("Χρωστάει")}>· {euro(owes.get(p.id))}</span>}
                      </Link>
                    ))}
                    {s.kind === "pt" && !people(s).length && <span className="text-zinc-500">{t("Ελεύθερη ώρα")}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">{t("Δεν υπάρχουν ραντεβού σήμερα.")}</p>
            )}
          </Card>
        </div>
      )}

      <div className="mb-4">
        <AddCard title={t("Νέο ραντεβού (personal training)")} open={!!error}>
          <form action={createAppointment.bind(null, back)} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <MemberPicker
                members={members ?? []}
                label={t("Πελάτης")}
                emptyLabel={t("Χωρίς πελάτη: ελεύθερη ώρα που κλείνει ο πελάτης από την εφαρμογή")}
                searchPlaceholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")}
                noMatch={t("Κανένα μέλος δεν ταιριάζει")}
              />
            </div>
            <Select label={t("Προπονητής")} name="trainer_id" defaultValue={who !== "all" ? who : profile.id}>
              {trainers?.map((tr) => <option key={tr.id} value={tr.id}>{tr.full_name || tr.email}</option>)}
            </Select>
            <Field label={t("Τίτλος")} name="title" defaultValue="Personal training" />
            <Field label={t("Ημέρα")} name="day" type="date" required defaultValue={start} />
            <Field label={t("Ώρα")} name="time" type="time" required defaultValue="09:00" />
            <Field label={t("Διάρκεια (λεπτά)")} name="duration_min" type="number" min={15} step={5} defaultValue={60} />
            <Field label={t("Άτομα (1 = ατομικό)")} name="capacity" type="number" min={1} max={20} defaultValue={1} />
            <Select label={t("Πού")} name="mode" defaultValue="gym">
              <option value="gym">{t("Στο γυμναστήριο")}</option>
              <option value="online">{t("Online (βιντεοκλήση)")}</option>
            </Select>
            <LocationSelect locations={locations ?? []} />
            <div className="sm:col-span-2"><Field label={t("Σύνδεσμος βιντεοκλήσης (Zoom, Google Meet, για online)")} name="video_url" type="url" placeholder="https://meet.google.com/..." /></div>
            <Field label={t("Επανάληψη (εβδομάδες)")} name="repeat_weeks" type="number" min={1} max={26} defaultValue={1} />
            <Field label={t("Credits ανά κράτηση")} name="credits_cost" type="number" min={0} defaultValue={0} />
            <div className="sm:col-span-3"><Field label={t("Σημείωση (φαίνεται στο ημερολόγιο)")} name="notes" /></div>
            <Button type="submit">{t("Κλείσιμο ραντεβού")}</Button>
          </form>
          <p className="mt-2 text-xs text-zinc-500">{t("Ομαδικά μαθήματα προσθέτετε στα Μαθήματα. Με «Επανάληψη» το ίδιο ραντεβού μπαίνει κάθε εβδομάδα.")}</p>
        </AddCard>
      </div>

      {!byDay.size && !(start <= todayKey && todayKey < end) && <p className="mb-4 text-sm text-zinc-500 sm:hidden">{t("Δεν υπάρχουν ραντεβού αυτές τις μέρες.")}</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((d) => (
          <div key={d} className={`${byDay.has(d) || d === todayKey ? "" : "max-sm:hidden"} rounded-xl border bg-white p-3 dark:bg-zinc-900 ${d === todayKey ? "border-emerald-500" : "border-zinc-200 dark:border-zinc-800"}`}>
            <p className="mb-2 text-sm font-semibold first-letter:uppercase">{dayName.format(new Date(`${d}T12:00:00Z`))}</p>
            <ul className="space-y-2">
              {byDay.get(d)?.map((s) => {
                const pt = s.kind === "pt";
                const free = pt && !people(s).length;
                return (
                  <li key={s.id}>
                    <Link href={`/classes/${s.id}`} className={`block rounded-lg p-2 text-sm ${free ? "border border-dashed border-zinc-300 dark:border-zinc-700" : pt ? "bg-sky-50 hover:bg-sky-100 dark:bg-sky-950" : "bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950"}`}>
                      <span className="font-medium">{time(s.starts_at)} {pt ? "PT" : ""}{s.mode === "online" ? " 💻" : ""}</span>
                      <br />
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        {label(s)}
                        {who === "all" && s.trainer ? ` · ${s.trainer.full_name || s.trainer.email}` : ""}
                        {s.location_id && locName.has(s.location_id) ? ` · ${locName.get(s.location_id)}` : ""}
                      </span>
                    </Link>
                  </li>
                );
              }) ?? <li className="text-xs text-zinc-400">—</li>}
            </ul>
          </div>
        ))}
      </div>

      <div className="grid gap-4">
        <Card title={t("Το ημερολόγιό μου στο κινητό")}>
          {reset && <p className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Νέος σύνδεσμος. Ο παλιός δεν δουλεύει πια.")}</p>}
          {token ? (
            <>
              <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{t("Τα ραντεβού και τα μαθήματά σας, με τα ονόματα των πελατών, στο Google Calendar ή στο iPhone σας.")}</p>
              <CalendarLinks base={base} token={token as string} />
              {profile.role === "admin" && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-zinc-600">{t("Όλο το γυμναστήριο (όλοι οι γυμναστές)")}</summary>
                  <div className="mt-2"><CalendarLinks base={base} token={token as string} query="?all=1" /></div>
                </details>
              )}
              <form action={resetCalendarLink} className="mt-3"><button className="text-xs text-zinc-500 underline">{t("Νέος σύνδεσμος (αν τον στείλατε κατά λάθος)")}</button></form>
            </>
          ) : (
            <p className="text-sm text-zinc-500">{t("Τρέξτε πρώτα το νέο SQL (ημερολόγιο γυμναστών) στο Supabase.")}</p>
          )}
        </Card>
        <div className="lg:col-span-3">
          <Card title={hoursName ? t("Πακέτα personal training: {name}", { name: hoursName.full_name || hoursName.email }) : t("Τα πακέτα μου (προπληρωμή)")}>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{t("Ο πελάτης αγοράζει πακέτο με κάρτα και κλείνει τόσα ραντεβού όσες συνεδρίες πλήρωσε. Αν έχετε έστω ένα ενεργό πακέτο, χωρίς προπληρωμή δεν κλείνεται ραντεβού μαζί σας.")}</p>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><p className="text-sm text-zinc-500">{t("Πωλήσεις πακέτων αυτόν τον μήνα")}</p><p className="text-2xl font-semibold">{euro(salesTotal)}</p></div>
              <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><p className="text-sm text-zinc-500">{t("Συνεδρίες PT αυτόν τον μήνα (ως τώρα)")}</p><p className="text-2xl font-semibold">{ptDone}</p></div>
              <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><p className="text-sm text-zinc-500">{t("Δεν ήρθαν")}</p><p className="text-2xl font-semibold">{ptNoShow}</p></div>
            </div>
            {ptPackages?.length ? (
              <ul className="mb-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {ptPackages.map((p) => (
                  <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${p.active ? "" : "opacity-50"}`}>
                    <span>
                      <span className="font-medium">{p.name}</span>
                      <span className="text-zinc-500"> · {t("{n} συνεδρίες", { n: p.session_count })} · {euro(p.price)}{p.duration_days ? ` · ${t("ισχύει {n} ημέρες", { n: p.duration_days })}` : ""}</span>
                    </span>
                    {canEditHours && (
                      <form action={togglePtPackage.bind(null, back, p.id, !p.active)}><button className="text-xs underline">{p.active ? t("Παύση") : t("Ενεργοποίηση")}</button></form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-zinc-500">{t("Δεν υπάρχουν πακέτα ακόμα. Χωρίς πακέτα οι πελάτες κλείνουν χωρίς προπληρωμή.")}</p>
            )}
            {canEditHours && (
              <form action={addPtPackage.bind(null, back, hoursOf)} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                <div className="sm:col-span-2"><Field label={t("Όνομα")} name="name" required placeholder={t("π.χ. 10 συνεδρίες PT")} /></div>
                <Field label={t("Συνεδρίες")} name="session_count" type="number" min={1} max={200} required defaultValue={10} />
                <Field label={t("Τιμή (€)")} name="price" inputMode="decimal" required placeholder="300" />
                <Field label={t("Ισχύς σε ημέρες (προαιρετικό)")} name="duration_days" type="number" min={1} placeholder="90" />
                <div className="sm:col-span-5"><Button type="submit">{t("Προσθήκη πακέτου")}</Button></div>
              </form>
            )}
            <p className="mt-4 border-t border-zinc-100 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
              {t("Ο πελάτης ακυρώνει και παίρνει πίσω τη συνεδρία μέχρι τις ώρες που ορίζονται στις ρυθμίσεις γυμναστηρίου. Αργότερα η ακύρωση δεν γίνεται.")}
              {profile.role === "admin" && <> <Link href="/gym" className="underline">{t("Αλλαγή")}</Link></>}
            </p>
          </Card>
        </div>
        <div className="lg:col-span-3">
          <Card title={hoursName ? t("Ώρες διαθεσιμότητας: {name}", { name: hoursName.full_name || hoursName.email }) : t("Οι ώρες μου (κλείνουν οι πελάτες μόνοι τους)")}>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{t("Οι πελάτες βλέπουν αυτές τις ώρες στην εφαρμογή και κλείνουν όποια είναι ελεύθερη. Ό,τι έχει ήδη ραντεβού ή μάθημα φαίνεται «κλεισμένο», χωρίς ονόματα, και δεν μπορεί να κλειστεί δεύτερη φορά.")}</p>
            {hours?.length ? (
              <ul className="mb-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {hours.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-medium">{t(WEEKDAYS[h.weekday - 1])}</span> {String(h.start_time).slice(0, 5)}–{String(h.end_time).slice(0, 5)}
                      <span className="text-zinc-500"> · {t("ανά {n} λεπτά", { n: h.slot_min })} · {t(MODE_LABEL[h.mode] ?? h.mode)}{h.location_id && locName.has(h.location_id) ? ` · ${locName.get(h.location_id)}` : ""}</span>
                    </span>
                    {canEditHours && (
                      <form action={deleteAvailability.bind(null, back, h.id)}><TextButton confirm={t("Να αφαιρεθούν αυτές οι ώρες;")} className="text-xs text-red-600 underline">{t("Αφαίρεση")}</TextButton></form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-zinc-500">{t("Δεν έχουν οριστεί ώρες ακόμα.")}</p>
            )}
            {canEditHours && (
              <form action={addAvailability.bind(null, back, hoursOf)} className="grid gap-3 sm:grid-cols-4 sm:items-end">
                <fieldset className="flex flex-wrap gap-3 text-sm sm:col-span-4">
                  {WEEKDAYS.map((d, i) => (
                    <label key={d} className="flex items-center gap-1"><input type="checkbox" name="weekday" value={i + 1} defaultChecked={i < 5} /> {t(d)}</label>
                  ))}
                </fieldset>
                <Field label={t("Από")} name="start_time" type="time" required defaultValue="08:00" />
                <Field label={t("Έως")} name="end_time" type="time" required defaultValue="13:00" />
                <Field label={t("Διάρκεια ραντεβού (λεπτά)")} name="slot_min" type="number" min={15} max={240} step={5} defaultValue={60} />
                <Select label={t("Πού")} name="mode" defaultValue="gym">
                  <option value="gym">{t("Στο γυμναστήριο")}</option>
                  <option value="online">Online</option>
                  <option value="both">{t("Γυμναστήριο ή online")}</option>
                </Select>
                <LocationSelect locations={locations ?? []} />
                <Button type="submit">{t("Προσθήκη ωρών")}</Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
