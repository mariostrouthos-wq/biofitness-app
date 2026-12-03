import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { BarChart, HBarList, SplitBar } from "@/components/charts";
import { Card, PageTitle, Table, Td } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

const MONTHS = ["Ιαν", "Φεβ", "Μαρ", "Απρ", "Μάι", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"];
const METHOD: Record<string, string> = { cash: "Μετρητά", card: "Κάρτα", bank: "Τράπεζα" };

type Supa = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

/** PostgREST returns at most 1000 rows per request, so page through. */
async function fetchAll<T>(supabase: Supa, table: string, columns: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

type Member = { id: string; full_name: string; status: string; gender: string | null };
type Payment = { member_id: string; amount: number; paid_on: string; method: string };
type Membership = { member_id: string; package_id: string; starts_on: string; ends_on: string | null; price: number };
type Expense = { amount: number; spent_on: string };
type Pkg = { id: string; name: string };
type Balance = { member_id: string; balance: number };

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);

function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className={`mt-1 text-xs ${tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : "text-zinc-500"}`}>{note}</p>}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const { t, date, euro, lang } = await getI18n();
  const months = MONTHS.map((m) => t(m));
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const now = today();
  const thisYear = Number(now.slice(0, 4));
  const year = typeof sp.year === "string" && /^\d{4}$/.test(sp.year) ? Number(sp.year) : thisYear;

  const [members, payments, memberships, expenses, packages, balances] = await Promise.all([
    fetchAll<Member>(supabase, "members", "id, full_name, status, gender"),
    fetchAll<Payment>(supabase, "payments", "member_id, amount, paid_on, method"),
    fetchAll<Membership>(supabase, "memberships", "member_id, package_id, starts_on, ends_on, price"),
    fetchAll<Expense>(supabase, "expenses", "amount, spent_on"),
    fetchAll<Pkg>(supabase, "packages", "id, name"),
    fetchAll<Balance>(supabase, "member_balances", "member_id, balance"),
  ]);
  const nameOf = new Map(members.map((m) => [m.id, m.full_name]));
  const pkgName = new Map(packages.map((p) => [p.id, p.name]));

  // ---- Sales (payments received) ----
  const byMonth = (rows: { d: string; v: number }[], y: number) => {
    const a = Array(12).fill(0) as number[];
    for (const r of rows) if (Number(r.d.slice(0, 4)) === y) a[Number(r.d.slice(5, 7)) - 1] += r.v;
    return a;
  };
  const pay = payments.map((p) => ({ d: p.paid_on, v: Number(p.amount) }));
  const exp = expenses.map((e) => ({ d: e.spent_on, v: Number(e.amount) }));
  const salesY = byMonth(pay, year);
  const salesPrev = byMonth(pay, year - 1);
  const expY = byMonth(exp, year);
  const yearsWithData = [...new Set([...payments.map((p) => Number(p.paid_on.slice(0, 4))), thisYear])].sort();
  const salesByYear = yearsWithData.map((y) => sum(byMonth(pay, y)));

  // Year-to-date comparison: same months of last year (whole year if looking at a past year).
  const monthsSoFar = year === thisYear ? Number(now.slice(5, 7)) : 12;
  const ytd = sum(salesY.slice(0, monthsSoFar));
  const ytdPrev = sum(salesPrev.slice(0, monthsSoFar));
  const growth = ytdPrev > 0 ? Math.round(((ytd - ytdPrev) / ytdPrev) * 100) : null;
  const totalExp = sum(expY);

  // ---- Members ----
  const firstStart = new Map<string, string>();
  for (const ms of memberships) {
    const cur = firstStart.get(ms.member_id);
    if (!cur || ms.starts_on < cur) firstStart.set(ms.member_id, ms.starts_on);
  }
  const newY = byMonth([...firstStart.values()].map((d) => ({ d, v: 1 })), year);
  const newPrev = byMonth([...firstStart.values()].map((d) => ({ d, v: 1 })), year - 1);
  const active = members.filter((m) => m.status === "active");
  const genderParts = (list: Member[]) => [
    { label: t("Άνδρες"), value: list.filter((m) => m.gender === "male").length, color: "var(--viz-1)" },
    { label: t("Γυναίκες"), value: list.filter((m) => m.gender === "female").length, color: "var(--viz-2)" },
    { label: t("Άγνωστο"), value: list.filter((m) => m.gender !== "male" && m.gender !== "female").length, color: "var(--viz-neutral)" },
  ];

  // Members with a running membership at the end of each of the last 24 months.
  const trendLabels: string[] = [];
  const trendValues: number[] = [];
  for (let i = 23; i >= 0; i--) {
    const d = new Date(Date.UTC(thisYear, Number(now.slice(5, 7)) - 1 - i + 1, 0)); // last day of month
    const iso = d.toISOString().slice(0, 10);
    const set = new Set<string>();
    for (const ms of memberships) if (ms.starts_on <= iso && (!ms.ends_on || ms.ends_on >= iso)) set.add(ms.member_id);
    trendLabels.push(`${months[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`);
    trendValues.push(set.size);
  }

  // Renewal rate: memberships that ended in the selected year (up to today); renewed if
  // the same member started another one within 30 days before/after the end.
  const ended = memberships.filter((ms) => ms.ends_on && ms.ends_on <= now && Number(ms.ends_on.slice(0, 4)) === year);
  const startsBy = new Map<string, string[]>();
  for (const ms of memberships) startsBy.set(ms.member_id, [...(startsBy.get(ms.member_id) ?? []), ms.starts_on]);
  const renewed = ended.filter((ms) =>
    (startsBy.get(ms.member_id) ?? []).some((s) => s > ms.starts_on && s >= addDays(ms.ends_on!, -30) && s <= addDays(ms.ends_on!, 30)),
  ).length;
  const renewalRate = pct(renewed, ended.length);

  // ---- Packages sold in the year ----
  const pk = new Map<string, { value: number; count: number }>();
  for (const ms of memberships) {
    if (Number(ms.starts_on.slice(0, 4)) !== year) continue;
    const k = pkgName.get(ms.package_id) ?? "—";
    const cur = pk.get(k) ?? { value: 0, count: 0 };
    pk.set(k, { value: cur.value + Number(ms.price), count: cur.count + 1 });
  }
  const pkgRows = [...pk.entries()].sort((a, b) => b[1].value - a[1].value);
  const pkgTop = pkgRows.slice(0, 9).map(([label, v]) => ({ label, value: v.value, sub: t("{n} συνδρ.", { n: v.count }) }));
  if (pkgRows.length > 9) {
    const rest = pkgRows.slice(9);
    pkgTop.push({ label: t("Άλλα"), value: sum(rest.map((r) => r[1].value)), sub: t("{n} συνδρ.", { n: sum(rest.map((r) => r[1].count)) }) });
  }
  const soldY = sum(pkgRows.map((r) => r[1].count));
  const avgTicket = soldY ? sum(pkgRows.map((r) => r[1].value)) / soldY : 0;

  // Payment methods in the year
  const methods = ["cash", "card", "bank"].map((m, i) => ({
    label: t(METHOD[m]),
    value: payments.filter((p) => p.method === m && Number(p.paid_on.slice(0, 4)) === year).length,
    color: ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)"][i],
  }));

  // ---- Lists ----
  const owing = balances.filter((b) => Number(b.balance) > 0).sort((a, b) => Number(b.balance) - Number(a.balance));
  const totalOwing = sum(owing.map((b) => Number(b.balance)));
  const in30 = addDays(now, 30);
  const latestEnd = new Map<string, Membership>();
  for (const ms of memberships) {
    const cur = latestEnd.get(ms.member_id);
    if (!cur || (ms.ends_on ?? "9999") > (cur.ends_on ?? "9999")) latestEnd.set(ms.member_id, ms);
  }
  const expiring = [...latestEnd.values()]
    .filter((ms) => ms.ends_on && ms.ends_on >= now && ms.ends_on <= in30)
    .sort((a, b) => a.ends_on!.localeCompare(b.ends_on!));

  const yearOptions = [...new Set([...yearsWithData, thisYear])].sort((a, b) => b - a);

  return (
    <>
      <PageTitle
        action={
          <nav className="flex flex-wrap gap-1 text-sm">
            {yearOptions.map((y) => (
              <Link
                key={y}
                href={`/reports?year=${y}`}
                className={`rounded-lg px-3 py-1 ${y === year ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"}`}
              >
                {y}
              </Link>
            ))}
          </nav>
        }
      >
        {t("Αναφορές {year}", { year })}
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label={year === thisYear ? t("Πωλήσεις φέτος") : t("Πωλήσεις {year}", { year })}
          value={euro(sum(salesY))}
          note={growth === null ? undefined : `${growth >= 0 ? "▲" : "▼"} ${t("{pct}% από {year}", { pct: Math.abs(growth), year: year - 1 })}${year === thisYear ? " " + t("(ίδιο διάστημα)") : ""}`}
          tone={growth === null ? undefined : growth >= 0 ? "good" : "bad"}
        />
        <Kpi label={t("Κέρδος (πωλήσεις − έξοδα)")} value={euro(sum(salesY) - totalExp)} note={t("Έξοδα {amount}", { amount: euro(totalExp) })} />
        <Kpi label={t("Ενεργά μέλη")} value={String(active.length)} note={t("από {n} συνολικά", { n: members.length })} />
        <Kpi label={t("Ανεξόφλητα")} value={euro(totalOwing)} note={t("{n} μέλη χρωστούν", { n: owing.length })} tone={owing.length ? "bad" : undefined} />
        <Kpi label={t("Νέα μέλη {year}", { year })} value={String(sum(newY))} note={`${year - 1}: ${sum(newPrev)}`} />
        <Kpi label={t("Συνδρομές που πουλήθηκαν")} value={String(soldY)} note={t("Μέση αξία {amount}", { amount: euro(avgTicket) })} />
        <Kpi label={t("Ποσοστό ανανέωσης")} value={renewalRate === null ? "—" : `${renewalRate}%`} note={t("{n} από {total} που έληξαν", { n: renewed, total: ended.length })} />
        <Kpi label={t("Λήξεις επόμενες 30 μέρες")} value={String(expiring.length)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Πωλήσεις ανά μήνα")}>
          <BarChart
            lang={lang}
            labels={months}
            bars={{ name: String(year), values: salesY, color: "var(--viz-1)" }}
            line={{ name: String(year - 1), values: salesPrev, color: "var(--viz-2)" }}
            format="euro"
          />
        </Card>
        <Card title={t("Πωλήσεις ανά έτος")}>
          <BarChart lang={lang} labels={yearsWithData.map(String)} bars={{ name: t("Πωλήσεις"), values: salesByYear, color: "var(--viz-1)" }} format="euro" />
        </Card>
        <Card title={t("Μέλη με ενεργή συνδρομή (τελευταίοι 24 μήνες)")}>
          <BarChart lang={lang} labels={trendLabels} bars={{ name: t("Μέλη"), values: trendValues, color: "var(--viz-1)" }} />
        </Card>
        <Card title={t("Νέα μέλη ανά μήνα ({year})", { year })}>
          <BarChart
            lang={lang}
            labels={months}
            bars={{ name: String(year), values: newY, color: "var(--viz-1)" }}
            line={{ name: String(year - 1), values: newPrev, color: "var(--viz-2)" }}
          />
          <p className="mt-2 text-xs text-zinc-500">{t("Νέο μέλος = η πρώτη του συνδρομή ξεκίνησε εκείνο τον μήνα.")}</p>
        </Card>
        <Card title={t("Άνδρες / Γυναίκες")}>
          <p className="mb-2 text-sm text-zinc-500">{t("Ενεργά μέλη")}</p>
          <SplitBar lang={lang} parts={genderParts(active)} />
          <p className="mb-2 mt-5 text-sm text-zinc-500">{t("Όλα τα μέλη")}</p>
          <SplitBar lang={lang} parts={genderParts(members)} />
          <p className="mb-2 mt-5 text-sm text-zinc-500">{t("Πληρωμές {year} ανά τρόπο", { year })}</p>
          <SplitBar lang={lang} parts={methods} />
        </Card>
        <Card title={t("Πωλήσεις ανά πακέτο ({year})", { year })}>
          <HBarList lang={lang} rows={pkgTop} format="euro" />
        </Card>
      </div>

      <div className="mt-4">
        <Card title={t("Έσοδα, έξοδα και κέρδος ανά μήνα ({year})", { year })}>
          <Table head={[t("Μήνας"), t("Πωλήσεις"), t("Έξοδα"), t("Κέρδος"), t("Πωλήσεις {year}", { year: year - 1 })]}>
            {months.map((m, i) => (
              <tr key={m}>
                <Td>{m}</Td>
                <Td className="tabular-nums">{euro(salesY[i])}</Td>
                <Td className="tabular-nums">{euro(expY[i])}</Td>
                <Td className={`tabular-nums ${salesY[i] - expY[i] < 0 ? "text-red-600" : ""}`}>{euro(salesY[i] - expY[i])}</Td>
                <Td className="tabular-nums text-zinc-500">{euro(salesPrev[i])}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td>{t("Σύνολο")}</Td>
              <Td className="tabular-nums">{euro(sum(salesY))}</Td>
              <Td className="tabular-nums">{euro(totalExp)}</Td>
              <Td className="tabular-nums">{euro(sum(salesY) - totalExp)}</Td>
              <Td className="tabular-nums text-zinc-500">{euro(sum(salesPrev))}</Td>
            </tr>
          </Table>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={t("Μεγαλύτερες οφειλές")}>
          <Table head={[t("Μέλος"), t("Οφειλή")]} empty={!owing.length}>
            {owing.slice(0, 15).map((b) => (
              <tr key={b.member_id}>
                <Td><Link className="underline" href={`/members/${b.member_id}`}>{nameOf.get(b.member_id) ?? "—"}</Link></Td>
                <Td className="tabular-nums text-red-600">{euro(b.balance)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title={t("Λήγουν τις επόμενες 30 μέρες")}>
          <Table head={[t("Μέλος"), t("Πακέτο"), t("Λήξη")]} empty={!expiring.length}>
            {expiring.map((ms) => (
              <tr key={ms.member_id}>
                <Td><Link className="underline" href={`/members/${ms.member_id}`}>{nameOf.get(ms.member_id) ?? "—"}</Link></Td>
                <Td>{pkgName.get(ms.package_id) ?? "—"}</Td>
                <Td>{date(ms.ends_on)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
