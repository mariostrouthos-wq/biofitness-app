import { io } from "next/cache";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { addDays, dayStartIso, today } from "@/lib/format";
import { ErrorNote } from "@/components/ui";
import { NotLinked } from "../not-linked";
import { getMyGym } from "@/lib/gym";
import { bookClass, bookTrainerSlot, cancelClass, familyClass } from "./actions";
import { CalendarLinks } from "@/components/calendar-links";
import { appUrl } from "@/lib/app-url";

const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(iso));

/** Class timetable for members: book, join the waiting list, cancel. */
export default async function ClassesPage({ searchParams }: PageProps<"/me/classes">) {
  const { error, from, loc, tr, for: forParam } = await searchParams;
  const { t, time, locale, euro } = await getI18n();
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
    .select("*, trainer:profiles(full_name)") // "*": kind/mode/video_url exist only after the calendar SQL
    .gte("starts_at", start === now ? new Date().toISOString() : dayStartIso(start))
    .lt("starts_at", dayStartIso(end))
    .order("starts_at");
  if (location) query = query.eq("location_id", location);
  const [{ data: classes }, { data: locations }, gym, { data: familyRows }, { data: calToken }, base] = await Promise.all([
    query,
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
    getMyGym(),
    // Before the new SQL runs this function does not exist: then there is no family switch.
    supabase.rpc("my_family"),
    supabase.rpc("my_calendar_token"),
    appUrl(),
  ]);
  const family = (familyRows ?? []) as { id: string; full_name: string; is_me: boolean }[];
  const other = typeof forParam === "string" ? family.find((f) => f.id === forParam && !f.is_me) ?? null : null;
  const cancelHours = (gym as { cancel_hours?: number }).cancel_hours ?? 24;
  const lateMs = cancelHours * 3600_000;
  // Book a trainer: their working hours, free or taken (no names)
  const { data: trainerList } = await supabase.rpc("gym_trainers");
  const coaches = (trainerList ?? []) as { id: string; full_name: string }[];
  const coach = coaches.find((c) => c.id === tr) ?? coaches.find((c) => c.id === member.trainer_id) ?? coaches[0] ?? null;
  const { data: slotRows } = coach
    ? await supabase.rpc("trainer_slots", { p_trainer: coach.id, p_from: start, p_days: 7 })
    : { data: [] };
  // Prepaid sessions: a trainer who sells PT packages is booked only with sessions the member has paid for.
  const [{ data: sells }, { data: credits }, { data: coachPkgs }, { data: me }] = coach
    ? await Promise.all([
        supabase.rpc("trainer_sells_pt", { p_trainer: coach.id }),
        supabase.rpc("my_pt_sessions"),
        supabase.from("packages").select("id, name, price, session_count, duration_days").eq("trainer_id", coach.id).eq("active", true).eq("sell_online", true).order("price"),
        supabase.from("members").select("pay_token").eq("id", member.id).maybeSingle(),
      ])
    : [{ data: false }, { data: [] }, { data: [] }, { data: null }];
  const left = ((credits ?? []) as { trainer_id: string; sessions_left: number }[]).find((c) => c.trainer_id === coach?.id)?.sessions_left ?? 0;
  const needsPack = sells === true && left <= 0;
  const slots = (slotRows ?? []) as { starts_at: string; duration_min: number; mode: string; location_id: string | null; busy: boolean }[];
  const slotDays = new Map<string, typeof slots>();
  for (const sl of slots) slotDays.set(dayKey(sl.starts_at), [...(slotDays.get(dayKey(sl.starts_at)) ?? []), sl]);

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
    if (typeof tr === "string" && /^[0-9a-f-]{36}$/.test(tr)) p.set("tr", tr);
    if (other) p.set("for", other.id);
    const s = p.toString();
    return `/me/classes${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">{t("Μαθήματα")}</h1>
      <p className="mb-4 text-sm text-zinc-500">{t("Κλείσε θέση στα μαθήματα ή ραντεβού με γυμναστή, στο γυμναστήριο ή online.")}</p>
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

      {coach && (
        <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <h2 className="mb-1 font-semibold">🏋️ {t("Κλείσε ραντεβού με γυμναστή")}</h2>
          <p className="mb-3 text-sm text-zinc-500">{t("Οι γκρι ώρες είναι ήδη κλεισμένες.")}</p>
          {sells === true && (
            <p className={`mb-3 rounded-xl px-3 py-2 text-sm ${needsPack ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>
              {needsPack ? t("Για να κλείσεις ραντεβού με {name}, αγόρασε πρώτα πακέτο συνεδριών.", { name: coach.full_name }) : t("Σου μένουν {n} προπληρωμένες συνεδρίες με {name}.", { n: left, name: coach.full_name })}
            </p>
          )}
          {needsPack && !!coachPkgs?.length && me?.pay_token && (
            <div className="mb-4 grid gap-2 sm:grid-cols-2">
              {coachPkgs.map((p) => (
                <a key={p.id} href={`/pay/${me.pay_token}?pkg=${p.id}`} className="flex items-center justify-between rounded-xl border border-emerald-600 px-3 py-2 text-sm hover:bg-emerald-50 dark:hover:bg-emerald-950">
                  <span>
                    <span className="font-medium">{p.name}</span>
                    <span className="block text-xs text-zinc-500">{t("{n} συνεδρίες", { n: p.session_count })}{p.duration_days ? ` · ${t("ισχύει {n} ημέρες", { n: p.duration_days })}` : ""}</span>
                  </span>
                  <span className="font-semibold">{euro(p.price)} →</span>
                </a>
              ))}
            </div>
          )}
          {coaches.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-2 text-sm">
              {coaches.map((c) => (
                <Link key={c.id} href={`/me/classes?${new URLSearchParams({ ...(week ? { from: week } : {}), ...(location ? { loc: location } : {}), tr: c.id })}`} className={`rounded-full border px-3 py-1 ${coach.id === c.id ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}>{c.full_name}</Link>
              ))}
            </div>
          )}
          {slotDays.size ? (
            <div className="space-y-3">
              {[...slotDays.entries()].map(([d, list]) => (
                <div key={d}>
                  <p className="mb-1 text-xs font-semibold capitalize text-zinc-500">{dayTitle(d)}</p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((sl) =>
                      sl.busy || needsPack ? (
                        <span key={sl.starts_at} className={`rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-400 dark:bg-zinc-800 ${sl.busy ? "line-through" : ""}`} title={sl.busy ? t("Κλεισμένο") : undefined}>{time(sl.starts_at)}</span>
                      ) : (
                        (sl.mode === "both" ? ["gym", "online"] : [sl.mode]).map((m) => (
                          <form key={sl.starts_at + m} action={bookTrainerSlot.bind(null, coach.id, sl.starts_at, m, week)}>
                            <button type="submit" className="rounded-xl border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">
                              {time(sl.starts_at)}{m === "online" ? " · 💻" : ""}
                            </button>
                          </form>
                        ))
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">{t("Δεν υπάρχουν ώρες αυτές τις μέρες.")}</p>
          )}
        </section>
      )}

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
                const pt = c.kind === "pt";
                const online = c.mode === "online";
                return (
                  <li key={c.id} className={`rounded-2xl border p-4 ${active ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950" : "border-transparent bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{time(c.starts_at)} · {pt ? "🏋️ " : ""}{c.title}{online ? " · 💻 Online" : ""}</p>
                        <p className="text-xs text-zinc-500">
                          {t("{n} λεπτά", { n: c.duration_min })}
                          {trainer ? ` · ${trainer}` : ""}
                          {c.location_id && locName.has(c.location_id) ? ` · ${locName.get(c.location_id)}` : ""}
                        </p>
                        <p className="mt-1 text-xs">
                          {active ? <span className="font-medium text-emerald-700 dark:text-emerald-400">✓ {pt ? t("Έχεις ραντεβού") : t("Έχεις θέση")} <a href={`/me/classes/ics/${c.id}`} className="ml-1 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">📅 {t("Στο ημερολόγιο")}</a>{online && c.video_url && <> · <a href={c.video_url} target="_blank" rel="noreferrer" className="underline">💻 {t("Μπες στη βιντεοκλήση")}</a></>}</span>
                            : status === "waitlisted" ? <span className="font-medium text-amber-700 dark:text-amber-400">⏳ {place.has(c.id) ? t("Σε αναμονή · είσαι {n}ος", { n: place.get(c.id)! }) : t("Σε αναμονή")}</span>
                            : free == null ? null
                            : pt && free > 0 ? <span className="text-sky-700 dark:text-sky-400">{t("Ελεύθερη ώρα με γυμναστή")}</span>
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

      {typeof calToken === "string" && (
        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <h2 className="mb-1 font-semibold">📅 {t("Όλα σου τα ραντεβού στο κινητό σου")}</h2>
          <p className="mb-3 text-sm text-zinc-500">{t("Πάτησε μία φορά: κάθε νέα κράτηση, αλλαγή ή ακύρωση εμφανίζεται μόνη της στο ημερολόγιό σου.")}</p>
          <CalendarLinks base={base} token={calToken} />
        </section>
      )}
    </div>
  );
}
