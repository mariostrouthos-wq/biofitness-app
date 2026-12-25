import Link from "next/link";
import type { ReactNode } from "react";
import { requireStaff } from "@/lib/auth";
import { addDays, dayStartIso, today } from "@/lib/format";
import { Card } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { getI18n } from "@/lib/i18n/server";
import { WhatsAppLink } from "@/components/whatsapp";
import { SearchButton } from "@/components/staff/quick-search";
import { firstName, waDate, waMessage } from "@/lib/whatsapp";
import { getMyGym } from "@/lib/gym";
import { overdueMembers } from "@/lib/dues";
import { CoachAlerts } from "./coach-alerts";

/** The day at a glance: numbers, what waits for the staff, today's classes, memberships ending and money owed. */
export default async function Dashboard() {
  const { t, date, euro, time, locale } = await getI18n();
  const gymName = (await getMyGym()).name;
  const staff = await requireStaff();
  const { supabase, profile } = staff;
  const day = today();
  const in7 = addDays(day, 7);
  const lastWeek = addDays(day, -7);

  const [classes, expiring, dues, checkins, before, paidToday, leads, risk] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, starts_at, duration_min, capacity, bookings(count)")
      .gte("starts_at", dayStartIso(day))
      .lt("starts_at", dayStartIso(addDays(day, 1)))
      .in("bookings.status", ["booked", "attended"])
      .order("starts_at"),
    supabase
      .from("memberships")
      .select("id, ends_on, members(id, full_name, phone), packages(name)")
      .gte("ends_on", day)
      .lte("ends_on", in7)
      .order("ends_on"),
    overdueMembers(supabase),
    supabase.from("attendance").select("id", { count: "exact", head: true }).gte("checked_in_at", dayStartIso(day)),
    supabase.from("attendance").select("id", { count: "exact", head: true }).gte("checked_in_at", dayStartIso(lastWeek)).lt("checked_in_at", dayStartIso(addDays(lastWeek, 1))),
    supabase.from("payments").select("amount").eq("paid_on", day).limit(1000),
    // Before their SQL runs these two give an error: then the rows are simply not shown.
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("stage", "new"),
    supabase.rpc("members_at_risk", { p_days: 12 }),
  ]);
  const owed = dues.reduce((s, d) => s + d.due_now, 0);
  const income = (paidToday.data ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const riskCount = Array.isArray(risk.data) ? risk.data.length : 0;
  const now = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Nicosia" }).format(new Date(day + "T12:00:00Z"));

  const waiting: { href: string; icon: IconName; text: string }[] = [
    ...(leads.count ? [{ href: "/leads", icon: "leads" as const, text: leads.count === 1 ? t("1 νέος ενδιαφερόμενος περιμένει τηλέφωνο") : t("{n} νέοι ενδιαφερόμενοι περιμένουν τηλέφωνο", { n: leads.count }) }] : []),
    ...(riskCount ? [{ href: "/members/at-risk", icon: "alert" as const, text: riskCount === 1 ? t("1 μέλος σταμάτησε να έρχεται") : t("{n} μέλη σταμάτησαν να έρχονται", { n: riskCount }) }] : []),
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-500 first-letter:uppercase">{now}</p>
          <h1 className="text-2xl font-semibold">{profile.full_name ? t("Γεια σου, {name}", { name: profile.full_name.split(" ")[0] }) : t("Αρχική")}</h1>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Quick href="/kiosk" icon="scan" primary>{t("Σάρωση")}</Quick>
          <Quick href="/members/new" icon="plus">{t("Νέο μέλος")}</Quick>
        </div>
      </div>

      <SearchButton className="mb-4 flex h-12 w-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white px-4 text-left text-zinc-500 shadow-sm lg:hidden dark:border-zinc-800 dark:bg-zinc-900">
        <Icon name="search" />{t("Βρες μέλος για check-in ή πληρωμή")}
      </SearchButton>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Check-in σήμερα")} value={checkins.count ?? 0} note={t("{n} την ίδια μέρα πριν μία εβδομάδα", { n: before.count ?? 0 })} />
        <Stat label={t("Εισπράξεις σήμερα")} value={euro(income)} href="/payments" />
        <Stat label={t("Λήγουν σε 7 ημέρες")} value={expiring.data?.length ?? 0} href="#expiring" />
        <Stat label={t("Ληξιπρόθεσμα")} value={euro(owed)} href="/payments" tone={owed > 0 ? "text-red-600 dark:text-red-400" : ""} />
      </div>

      {waiting.length > 0 && (
        <ul className="mb-4 divide-y divide-amber-200 overflow-hidden rounded-2xl border border-amber-300 bg-amber-50 text-sm text-amber-950 dark:divide-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {waiting.map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-amber-100 dark:hover:bg-amber-900">
                <Icon name={w.icon} className="h-5 w-5 shrink-0" /><span className="flex-1 font-medium">{w.text}</span><span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mb-4"><CoachAlerts staff={staff} /></div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t("Μαθήματα σήμερα")}>
          <ul className="-mx-2">
            {classes.data?.map((c) => {
              const n = (c.bookings as unknown as { count: number }[])[0]?.count ?? 0;
              const full = Math.min(100, Math.round((n / Math.max(c.capacity, 1)) * 100));
              return (
                <li key={c.id}>
                  <Link href={`/classes/${c.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800">
                    <span className="w-16 shrink-0 tabular-nums text-zinc-500">{time(c.starts_at)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.title}</span>
                      <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700"><span className={`block h-full rounded-full ${full >= 100 ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${full}%` }} /></span>
                    </span>
                    <span className="shrink-0 tabular-nums">{n}/{c.capacity}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!classes.data?.length && <Empty>{t("Κανένα μάθημα σήμερα.")} <Link className="font-medium text-emerald-700 underline dark:text-emerald-400" href="/classes">{t("Πρόγραμμα μαθημάτων")}</Link></Empty>}
        </Card>

        <div id="expiring" className="min-w-0 scroll-mt-20">
          <Card title={t("Συνδρομές που λήγουν σε 7 ημέρες")}>
            <ul>
              {expiring.data?.map((m) => {
                const member = m.members as unknown as { id: string; full_name: string; phone: string | null } | null;
                const pkg = m.packages as unknown as { name: string } | null;
                return (
                  <Person key={m.id} id={member?.id} name={member?.full_name} sub={[pkg?.name, date(m.ends_on)].filter(Boolean).join(" · ")}>
                    <WhatsAppLink
                      phone={member?.phone}
                      title={t("Υπενθύμιση λήξης στο WhatsApp")}
                      text={waMessage("expiring", "el", { name: firstName(member?.full_name), package: pkg?.name, endDate: waDate(m.ends_on), appUrl: "", gym: gymName })}
                    />
                  </Person>
                );
              })}
            </ul>
            {!expiring.data?.length && <Empty>{t("Καμία συνδρομή δεν λήγει αυτή την εβδομάδα.")}</Empty>}
          </Card>
        </div>

        <Card title={t("Ληξιπρόθεσμες οφειλές")}>
          <ul>
            {dues.slice(0, 8).map((d) => (
              <Person key={d.member_id} id={d.member_id} tab="payments" name={d.full_name} sub={<span className="font-medium text-red-600 dark:text-red-400">{euro(d.due_now)}</span>}>
                <WhatsAppLink
                  phone={d.phone}
                  title={t("Υπενθύμιση οφειλής στο WhatsApp")}
                  text={waMessage("balance", "el", { name: firstName(d.full_name), balance: euro(d.due_now), appUrl: "", gym: gymName })}
                />
              </Person>
            ))}
          </ul>
          {!dues.length && <Empty>{t("Κανείς δεν χρωστά. Μπράβο!")}</Empty>}
          {dues.length > 8 && <Link href="/payments" className="mt-2 inline-block text-sm font-medium text-emerald-700 underline dark:text-emerald-400">{t("Όλες ({n})", { n: dues.length })}</Link>}
        </Card>
      </div>
    </>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="py-2 text-sm text-zinc-500">{children}</p>;

function Quick({ href, icon, primary, children }: { href: string; icon: IconName; primary?: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium sm:flex-none ${primary ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-zinc-300 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"}`}>
      <Icon name={icon} />{children}
    </Link>
  );
}

function Stat({ label, value, note, href, tone = "" }: { label: string; value: ReactNode; note?: string; href?: string; tone?: string }) {
  const body = (
    <>
      <p className="text-sm text-zinc-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
      {note && <p className="mt-0.5 text-xs text-zinc-500">{note}</p>}
    </>
  );
  const box = "block rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
  return href ? <Link href={href} className={`${box} hover:border-emerald-600`}>{body}</Link> : <div className={box}>{body}</div>;
}

function Person({ id, name, sub, tab, children }: { id?: string; name?: string; sub: ReactNode; tab?: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 border-b border-zinc-100 last:border-0 dark:border-zinc-800">
      <Link href={`/members/${id}${tab ? `?tab=${tab}` : ""}`} className="min-w-0 flex-1 py-2.5 text-sm">
        <span className="block truncate font-medium">{name}</span>
        <span className="block text-xs text-zinc-500">{sub}</span>
      </Link>
      {children}
    </li>
  );
}
