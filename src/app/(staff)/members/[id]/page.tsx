import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { date, dateTime, euro, today } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td } from "@/components/ui";
import { MemberForm } from "../member-form";
import {
  addMeasurement,
  addMembership,
  addPayment,
  assignProgram,
  checkIn,
  deletePayment,
  updateMember,
} from "../actions";

const methodLabel = { cash: "Μετρητά", card: "Κάρτα", bank: "Τράπεζα" } as const;

export default async function MemberPage({ params, searchParams }: PageProps<"/members/[id]">) {
  const { id } = await params;
  const { error, checkedin, saved } = await searchParams;
  const { supabase, profile } = await requireStaff();

  const { data: member } = await supabase.from("members").select("*").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [trainers, packages, memberships, payments, balance, visits, measurements, programs, templates, locations] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]),
    supabase.from("packages").select("id, name, price").eq("active", true).order("name"),
    supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, price, packages(name)").eq("member_id", id).order("starts_on", { ascending: false }),
    supabase.from("payments").select("id, amount, method, paid_on, note").eq("member_id", id).order("paid_on", { ascending: false }),
    supabase.from("member_balances").select("balance").eq("member_id", id).maybeSingle(),
    supabase.from("attendance").select("id, checked_in_at").eq("member_id", id).order("checked_in_at", { ascending: false }).limit(10),
    supabase.from("measurements").select("*").eq("member_id", id).order("measured_on", { ascending: false }),
    supabase.from("programs").select("id, name, created_at").eq("member_id", id).order("created_at", { ascending: false }),
    supabase.from("programs").select("id, name").eq("is_template", true).order("name"),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
  ]);

  const owed = Number(balance.data?.balance ?? 0);
  const current = memberships.data?.find((m) => !m.ends_on || m.ends_on >= today());

  return (
    <>
      <PageTitle
        action={
          <form action={checkIn.bind(null, id)}>
            <Button type="submit">✓ Check-in τώρα</Button>
          </form>
        }
      >
        {member.full_name}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {checkedin && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Καταγράφηκε η παρουσία.</p>}
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Αποθηκεύτηκε.</p>}

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card title="Συνδρομή">
          {current ? (
            <p>
              {(current.packages as unknown as { name: string } | null)?.name}
              <br />
              <span className="text-sm text-zinc-500">
                {current.ends_on ? `Λήγει ${date(current.ends_on)}` : "Χωρίς λήξη"}
                {current.sessions_left != null && ` · ${current.sessions_left} συνεδρίες`}
              </span>
            </p>
          ) : (
            <p className="text-red-600">Χωρίς ενεργή συνδρομή</p>
          )}
        </Card>
        <Card title="Υπόλοιπο">
          <p className={`text-2xl font-semibold ${owed > 0 ? "text-red-600" : "text-emerald-600"}`}>{euro(owed)}</p>
        </Card>
        <Card title="Τελευταία παρουσία">
          <p>{dateTime(visits.data?.[0]?.checked_in_at)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Συνδρομές">
          <form action={addMembership.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-4 sm:items-end">
            <Select label="Πακέτο" name="package_id" required>
              {packages.data?.map((p) => <option key={p.id} value={p.id}>{p.name} · {euro(p.price)}</option>)}
            </Select>
            <Field label="Έναρξη" name="starts_on" type="date" defaultValue={today()} />
            <Field label="Τιμή (κενό = του πακέτου)" name="price" inputMode="decimal" />
            <Button type="submit">Προσθήκη</Button>
          </form>
          {!packages.data?.length && <p className="mb-2 text-sm text-zinc-500">Φτιάξτε πρώτα πακέτα στη σελίδα <Link className="underline" href="/packages">Πακέτα</Link>.</p>}
          <Table head={["Πακέτο", "Από", "Έως", "Συνεδρίες", "Τιμή"]} empty={!memberships.data?.length}>
            {memberships.data?.map((m) => (
              <tr key={m.id}>
                <Td>{(m.packages as unknown as { name: string } | null)?.name}</Td>
                <Td>{date(m.starts_on)}</Td>
                <Td>{date(m.ends_on)}</Td>
                <Td>{m.sessions_left ?? "—"}</Td>
                <Td>{euro(m.price)}</Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card title="Πληρωμές">
          <form action={addPayment.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-4 sm:items-end">
            <Field label="Ποσό (€)" name="amount" inputMode="decimal" required defaultValue={owed > 0 ? owed.toFixed(2) : ""} />
            <Select label="Τρόπος" name="method">
              <option value="cash">Μετρητά</option>
              <option value="card">Κάρτα</option>
              <option value="bank">Τράπεζα</option>
            </Select>
            <Field label="Ημερομηνία" name="paid_on" type="date" defaultValue={today()} />
            <Button type="submit">Καταχώριση</Button>
          </form>
          <Table head={["Ημερομηνία", "Ποσό", "Τρόπος", ""]} empty={!payments.data?.length}>
            {payments.data?.map((p) => (
              <tr key={p.id}>
                <Td>{date(p.paid_on)}</Td>
                <Td>{euro(p.amount)}</Td>
                <Td>{methodLabel[p.method as keyof typeof methodLabel]}</Td>
                <Td>
                  {profile.role === "admin" && (
                    <form action={deletePayment.bind(null, id, p.id)}>
                      <button className="text-xs text-red-600 underline">Διαγραφή</button>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card title="Προγράμματα προπόνησης">
          <form action={assignProgram.bind(null, id)} className="mb-4 flex flex-wrap items-end gap-2">
            <div className="flex-1">
              <Select label="Ανάθεση από πρότυπο" name="program_id" required>
                {templates.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <Button type="submit">Ανάθεση</Button>
          </form>
          <ul className="space-y-1 text-sm">
            {programs.data?.map((p) => (
              <li key={p.id}><Link className="underline" href={`/programs/${p.id}`}>{p.name}</Link> <span className="text-zinc-500">· {date(p.created_at)}</span></li>
            ))}
            {!programs.data?.length && <li className="text-zinc-500">Δεν έχει ανατεθεί πρόγραμμα.</li>}
          </ul>
        </Card>

        <Card title="Μετρήσεις">
          <form action={addMeasurement.bind(null, id)} className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:items-end">
            <Field label="Ημερομηνία" name="measured_on" type="date" defaultValue={today()} />
            <Field label="Βάρος (kg)" name="weight_kg" inputMode="decimal" />
            <Field label="Λίπος (%)" name="body_fat_pct" inputMode="decimal" />
            <Field label="Μέση (cm)" name="waist_cm" inputMode="decimal" />
            <Field label="Στήθος (cm)" name="chest_cm" inputMode="decimal" />
            <Field label="Γοφοί (cm)" name="hips_cm" inputMode="decimal" />
            <Button type="submit">Προσθήκη</Button>
          </form>
          <Table head={["Ημερομηνία", "Βάρος", "Λίπος", "Μέση", "Στήθος", "Γοφοί"]} empty={!measurements.data?.length}>
            {measurements.data?.map((m) => (
              <tr key={m.id}>
                <Td>{date(m.measured_on)}</Td>
                <Td>{m.weight_kg ?? "—"}</Td>
                <Td>{m.body_fat_pct ?? "—"}</Td>
                <Td>{m.waist_cm ?? "—"}</Td>
                <Td>{m.chest_cm ?? "—"}</Td>
                <Td>{m.hips_cm ?? "—"}</Td>
              </tr>
            ))}
          </Table>
        </Card>

        <div className="lg:col-span-2">
          <Card title="Στοιχεία μέλους">
            <MemberForm action={updateMember.bind(null, id)} trainers={trainers.data ?? []} locations={locations.data ?? []} member={member} />
          </Card>
        </div>
      </div>
    </>
  );
}
