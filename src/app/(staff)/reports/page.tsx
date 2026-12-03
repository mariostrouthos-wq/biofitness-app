import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { addDays, date, euro, today } from "@/lib/format";
import { BarChart, HBarList, SplitBar } from "@/components/charts";
import { Card, PageTitle, Table, Td } from "@/components/ui";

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
    { label: "Άνδρες", value: list.filter((m) => m.gender === "male").length, color: "var(--viz-1)" },
    { label: "Γυναίκες", value: list.filter((m) => m.gender === "female").length, color: "var(--viz-2)" },
    { label: "Άγνωστο", value: list.filter((m) => m.gender !== "male" && m.gender !== "female").length, color: "var(--viz-neutral)" },
  ];

  // Members with a running membership at the end of each of the last 24 months.
  const trendLabels: string[] = [];
  const trendValues: number[] = [];
  for (let i = 23; i >= 0; i--) {
    const d = new Date(Date.UTC(thisYear, Number(now.slice(5, 7)) - 1 - i + 1, 0)); // last day of month
    const iso = d.toISOString().slice(0, 10);
    const set = new Set<string>();
    for (const ms of memberships) if (ms.starts_on <= iso && (!ms.ends_on || ms.ends_on >= iso)) set.add(ms.member_id);
    trendLabels.push(`${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`);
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
  const pkgTop = pkgRows.slice(0, 9).map(([label, v]) => ({ label, value: v.value, sub: `${v.count} συνδρ.` }));
  if (pkgRows.length > 9) {
    const rest = pkgRows.slice(9);
    pkgTop.push({ label: "Άλλα", value: sum(rest.map((r) => r[1].value)), sub: `${sum(rest.map((r) => r[1].count))} συνδρ.` });
  }
  const soldY = sum(pkgRows.map((r) => r[1].count));
  const avgTicket = soldY ? sum(pkgRows.map((r) => r[1].value)) / soldY : 0;

  // Payment methods in the year
  const methods = ["cash", "card", "bank"].map((m, i) => ({
    label: METHOD[m],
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
        Αναφορές {year}
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label={year === thisYear ? "Πωλήσεις φέτος" : `Πωλήσεις ${year}`}
          value={euro(sum(salesY))}
          note={growth === null ? undefined : `${growth >= 0 ? "▲" : "▼"} ${Math.abs(growth)}% από ${year - 1}${year === thisYear ? " (ίδιο διάστημα)" : ""}`}
          tone={growth === null ? undefined : growth >= 0 ? "good" : "bad"}
        />
        <Kpi label="Κέρδος (πωλήσεις − έξοδα)" value={euro(sum(salesY) - totalExp)} note={`Έξοδα ${euro(totalExp)}`} />
        <Kpi label="Ενεργά μέλη" value={String(active.length)} note={`από ${members.length} συνολικά`} />
        <Kpi label="Ανεξόφλητα" value={euro(totalOwing)} note={`${owing.length} μέλη χρωστούν`} tone={owing.length ? "bad" : undefined} />
        <Kpi label={`Νέα μέλη ${year}`} value={String(sum(newY))} note={`${year - 1}: ${sum(newPrev)}`} />
        <Kpi label="Συνδρομές που πουλήθηκαν" value={String(soldY)} note={`Μέση αξία ${euro(avgTicket)}`} />
        <Kpi label="Ποσοστό ανανέωσης" value={renewalRate === null ? "—" : `${renewalRate}%`} note={`${renewed} από ${ended.length} που έληξαν`} />
        <Kpi label="Λήξεις επόμενες 30 μέρες" value={String(expiring.length)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Πωλήσεις ανά μήνα">
          <BarChart
            labels={MONTHS}
            bars={{ name: String(year), values: salesY, color: "var(--viz-1)" }}
            line={{ name: String(year - 1), values: salesPrev, color: "var(--viz-2)" }}
            format="euro"
          />
        </Card>
        <Card title="Πωλήσεις ανά έτος">
          <BarChart labels={yearsWithData.map(String)} bars={{ name: "Πωλήσεις", values: salesByYear, color: "var(--viz-1)" }} format="euro" />
        </Card>
        <Card title="Μέλη με ενεργή συνδρομή (τελευταίοι 24 μήνες)">
          <BarChart labels={trendLabels} bars={{ name: "Μέλη", values: trendValues, color: "var(--viz-1)" }} />
        </Card>
        <Card title={`Νέα μέλη ανά μήνα (${year})`}>
          <BarChart
            labels={MONTHS}
            bars={{ name: String(year), values: newY, color: "var(--viz-1)" }}
            line={{ name: String(year - 1), values: newPrev, color: "var(--viz-2)" }}
          />
          <p className="mt-2 text-xs text-zinc-500">Νέο μέλος = η πρώτη του συνδρομή ξεκίνησε εκείνο τον μήνα.</p>
        </Card>
        <Card title="Άνδρες / Γυναίκες">
          <p className="mb-2 text-sm text-zinc-500">Ενεργά μέλη</p>
          <SplitBar parts={genderParts(active)} />
          <p className="mb-2 mt-5 text-sm text-zinc-500">Όλα τα μέλη</p>
          <SplitBar parts={genderParts(members)} />
          <p className="mb-2 mt-5 text-sm text-zinc-500">Πληρωμές {year} ανά τρόπο</p>
          <SplitBar parts={methods} />
        </Card>
        <Card title={`Πωλήσεις ανά πακέτο (${year})`}>
          <HBarList rows={pkgTop} format="euro" />
        </Card>
      </div>

      <div className="mt-4">
        <Card title={`Έσοδα, έξοδα και κέρδος ανά μήνα (${year})`}>
          <Table head={["Μήνας", "Πωλήσεις", "Έξοδα", "Κέρδος", `Πωλήσεις ${year - 1}`]}>
            {MONTHS.map((m, i) => (
              <tr key={m}>
                <Td>{m}</Td>
                <Td className="tabular-nums">{euro(salesY[i])}</Td>
                <Td className="tabular-nums">{euro(expY[i])}</Td>
                <Td className={`tabular-nums ${salesY[i] - expY[i] < 0 ? "text-red-600" : ""}`}>{euro(salesY[i] - expY[i])}</Td>
                <Td className="tabular-nums text-zinc-500">{euro(salesPrev[i])}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td>Σύνολο</Td>
              <Td className="tabular-nums">{euro(sum(salesY))}</Td>
              <Td className="tabular-nums">{euro(totalExp)}</Td>
              <Td className="tabular-nums">{euro(sum(salesY) - totalExp)}</Td>
              <Td className="tabular-nums text-zinc-500">{euro(sum(salesPrev))}</Td>
            </tr>
          </Table>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Μεγαλύτερες οφειλές">
          <Table head={["Μέλος", "Οφειλή"]} empty={!owing.length}>
            {owing.slice(0, 15).map((b) => (
              <tr key={b.member_id}>
                <Td><Link className="underline" href={`/members/${b.member_id}`}>{nameOf.get(b.member_id) ?? "—"}</Link></Td>
                <Td className="tabular-nums text-red-600">{euro(b.balance)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Λήγουν τις επόμενες 30 μέρες">
          <Table head={["Μέλος", "Πακέτο", "Λήξη"]} empty={!expiring.length}>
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
