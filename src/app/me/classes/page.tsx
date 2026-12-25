import { io } from "next/cache";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { addDays, dayStartIso, today } from "@/lib/format";
import { ErrorNote, OkNote } from "@/components/ui";
import { Button, TextButton } from "@/components/button";
import { NotLinked } from "../not-linked";
import { getMyGym } from "@/lib/gym";
import { bookClass, bookTrainerSlot, cancelClass, familyClass } from "./actions";
import { CalendarLinks } from "@/components/calendar-links";
import { appUrl } from "@/lib/app-url";

const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Nicosia" }).format(new Date(iso));

type Session = {
  id: string; title: string; starts_at: string; duration_min: number; capacity: number; location_id: string | null;
  kind?: string; mode?: string; video_url?: string | null; trainer: { full_name: string } | null;
};
const STRIP = 14; // days shown in the day strip

/** Classes for members, one day at a time: book or join the waiting list; a trainer's free hours; and the member's own bookings. */
export default async function ClassesPage({ searchParams }: PageProps<"/me/classes">) {
  const { error, done, from, loc, tr, for: forParam, view: viewParam } = await searchParams;
  const { t, time, locale, euro } = await getI18n();
  const { supabase, member, profile } = await requireMember();
  if (!member) return <NotLinked email={profile.email} />;
  await io(); // the time of the request (classes from now on)

  const now = today();
  const asked = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) && from > now ? from : null;
  // The strip starts today and moves 14 days at a time
  const jump = asked ? Math.floor((Date.parse(asked) - Date.parse(now)) / 86400000 / STRIP) : 0;
  const start = addDays(now, jump * STRIP);
  const end = addDays(start, STRIP);
  const location = typeof loc === "string" && /^[0-9a-f-]{36}$/.test(loc) ? loc : null;

  let query = supabase
    .from("class_sessions")
    .select("*, trainer:profiles(full_name)") // "*": kind/mode/video_url exist only after the calendar SQL
    .gte("starts_at", start === now ? new Date().toISOString() : dayStartIso(start))
    .lt("starts_at", dayStartIso(end))
    .order("starts_at");
  if (location) query = query.eq("location_id", location);
  const [{ data: classRows }, { data: locations }, gym, { data: familyRows }, { data: calToken }, base] = await Promise.all([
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
  const cancelHours = gym.cancel_hours ?? 24;
  const lateMs = cancelHours * 3600_000;
  // Book a trainer: their working hours, free or taken (no names)
  const { data: trainerList } = await supabase.rpc("gym_trainers");
  const coaches = (trainerList ?? []) as { id: string; full_name: string }[];
  const coach = coaches.find((c) => c.id === tr) ?? coaches.find((c) => c.id === member.trainer_id) ?? coaches[0] ?? null;
  const view = viewParam === "mine" || (viewParam === "coach" && coach) ? viewParam : "classes";
  const { data: slotRows } = coach
    ? await supabase.rpc("trainer_slots", { p_trainer: coach.id, p_from: start, p_days: STRIP })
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

  // Everything the member (or the chosen family member) has booked from now on, whatever day is open
  const nowIso = new Date().toISOString();
  const { data: ownRows } = await supabase
    .from("bookings").select("status, class:class_sessions!inner(*, trainer:profiles(full_name))")
    .eq("member_id", member.id).in("status", ["booked", "attended", "waitlisted"]).gte("class.starts_at", nowIso).limit(60);
  const own = ((ownRows ?? []) as unknown as { class: Session }[]).map((b) => b.class);
  const listed = (classRows ?? []) as unknown as Session[];
  const ids = [...new Set([...listed, ...(other ? [] : own)].map((c) => c.id))];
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

  // Which days have something to book, and the day that is open
  const days = Array.from({ length: STRIP }, (_, i) => addDays(start, i));
  const classDays = new Map<string, Session[]>();
  for (const c of listed) classDays.set(dayKey(c.starts_at), [...(classDays.get(dayKey(c.starts_at)) ?? []), c]);
  const freeOn = (d: string) => (view === "coach" ? !!slotDays.get(d)?.some((x) => !x.busy) : classDays.has(d));
  const day = asked ?? days.find(freeOn) ?? start;
  const mineList = (other ? listed.filter((c) => ["booked", "attended", "waitlisted"].includes(myStatus.get(c.id) ?? "")) : own).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const daySlots = slotDays.get(day) ?? [];

  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const dayTitle = (d: string) => (d === now ? t("Σήμερα") : d === addDays(now, 1) ? t("Αύριο") : fmt(d, { weekday: "long", day: "numeric", month: "long" }));
  const queryOf = (change: Record<string, string | null> = {}) => {
    const all: Record<string, string | null> = { view: view === "classes" ? null : view, from: asked, loc: location, tr: typeof tr === "string" ? coach?.id ?? null : null, for: other?.id ?? null, ...change };
    return new URLSearchParams(Object.entries(all).filter((e): e is [string, string] => !!e[1])).toString();
  };
  const href = (change: Record<string, string | null> = {}) => { const s = queryOf(change); return `/me/classes${s ? `?${s}` : ""}`; };
  const here = queryOf({ from: view === "mine" ? null : day });

  const item = (c: Session, withDay = false) => {
    const status = myStatus.get(c.id);
    const s = taken.get(c.id);
    const free = spotsError ? null : Math.max(c.capacity - (s?.taken ?? 0), 0);
    const trainer = c.trainer?.full_name;
    const active = status === "booked" || status === "attended";
    const pt = c.kind === "pt";
    const online = c.mode === "online";
    return (
      <li key={c.id} className={`rounded-2xl border p-4 ${active ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950" : "border-transparent bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800"}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">{withDay ? <span className="first-letter:uppercase">{dayTitle(dayKey(c.starts_at))}, </span> : null}{time(c.starts_at)} · {c.title}{online ? " · Online" : ""}</p>
            <p className="text-xs text-zinc-500">
              {t("{n} λεπτά", { n: c.duration_min })}
              {trainer ? ` · ${trainer}` : ""}
              {c.location_id && locName.has(c.location_id) ? ` · ${locName.get(c.location_id)}` : ""}
            </p>
            <p className="mt-1 text-xs">
              {active ? <span className="font-medium text-emerald-700 dark:text-emerald-400">✓ {pt ? t("Έχεις ραντεβού") : t("Έχεις θέση")} <a href={`/me/classes/ics/${c.id}`} className="ml-1 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{t("Στο ημερολόγιο")}</a>{online && c.video_url && <> · <a href={c.video_url} target="_blank" rel="noreferrer" className="underline">{t("Μπες στη βιντεοκλήση")}</a></>}</span>
                : status === "waitlisted" ? <span className="font-medium text-amber-700 dark:text-amber-400">{place.has(c.id) ? t("Σε αναμονή · είσαι {n}ος", { n: place.get(c.id)! }) : t("Σε αναμονή")}</span>
                : free == null ? null
                : pt && free > 0 ? <span className="text-sky-700 dark:text-sky-400">{t("Ελεύθερη ώρα με γυμναστή")}</span>
                : free > 0 ? <span className="text-zinc-600 dark:text-zinc-400">{free === 1 ? t("1 ελεύθερη θέση") : t("{n} ελεύθερες θέσεις", { n: free })}</span>
                : <span className="text-amber-700 dark:text-amber-400">{t("Πλήρες")}{s?.waiting ? ` · ${t("{n} σε αναμονή", { n: s.waiting })}` : ""}</span>}
            </p>
          </div>
          {active || status === "waitlisted" ? (
            status !== "waitlisted" && new Date(c.starts_at).getTime() - Date.parse(nowIso) < lateMs ? (
              <span className="shrink-0 max-w-28 text-right text-xs text-zinc-500">{t("Η ακύρωση έκλεισε")}</span>
            ) : (
              <form action={other ? familyClass.bind(null, c.id, other.id, true, here) : cancelClass.bind(null, c.id, here)}>
                <Button type="submit" variant="ghost" confirm={status === "waitlisted" ? undefined : t("Να ακυρωθεί η κράτηση;")} className="min-h-11 shrink-0 rounded-xl">{status === "waitlisted" ? t("Έξοδος") : t("Ακύρωση")}</Button>
              </form>
            )
          ) : (
            <form action={other ? familyClass.bind(null, c.id, other.id, false, here) : bookClass.bind(null, c.id, here)} className="shrink-0 text-right">
              <Button type="submit" className={`min-h-11 rounded-xl font-semibold ${free === 0 ? "bg-amber-600! hover:bg-amber-700!" : ""}`}>{free === 0 ? t("Αναμονή") : t("Κράτηση")}</Button>
              {free !== 0 && new Date(c.starts_at).getTime() - Date.parse(nowIso) < lateMs && <p className="mt-1 text-[11px] text-zinc-500">{t("Χωρίς ακύρωση")}</p>}
            </form>
          )}
        </div>
      </li>
    );
  };

  const strip = (
    <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {jump > 0 && <Link href={href({ from: jump > 1 ? addDays(start, -STRIP) : null })} aria-label={t("Προηγούμενες μέρες")} className={dayBox(false)}>←</Link>}
      {days.map((d) => (
        <Link key={d} href={href({ from: d })} scroll={false} aria-current={d === day ? "date" : undefined} aria-label={fmt(d, { weekday: "long", day: "numeric", month: "long" })} className={dayBox(d === day)}>
          <span className="text-[11px]">{fmt(d, { weekday: "short" })}</span>
          <span className="text-lg font-semibold leading-tight tabular-nums">{fmt(d, { day: "numeric" })}</span>
          <span className={`h-1.5 w-1.5 rounded-full ${freeOn(d) ? (d === day ? "bg-white" : "bg-emerald-600") : ""}`} />
        </Link>
      ))}
      <Link href={href({ from: end })} aria-label={t("Επόμενες μέρες")} className={dayBox(false)}>→</Link>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Κρατήσεις")}</h1>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {done === "booked" && <OkNote>{t("Έγινε! Θα τη βρεις στις «Κρατήσεις μου».")}</OkNote>}
      {done === "cancelled" && <OkNote>{t("Η κράτηση ακυρώθηκε.")}</OkNote>}

      <nav className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-zinc-200/70 p-1 text-sm font-medium dark:bg-zinc-800">
        {([["classes", t("Μαθήματα")], ...(coach ? [["coach", t("Γυμναστής")]] : []), ["mine", `${t("Κρατήσεις μου")}${mineList.length ? ` (${mineList.length})` : ""}`]] as [string, string][]).map(([v, label]) => (
          <Link key={v} href={href({ view: v === "classes" ? null : v, from: null })} aria-current={view === v ? "page" : undefined} className={`flex min-h-10 items-center justify-center rounded-lg px-1 text-center leading-tight ${view === v ? "bg-white shadow-sm dark:bg-zinc-950" : "text-zinc-600 dark:text-zinc-400"}`}>{label}</Link>
        ))}
      </nav>

      {view !== "coach" && family.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-500">{t("Κράτηση για:")}</span>
          {family.map((f) => <Link key={f.id} href={href({ for: f.is_me ? null : f.id })} className={pill(other ? other.id === f.id : f.is_me)}>{f.is_me ? t("Εγώ") : f.full_name.split(" ")[0]}</Link>)}
        </div>
      )}
      {view === "classes" && (locations?.length ?? 0) > 1 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={href({ loc: null })} className={pill(!location)}>{t("Όλα")}</Link>
          {locations!.map((l) => <Link key={l.id} href={href({ loc: l.id })} className={pill(location === l.id)}>{l.name}</Link>)}
        </div>
      )}

      {view === "classes" && (
        <>
          {strip}
          <h2 className="font-semibold first-letter:uppercase">{dayTitle(day)}</h2>
          {classDays.has(day)
            ? <ul className="space-y-2">{classDays.get(day)!.map((c) => item(c))}</ul>
            : <p className={`${card} text-sm text-zinc-500`}>{t("Δεν υπάρχουν μαθήματα αυτή τη μέρα.")} {days.some(freeOn) ? t("Οι μέρες με τελεία έχουν.") : ""}</p>}
        </>
      )}

      {view === "coach" && coach && (
        <>
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
            <h2 className="mb-1 font-semibold">{t("Κλείσε ραντεβού με γυμναστή")}</h2>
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
                  <Link key={c.id} href={href({ tr: c.id })} className={pill(coach.id === c.id)}>{c.full_name}</Link>
                ))}
              </div>
            )}
          </section>
          {strip}
          <h2 className="font-semibold first-letter:uppercase">{dayTitle(day)}</h2>
          {daySlots.length ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {daySlots.map((sl) =>
                      sl.busy || needsPack ? (
                        <span key={sl.starts_at} className={`flex min-h-11 items-center justify-center rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-400 dark:bg-zinc-800 ${sl.busy ? "line-through" : ""}`} title={sl.busy ? t("Κλεισμένο") : undefined}>{time(sl.starts_at)}</span>
                      ) : (
                        (sl.mode === "both" ? ["gym", "online"] : [sl.mode]).map((m) => (
                          <form key={sl.starts_at + m} action={bookTrainerSlot.bind(null, coach.id, sl.starts_at, m, here)}>
                            <TextButton type="submit" className="min-h-11 w-full rounded-xl border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">
                              {time(sl.starts_at)}{m === "online" ? " · Online" : ""}
                            </TextButton>
                          </form>
                        ))
                      ),
                    )}
            </div>
          ) : (
            <p className={`${card} text-sm text-zinc-500`}>{t("Δεν υπάρχουν ώρες αυτή τη μέρα.")} {days.some(freeOn) ? t("Οι μέρες με τελεία έχουν.") : ""}</p>
          )}
        </>
      )}

      {view === "mine" && (mineList.length
        ? <ul className="space-y-2">{mineList.map((c) => item(c, true))}</ul>
        : <p className={`${card} text-sm text-zinc-500`}>{t("Δεν έχεις κρατήσεις. Διάλεξε μέρα από τα «Μαθήματα».")}</p>)}

      <p className="text-xs text-zinc-500">{t("Δωρεάν ακύρωση μέχρι {n} ώρες πριν το μάθημα. Μετά δεν γίνεται ακύρωση.", { n: cancelHours })}</p>

      {view === "mine" && typeof calToken === "string" && (
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
          <h2 className="mb-1 font-semibold">{t("Όλα σου τα ραντεβού στο κινητό σου")}</h2>
          <p className="mb-3 text-sm text-zinc-500">{t("Πάτησε μία φορά: κάθε νέα κράτηση, αλλαγή ή ακύρωση εμφανίζεται μόνη της στο ημερολόγιό σου.")}</p>
          <CalendarLinks base={base} token={calToken} />
        </section>
      )}
    </div>
  );
}

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";
const pill = (on: boolean) => `inline-flex min-h-9 items-center rounded-full border px-3 ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`;
const dayBox = (on: boolean) => `flex h-16 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl ${on ? "bg-emerald-600 text-white" : "bg-white ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800"}`;
