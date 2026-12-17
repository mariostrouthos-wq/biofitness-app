import { io } from "next/cache";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { addDays, dayStartIso, today } from "@/lib/format";
import { ErrorNote } from "@/components/ui";
import { NotLinked } from "../not-linked";
import { getMyGym } from "@/lib/gym";
import { bookClass, cancelClass, familyClass } from "./actions";

const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(iso));

/** Class timetable for members: book, join the waiting list, cancel. */
export default async function ClassesPage({ searchParams }: PageProps<"/me/classes">) {
  const { error, from, loc, for: forParam } = await searchParams;
  const { t, time, locale } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  await io(); // the time of the request (classes from now on)

  const now = today();
  const start = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) && from > now ? from : now;
  const end = addDays(start, 7);
  const location = typeof loc === "string" && /^[0-9a-f-]{36}$/.test(loc) ? loc : null;
  const week = start === now ? null : start;

  let query = supabase
    .from("class_sessions")
    .select("id, title, starts_at, duration_min, capacity, location_id, trainer:profiles(full_name)")
    .gte("starts_at", start === now ? new Date().toISOString() : dayStartIso(start))
    .lt("starts_at", dayStartIso(end))
    .order("starts_at");
  if (location) query = query.eq("location_id", location);
  const [{ data: classes }, { data: locations }, gym, { data: familyRows }] = await Promise.all([
    query,
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
    getMyGym(),
    // Before the new SQL runs this function does not exist: then there is no family switch.
    supabase.rpc("my_family"),
  ]);
  const family = (familyRows ?? []) as { id: string; full_name: string; is_me: boolean }[];
  const other = typeof forParam === "string" ? family.find((f) => f.id === forParam && !f.is_me) ?? null : null;
  const cancelHours = (gym as { cancel_hours?: number }).cancel_hours ?? 24;
  const lateMs = cancelHours * 3600_000;
  const ids = (classes ?? []).map((c) => c.id);
  const [{ data: mine }, { data: spots, error: spotsError }, { data: places }] = ids.length
    ? await Promise.all([
        other
          ? supabase.rpc("family_bookings", { p_member: other.id, ids })
          : supabase.from("bookings").select("class_id, status").eq("member_id", member.id).in("class_id", ids),
        supabase.rpc("class_spots", { ids }),
        // Before the new SQL runs this function does not exist: then the place in the queue is simply not shown.
        supabase.rpc("my_wait_position", { ids }),
      ])
    : [{ data: [] }, { data: [], error: null }, { data: [] }];
  const place = new Map(((places ?? []) as { class_id: string; place: number }[]).map((p) => [p.class_id, p.place]));
  const myStatus = new Map(((mine ?? []) as { class_id: string; status: string }[]).map((b) => [b.class_id, b.status]));
  // Before the new SQL runs, class_spots does not exist: then free places are simply not shown.
  const taken = new Map(((spots ?? []) as { class_id: string; taken: number; waiting: number }[]).map((s) => [s.class_id, s]));
  const locName = new Map(locations?.map((l) => [l.id, l.name]));

  const byDay = new Map<string, NonNullable<typeof classes>>();
  for (const c of classes ?? []) byDay.set(dayKey(c.starts_at), [...(byDay.get(dayKey(c.starts_at)) ?? []), c]);
  const dayTitle = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const href = (f: string | null, l: string | null = location) => {
    const p = new URLSearchParams();
    if (f) p.set("from", f);
    if (l) p.set("loc", l);
    if (other) p.set("for", other.id);
    const s = p.toString();
    return `/me/classes${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">{t("Μαθήματα")}</h1>
      <p className="mb-4 text-sm text-zinc-500">{t("Κλείσε θέση στα ομαδικά μαθήματα του γυμναστηρίου.")}</p>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <p className="mb-4 rounded-xl bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
        {t("Δωρεάν ακύρωση μέχρι {n} ώρες πριν το μάθημα. Μετά δεν γίνεται ακύρωση.", { n: cancelHours })}
      </p>

      {family.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-500">{t("Κράτηση για:")}</span>
          {family.map((f) => {
            const on = other ? other.id === f.id : f.is_me;
            const p = new URLSearchParams();
            if (week) p.set("from", week);
            if (location) p.set("loc", location);
            if (!f.is_me) p.set("for", f.id);
            const q = p.toString();
            return (
              <Link key={f.id} href={`/me/classes${q ? `?${q}` : ""}`} className={`rounded-full border px-3 py-1 ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>
                {f.is_me ? t("Εγώ") : f.full_name.split(" ")[0]}
              </Link>
            );
          })}
        </div>
      )}

      {(locations?.length ?? 0) > 1 && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          <Link href={href(week, null)} className={`rounded-full border px-3 py-1 ${!location ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{t("Όλα")}</Link>
          {locations!.map((l) => (
            <Link key={l.id} href={href(week, l.id)} className={`rounded-full border px-3 py-1 ${location === l.id ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{l.name}</Link>
          ))}
        </div>
      )}

      <div className="mb-4 flex items-center justify-between text-sm">
        {week ? <Link href={href(addDays(start, -7) > now ? addDays(start, -7) : null)} className="rounded-lg border border-zinc-300 px-3 py-1.5 dark:border-zinc-700">← {t("Προηγούμενη")}</Link> : <span />}
        <Link href={href(end)} className="rounded-lg border border-zinc-300 px-3 py-1.5 dark:border-zinc-700">{t("Επόμενη")} →</Link>
      </div>

      {!classes?.length && <p className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:ring-zinc-800 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">{t("Δεν υπάρχουν μαθήματα αυτές τις μέρες.")}</p>}

      <div className="space-y-5">
        {[...byDay.entries()].map(([d, list]) => (
          <section key={d}>
            <h2 className="mb-2 text-sm font-semibold capitalize text-zinc-600 dark:text-zinc-400">{dayTitle(d)}</h2>
            <ul className="space-y-2">
              {list.map((c) => {
                const status = myStatus.get(c.id);
                const s = taken.get(c.id);
                const free = spotsError ? null : Math.max(c.capacity - (s?.taken ?? 0), 0);
                const trainer = (c.trainer as unknown as { full_name: string } | null)?.full_name;
                const active = status === "booked" || status === "attended";
                return (
                  <li key={c.id} className={`rounded-2xl border p-4 ${active ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950" : "border-transparent bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{time(c.starts_at)} · {c.title}</p>
                        <p className="text-xs text-zinc-500">
                          {t("{n} λεπτά", { n: c.duration_min })}
                          {trainer ? ` · ${trainer}` : ""}
                          {c.location_id && locName.has(c.location_id) ? ` · ${locName.get(c.location_id)}` : ""}
                        </p>
                        <p className="mt-1 text-xs">
                          {active ? <span className="font-medium text-emerald-700 dark:text-emerald-400">✓ {t("Έχεις θέση")} <a href={`/me/classes/ics/${c.id}`} className="ml-1 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">📅 {t("Στο ημερολόγιο")}</a></span>
                            : status === "waitlisted" ? <span className="font-medium text-amber-700 dark:text-amber-400">⏳ {place.has(c.id) ? t("Σε αναμονή · είσαι {n}ος", { n: place.get(c.id)! }) : t("Σε αναμονή")}</span>
                            : free == null ? null
                            : free > 0 ? <span className="text-zinc-600 dark:text-zinc-400">{t("{n} ελεύθερες θέσεις", { n: free })}</span>
                            : <span className="text-amber-700 dark:text-amber-400">{t("Πλήρες")}{s?.waiting ? ` · ${t("{n} σε αναμονή", { n: s.waiting })}` : ""}</span>}
                        </p>
                      </div>
                      {active || status === "waitlisted" ? (
                        status !== "waitlisted" && new Date(c.starts_at).getTime() - Date.now() < lateMs ? (
                          <span className="shrink-0 max-w-28 text-right text-xs text-zinc-500">{t("Η ακύρωση έκλεισε")}</span>
                        ) : (
                          <form action={other ? familyClass.bind(null, c.id, other.id, true, week) : cancelClass.bind(null, c.id, week)}>
                            <button type="submit" className="shrink-0 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700">{status === "waitlisted" ? t("Έξοδος") : t("Ακύρωση")}</button>
                          </form>
                        )
                      ) : (
                        <form action={other ? familyClass.bind(null, c.id, other.id, false, week) : bookClass.bind(null, c.id, week)} className="shrink-0 text-right">
                          <button type="submit" className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${free === 0 ? "bg-amber-600" : "bg-emerald-600"}`}>{free === 0 ? t("Αναμονή") : t("Κράτηση")}</button>
                          {free !== 0 && new Date(c.starts_at).getTime() - Date.now() < lateMs && <p className="mt-1 text-[11px] text-zinc-500">{t("Χωρίς ακύρωση")}</p>}
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
