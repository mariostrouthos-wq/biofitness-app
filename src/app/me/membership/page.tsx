import Link from "next/link";
import { io } from "next/cache";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { getMyGym } from "@/lib/gym";
import { today } from "@/lib/format";
import { currentMembership, passView } from "@/lib/pass";
import { packageFacts, type PackageInfo } from "@/lib/package-info";
import { PassCard } from "@/components/member/pass-card";
import { TextButton } from "@/components/button";
import { Icon } from "@/components/icons";
import { NotLinked } from "../not-linked";
import { stopMyRenewal } from "../account/renew-actions";

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";

/** What the member has bought, in plain words: what it includes, until when, what they paid and what is left to pay. */
export default async function MembershipPage() {
  const { t, date, euro } = await getI18n();
  const { supabase, member, profile } = await requireMember({ health: false });
  if (!member) return <NotLinked email={profile.email} />;
  await io();
  const now = today();
  const [{ data: list }, { data: dues }, { data: payments }, { data: installments }, { data: me }, { count: shop }, { data: renewal }, gym] = await Promise.all([
    // "packages(*)": the list of extras is missing until its SQL runs
    supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, price, packages(*)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(12),
    supabase.from("member_dues").select("balance, due_now").eq("member_id", member.id).maybeSingle(),
    supabase.from("payments").select("id, amount, paid_on, receipt_no").eq("member_id", member.id).order("paid_on", { ascending: false }).order("receipt_no", { ascending: false }).limit(24),
    supabase.from("installments").select("id, due_on, amount").eq("member_id", member.id).gte("due_on", now).order("due_on").limit(6),
    supabase.from("members").select("pay_token").eq("id", member.id).maybeSingle(),
    supabase.from("packages").select("id", { count: "exact", head: true }).eq("active", true).eq("sell_online", true).gt("price", 0),
    supabase.from("auto_renewals").select("id, amount, next_charge_on, fails, packages(name)").eq("kind", "member").eq("member_id", member.id).eq("active", true).maybeSingle(),
    getMyGym(),
  ]);
  const current = currentMembership(list ?? [], now);
  const view = current ? passView(current, now, t, date) : null;
  const pkg = current?.packages as unknown as (PackageInfo & { name: string }) | null;
  const facts = pkg ? packageFacts(pkg, t) : [];
  const older = (list ?? []).filter((m) => m.id !== current?.id);
  const owed = Number(dues?.balance ?? 0);
  const dueNow = Number(dues?.due_now ?? 0);
  const pay = me?.pay_token && (owed > 0 || (shop ?? 0) > 0) ? `/pay/${me.pay_token}` : null;

  return (
    <div className="space-y-4">
      <Link href="/me/account" className="inline-flex min-h-9 items-center text-sm text-zinc-500">← {t("Εγώ")}</Link>
      <h1 className="text-2xl font-semibold">{t("Η συνδρομή μου")}</h1>

      {view ? (
        <PassCard tone={view.tone} share={view.share} labels={{ ...view.labels, details: t("Τι περιλαμβάνει"), checkIn: "Check-in" }} detailsHref="#includes" checkInHref="/me/card" />
      ) : (
        <section className={card}><p className="font-medium">{t("Χωρίς ενεργή συνδρομή")}</p><p className="mt-1 text-sm text-zinc-500">{pay ? t("Διάλεξε πακέτο και πλήρωσε με κάρτα, ή πέρασε από τη ρεσεψιόν.") : t("Πέρασε από τη ρεσεψιόν για να διαλέξεις πακέτο.")}</p></section>
      )}

      {owed > 0 && (
        <section className={dueNow > 0 ? "rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100" : card}>
          <p className="text-sm">{t("Μένει να πληρώσεις")}</p>
          <p className="text-2xl font-semibold tabular-nums">{euro(owed)}</p>
          {dueNow > 0 && dueNow < owed && <p className="text-sm">{t("ληξιπρόθεσμο τώρα: {amount}", { amount: euro(dueNow) })}</p>}
        </section>
      )}
      {pay && (
        <Link href={pay} className="flex min-h-13 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-center font-semibold text-white hover:bg-emerald-700">
          <Icon name="payments" />{owed > 0 ? t("Πλήρωσε online με κάρτα") : t("Ανανέωση ή νέο πακέτο")}
        </Link>
      )}

      {pkg && (
        <section className={`${card} scroll-mt-20`} id="includes">
          <h2 className="font-semibold">{t("Τι περιλαμβάνει")}</h2>
          <ul className="mt-3 space-y-2.5 text-[15px]">
            {facts.map((f) => (
              <li key={f} className="flex gap-3"><Icon name="check" strong className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><span>{f}</span></li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
            <Row k={t("Έναρξη")} v={date(current!.starts_on)} />
            <Row k={t("Λήξη")} v={current!.ends_on ? date(current!.ends_on) : t("Χωρίς λήξη")} />
            {current!.sessions_left != null && <Row k={t("Επισκέψεις που μένουν")} v={String(current!.sessions_left)} />}
            {Number(current!.price) > 0 && <Row k={t("Τιμή")} v={euro(current!.price)} />}
            <Row k={t("Ακύρωση μαθήματος")} v={t("δωρεάν έως {n} ώρες πριν", { n: gym.cancel_hours ?? 24 })} />
          </dl>
        </section>
      )}

      {renewal && (
        <section className={card}>
          <h2 className="font-semibold">{t("Αυτόματη ανανέωση")}</h2>
          <p className="mt-1 text-sm">{t("{amount} στις {date}, με την ίδια κάρτα.", { amount: euro(Number(renewal.amount)), date: date(renewal.next_charge_on) })}</p>
          {renewal.fails > 0 && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{t("Η τελευταία χρέωση δεν έγινε. Θα ξαναδοκιμάσουμε σε 2 μέρες.")}</p>}
          <form action={stopMyRenewal.bind(null, renewal.id)} className="mt-2"><TextButton confirm={t("Να σταματήσει η αυτόματη ανανέωση;")} className="min-h-11 text-sm underline">{t("Διακοπή αυτόματης ανανέωσης")}</TextButton></form>
        </section>
      )}

      {owed > 0 && !!installments?.length && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Επόμενες δόσεις")}</h2>
          <dl className="space-y-1.5 text-sm">{installments.map((i) => <Row key={i.id} k={date(i.due_on)} v={euro(i.amount)} />)}</dl>
        </section>
      )}

      {!!payments?.length && (
        <section className={card}>
          <h2 className="mb-1 font-semibold">{t("Πληρωμές και αποδείξεις")}</h2>
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {payments.map((p) => (
              <li key={p.id}>
                <Link href={`/print/receipt/${p.id}`} className="flex min-h-12 items-center justify-between gap-2">
                  <span>{date(p.paid_on)}</span><span className="font-medium tabular-nums">{euro(p.amount)}</span>
                  <span className="text-emerald-700 underline dark:text-emerald-400">{t("Απόδειξη Νο {n}", { n: p.receipt_no })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {older.length > 0 && (
        <details className={card}>
          <summary className="cursor-pointer font-semibold">{t("Άλλες συνδρομές ({n})", { n: older.length })}</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {older.map((m) => <li key={m.id}><span className="font-medium">{(m.packages as unknown as { name: string } | null)?.name ?? "—"}</span><span className="block text-zinc-500">{date(m.starts_on)} – {m.ends_on ? date(m.ends_on) : t("Χωρίς λήξη")}</span></li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4"><dt className="text-zinc-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
