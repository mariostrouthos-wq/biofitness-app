import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { allocate, statusOf, type Pay, type Sub, type SubStatus } from "@/lib/payment-status";
import { Card, Table, Td } from "@/components/ui";
import type { createClient } from "@/lib/supabase/server";
import { remindPayment } from "./actions";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const TABS: SubStatus[] = ["unpaid", "partial", "paid"];
const TAB_LABEL = { unpaid: "Απλήρωτες", partial: "Μερικώς", paid: "Πληρωμένες", free: "Δωρεάν" } as const;
const TONE = { unpaid: "text-red-600", partial: "text-amber-600", paid: "text-emerald-600", free: "text-zinc-500" } as const;

const monthEnd = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
};
const shift = (m: string, n: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/**
 * Subscriptions that started in a month: how many are paid, partly paid and unpaid, with amounts.
 * Filter by trainer (the member's trainer) and send a pay link with one click.
 */
export async function StatusBoard({ supabase, month, status, trainer, meId, today }: {
  supabase: Supabase; month: string; status: SubStatus; trainer: string; meId: string; today: string;
}) {
  const { t, date, euro, locale } = await getI18n();
  const from = `${month}-01`;
  const to = monthEnd(month);

  let q = supabase
    .from("memberships")
    .select("id, member_id, starts_on, ends_on, price, packages(name), members!inner(full_name, trainer_id, phone)")
    .gte("starts_on", from)
    .lt("starts_on", to)
    .order("starts_on")
    .range(0, 4999);
  if (trainer !== "all") q = q.eq("members.trainer_id", trainer);
  const [{ data: rows }, { data: trainers }] = await Promise.all([
    q,
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]).order("full_name"),
  ]);
  const memberIds = [...new Set((rows ?? []).map((r) => r.member_id))];
  const chunks = Array.from({ length: Math.ceil(memberIds.length / 200) }, (_, i) => memberIds.slice(i * 200, i * 200 + 200));
  const subs: Sub[] = [];
  const pays: Pay[] = [];
  for (const ids of chunks) {
    const [{ data: s }, { data: p }] = await Promise.all([
      supabase.from("memberships").select("id, member_id, starts_on, price").in("member_id", ids).range(0, 9999),
      supabase.from("payments").select("member_id, membership_id, amount").in("member_id", ids).range(0, 9999),
    ]);
    subs.push(...((s ?? []) as Sub[]));
    pays.push(...((p ?? []) as Pay[]));
  }
  const paid = allocate(subs, pays);
  const list = (rows ?? []).map((r) => {
    const p = paid.get(r.id) ?? 0;
    return { ...r, paid: p, left: Math.max(Number(r.price) - p, 0), st: statusOf(Number(r.price), p) };
  });
  const sum = (st: SubStatus) => {
    const xs = list.filter((x) => x.st === st);
    return { n: xs.length, total: xs.reduce((a, x) => a + Number(x.price), 0), paid: xs.reduce((a, x) => a + x.paid, 0), left: xs.reduce((a, x) => a + x.left, 0) };
  };
  const shown = list.filter((x) => x.st === status);
  const href = (o: { m?: string; s?: SubStatus; tr?: string }) =>
    `/payments?pm=${o.m ?? month}&ps=${o.s ?? status}${(o.tr ?? trainer) !== "all" ? `&pt=${o.tr ?? trainer}` : ""}#status`;
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
  type M = { full_name: string; trainer_id: string | null; phone: string | null };

  return (
    <div id="status" className="mb-4">
      <Card title={t("Συνδρομές {month}: πληρωμένες και απλήρωτες", { month: monthName })}>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <Link className="rounded-lg border px-3 py-1" href={href({ m: shift(month, -1) })}>←</Link>
          <Link className="rounded-lg border px-3 py-1" href={href({ m: today.slice(0, 7) })}>{t("Αυτός ο μήνας")}</Link>
          <Link className="rounded-lg border px-3 py-1" href={href({ m: shift(month, 1) })}>→</Link>
          <span className="mx-2 text-zinc-300">|</span>
          {[{ id: "all", full_name: t("Όλοι οι γυμναστές"), email: "" }, ...(trainers ?? [])].map((tr) => (
            <Link key={tr.id} href={href({ tr: tr.id })} className={`rounded-full border px-3 py-1 ${trainer === tr.id ? "border-emerald-600 bg-emerald-600 text-white" : ""}`}>
              {tr.id === meId ? t("Οι πελάτες μου") : tr.full_name || tr.email}
            </Link>
          ))}
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          {TABS.map((st) => {
            const s = sum(st);
            return (
              <Link key={st} href={href({ s: st })} className={`rounded-xl border p-3 ${status === st ? "border-zinc-900 dark:border-white" : "border-zinc-200 dark:border-zinc-800"}`}>
                <p className="text-sm text-zinc-500">{t(TAB_LABEL[st])}</p>
                <p className={`text-2xl font-semibold ${TONE[st]}`}>{s.n}</p>
                <p className="text-xs text-zinc-500">
                  {st === "paid" ? t("Εισπράχθηκαν {amount}", { amount: euro(s.paid) }) : t("Μένουν {amount}", { amount: euro(s.left) })}
                </p>
              </Link>
            );
          })}
        </div>

        <Table head={[t("Μέλος"), t("Πακέτο"), t("Έναρξη"), t("Τιμή"), t("Πληρώθηκαν"), t("Μένουν"), ""]} empty={!shown.length}>
          {shown.map((r) => {
            const m = r.members as unknown as M;
            const pkg = (r.packages as unknown as { name: string } | null)?.name;
            return (
              <tr key={r.id}>
                <Td><Link href={`/members/${r.member_id}`} className="underline">{m?.full_name}</Link></Td>
                <Td>{pkg ?? "—"}</Td>
                <Td>{date(r.starts_on)}</Td>
                <Td>{euro(r.price)}</Td>
                <Td>{euro(r.paid)}</Td>
                <Td className={r.left > 0 ? "font-medium text-red-600" : ""}>{euro(r.left)}</Td>
                <Td>
                  {r.left > 0 && (
                    <form action={remindPayment.bind(null, r.member_id, r.left, href({}))}>
                      <button className="text-xs text-emerald-700 underline dark:text-emerald-400">{t("Στείλε σύνδεσμο πληρωμής")}</button>
                    </form>
                  )}
                </Td>
              </tr>
            );
          })}
        </Table>
        <p className="mt-2 text-xs text-zinc-500">{t("Μετράει κάθε συνδρομή που ξεκίνησε μέσα στον μήνα. Οι πληρωμές χωρίς συνδρομή πάνε στις παλαιότερες απλήρωτες συνδρομές του μέλους.")}</p>
      </Card>
    </div>
  );
}

export const validMonth = (v: unknown, today: string) => (typeof v === "string" && /^\d{4}-\d{2}$/.test(v) ? v : today.slice(0, 7));
export const validStatus = (v: unknown): SubStatus => (v === "partial" || v === "paid" ? v : "unpaid");
