import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { today } from "@/lib/format";
import { Button, Card, ErrorNote, Field, PageTitle, Select, Table, Td } from "@/components/ui";
import { MemberForm } from "../member-form";
import { getI18n } from "@/lib/i18n/server";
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
  const { t, date, dateTime, euro } = await getI18n();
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
            <Button type="submit">{t("✓ Check-in τώρα")}</Button>
          </form>
        }
      >
        {member.full_name}
      </PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {checkedin && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Καταγράφηκε η παρουσία.")}</p>}
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("Αποθηκεύτηκε.")}</p>}

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card title={t("Συνδρομή")}>
          {current ? (
            <p>
              {(current.packages as unknown as { name: string } | null)?.name}
              <br />
              <span className="text-sm text-zinc-500">
                {current.ends_on ? t("Λήγει {date}", { date: date(current.ends_on) }) : t("Χωρίς λήξη")}
                {current.sessions_left != null && " · " + t("{n} συνεδρίες", { n: current.sessions_left })}
              </span>
            </p>
          ) : (
            <p className="text-red-600">{t("Χωρίς ενεργή συνδρομή")}</p>
          )}
        </Card>
        <Card title={t("Υπόλοιπο")}>
          <p className={`text-2xl font-semibold ${owed > 0 ? "text-red-600" : "text-emerald-600"}`}>{euro(owed)}</p>
        </Card>
        <Card title={t("Τελευταία παρουσία")}>
          <p>{dateTime(visits.data?.[0]?.checked_in_at)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Συνδρομές")}>
          <form action={addMembership.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-4 sm:items-end">
            <Select label={t("Πακέτο")} name="package_id" required>
              {packages.data?.map((p) => <option key={p.id} value={p.id}>{p.name} · {euro(p.price)}</option>)}
            </Select>
            <Field label={t("Έναρξη")} name="starts_on" type="date" defaultValue={today()} />
            <Field label={t("Τιμή (κενό = του πακέτου)")} name="price" inputMode="decimal" />
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
          {!packages.data?.length && <p className="mb-2 text-sm text-zinc-500">{t("Φτιάξτε πρώτα πακέτα στη σελίδα")} <Link className="underline" href="/packages">{t("Πακέτα")}</Link>.</p>}
          <Table head={[t("Πακέτο"), t("Από"), t("Έως"), t("Συνεδρίες"), t("Τιμή")]} empty={!memberships.data?.length}>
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

        <Card title={t("Πληρωμές")}>
          <form action={addPayment.bind(null, id)} className="mb-4 grid gap-2 sm:grid-cols-4 sm:items-end">
            <Field label={t("Ποσό (€)")} name="amount" inputMode="decimal" required defaultValue={owed > 0 ? owed.toFixed(2) : ""} />
            <Select label={t("Τρόπος")} name="method">
              <option value="cash">{t("Μετρητά")}</option>
              <option value="card">{t("Κάρτα")}</option>
              <option value="bank">{t("Τράπεζα")}</option>
            </Select>
            <Field label={t("Ημερομηνία")} name="paid_on" type="date" defaultValue={today()} />
            <Button type="submit">{t("Καταχώριση")}</Button>
          </form>
          <Table head={[t("Ημερομηνία"), t("Ποσό"), t("Τρόπος"), ""]} empty={!payments.data?.length}>
            {payments.data?.map((p) => (
              <tr key={p.id}>
                <Td>{date(p.paid_on)}</Td>
                <Td>{euro(p.amount)}</Td>
                <Td>{t(methodLabel[p.method as keyof typeof methodLabel])}</Td>
                <Td>
                  {profile.role === "admin" && (
                    <form action={deletePayment.bind(null, id, p.id)}>
                      <button className="text-xs text-red-600 underline">{t("Διαγραφή")}</button>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card title={t("Προγράμματα προπόνησης")}>
          <form action={assignProgram.bind(null, id)} className="mb-4 flex flex-wrap items-end gap-2">
            <div className="flex-1">
              <Select label={t("Ανάθεση από πρότυπο")} name="program_id" required>
                {templates.data?.map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}
              </Select>
            </div>
            <Button type="submit">{t("Ανάθεση")}</Button>
          </form>
          <ul className="space-y-1 text-sm">
            {programs.data?.map((p) => (
              <li key={p.id}><Link className="underline" href={`/programs/${p.id}`}>{t(p.name)}</Link> <span className="text-zinc-500">· {date(p.created_at)}</span></li>
            ))}
            {!programs.data?.length && <li className="text-zinc-500">{t("Δεν έχει ανατεθεί πρόγραμμα.")}</li>}
          </ul>
        </Card>

        <Card title={t("Μετρήσεις")}>
          <form action={addMeasurement.bind(null, id)} className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:items-end">
            <Field label={t("Ημερομηνία")} name="measured_on" type="date" defaultValue={today()} />
            <Field label={t("Βάρος (kg)")} name="weight_kg" inputMode="decimal" />
            <Field label={t("Λίπος (%)")} name="body_fat_pct" inputMode="decimal" />
            <Field label={t("Μέση (cm)")} name="waist_cm" inputMode="decimal" />
            <Field label={t("Στήθος (cm)")} name="chest_cm" inputMode="decimal" />
            <Field label={t("Γοφοί (cm)")} name="hips_cm" inputMode="decimal" />
            <Button type="submit">{t("Προσθήκη")}</Button>
          </form>
          <Table head={[t("Ημερομηνία"), t("Βάρος"), t("Λίπος"), t("Μέση"), t("Στήθος"), t("Γοφοί")]} empty={!measurements.data?.length}>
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
          <Card title={t("Στοιχεία μέλους")}>
            <MemberForm action={updateMember.bind(null, id)} trainers={trainers.data ?? []} locations={locations.data ?? []} member={member} />
          </Card>
        </div>
      </div>
    </>
  );
}
