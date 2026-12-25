import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { LangSwitch } from "@/components/lang-switch";
import { signOut } from "@/app/login/actions";
import Link from "next/link";
import { headers } from "next/headers";
import { today } from "@/lib/format";
import { getMyGym, nutritionOn } from "@/lib/gym";
import { NotLinked } from "../not-linked";
import { InstallButton } from "../install-button";
import { ChatLinks } from "./chat-links";
import { FnpLink } from "./fnp-link";
import { InviteFriend } from "./invite-friend";
import { PushCard } from "../push/push-card";
import { stopMyRenewal } from "./renew-actions";
import { appUrl } from "@/lib/app-url";

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export default async function AccountPage() {
  const { t, date, euro } = await getI18n();
  const { supabase, member, profile } = await requireMember({ health: false });
  // Inside the store app there is nothing to install.
  const nativeApp = /GymApp\//.test((await headers()).get("user-agent") ?? "");

  const [memberships, balance, measurements, payments, installments, me, shop] = member
    ? await Promise.all([
        supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, packages(name)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(5),
        supabase.from("member_dues").select("balance, due_now").eq("member_id", member.id).maybeSingle(),
        supabase.from("measurements").select("id, measured_on, weight_kg, body_fat_pct, waist_cm").eq("member_id", member.id).order("measured_on", { ascending: false }).limit(10),
        supabase.from("payments").select("id, amount, paid_on, receipt_no").eq("member_id", member.id).order("paid_on", { ascending: false }).order("receipt_no", { ascending: false }).limit(10),
        supabase.from("installments").select("id, due_on, amount").eq("member_id", member.id).gte("due_on", today()).order("due_on").limit(3),
        supabase.from("members").select("*").eq("id", member.id).maybeSingle(),
        supabase.from("packages").select("id", { count: "exact", head: true }).eq("active", true).eq("sell_online", true).gt("price", 0),
      ])
    : [null, null, null, null, null, null, null];
  const canBuy = (shop?.count ?? 0) > 0;
  const gym = await getMyGym();
  const owed = Number(balance?.data?.balance ?? 0);
  // Before the new SQL runs, my_family does not exist and members have no referral code: both cards stay hidden.
  const { data: familyRows } = member ? await supabase.rpc("my_family") : { data: null };
  const family = ((familyRows ?? []) as { id: string; full_name: string; is_head: boolean; is_me: boolean; pay_token: string | null }[]);
  const { data: renewal } = member
    ? await supabase.from("auto_renewals").select("id, amount, next_charge_on, fails, packages(name)").eq("kind", "member").eq("member_id", member.id).eq("active", true).maybeSingle()
    : { data: null };
  const referral = (me?.data as { referral_code?: string } | null)?.referral_code;
  const inviteLink = referral ? `${await appUrl()}/lead/${gym.code}?ref=${referral}` : null;
  const dueNow = Number(balance?.data?.due_now ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xl font-semibold text-white" aria-hidden>
          {initials(member?.full_name ?? profile.full_name)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{member?.full_name ?? profile.full_name}</h1>
          <p className="truncate text-sm text-zinc-500">{profile.email}</p>
        </div>
      </div>
      {!member && <NotLinked email={profile.email} />}
      {member && (
        <nav className="grid grid-cols-2 gap-3">
          {[
            { href: "/me/card", icon: "🪪", label: t("Κάρτα μέλους"), sub: t("QR για τη ρεσεψιόν") },
            { href: "/me/nutrition", icon: "🥗", label: t("Διατροφή"), sub: t("Πλάνο, ημερολόγιο, λίστα") },
            { href: "/me/messages", icon: "💬", label: t("Μηνύματα"), sub: t("Από το γυμναστήριο") },
            { href: "/me/check", icon: "📝", label: t("Ερωτηματολόγιο"), sub: t("Στόχοι και τεστ δύναμης") },
          ].filter((x) => x.href !== "/me/nutrition" || nutritionOn(gym)).map((x) => (
            <Link key={x.href} href={x.href} className={`${card} block active:scale-[0.98]`}>
              <span className="text-2xl" aria-hidden>{x.icon}</span>
              <span className="mt-1 block font-semibold">{x.label}</span>
              <span className="block text-xs text-zinc-500">{x.sub}</span>
            </Link>
          ))}
        </nav>
      )}

      {memberships && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Συνδρομή")}</h2>
          <ul className="space-y-1 text-sm">
            {memberships.data?.map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span>{(m.packages as unknown as { name: string } | null)?.name ?? "—"}</span>
                <span className="text-zinc-500">
                  {date(m.starts_on)} – {m.ends_on ? date(m.ends_on) : "…"}
                  {m.sessions_left != null && ` · ${t("{n} συνεδρίες", { n: m.sessions_left })}`}
                </span>
              </li>
            ))}
            {!memberships.data?.length && <li className="text-zinc-500">{t("Χωρίς ενεργή συνδρομή")}</li>}
          </ul>
          {owed > 0 && <p className="mt-2 text-sm font-medium text-red-600">{t("Υπόλοιπο προς πληρωμή: {amount}", { amount: euro(owed) })}</p>}
          {owed > 0 && dueNow < owed && <p className="text-xs text-zinc-500">{t("ληξιπρόθεσμο τώρα: {amount}", { amount: euro(dueNow) })}</p>}
          {(owed > 0 || canBuy) && me?.data?.pay_token && (
            <Link href={`/pay/${me.data.pay_token}`} className="mt-3 block rounded-xl bg-emerald-600 px-4 py-3 text-center font-medium text-white hover:bg-emerald-700">
              💳 {owed > 0 ? t("Πλήρωσε online με κάρτα") : t("Αγορά ή ανανέωση πακέτου με κάρτα")}
            </Link>
          )}
          {renewal && (
            <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950">
              <p>🔁 {t("Αυτόματη ανανέωση: {amount} στις {date}", { amount: euro(Number(renewal.amount)), date: date(renewal.next_charge_on) })}</p>
              {(renewal.packages as unknown as { name: string } | null)?.name && <p className="text-xs text-zinc-500">{(renewal.packages as unknown as { name: string }).name}</p>}
              {renewal.fails > 0 && <p className="text-xs text-red-600">{t("Η τελευταία χρέωση δεν έγινε. Θα ξαναδοκιμάσουμε σε 2 μέρες.")}</p>}
              <form action={stopMyRenewal.bind(null, renewal.id)} className="mt-1">
                <button className="text-xs text-zinc-600 underline dark:text-zinc-400">{t("Διακοπή αυτόματης ανανέωσης")}</button>
              </form>
            </div>
          )}
          {owed > 0 && !!installments?.data?.length && (
            <div className="mt-3 text-sm">
              <p className="text-xs text-zinc-500">{t("Επόμενες δόσεις")}</p>
              <ul>{installments.data.map((i) => <li key={i.id}>{date(i.due_on)} · {euro(i.amount)}</li>)}</ul>
            </div>
          )}
        </section>
      )}

      {!!payments?.data?.length && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Πληρωμές")}</h2>
          <ul className="space-y-1 text-sm">
            {payments.data.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <span>{date(p.paid_on)} · {euro(p.amount)}</span>
                <Link href={`/print/receipt/${p.id}`} className="text-emerald-700 underline dark:text-emerald-400">🧾 {t("Απόδειξη Νο {n}", { n: p.receipt_no })}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {member && (
        <Link href="/me/body" className={`${card} block text-sm font-medium text-sky-700 dark:text-sky-400`}>
          ⚖️ {t("Σύσταση σώματος και MyTANITA")} →
        </Link>
      )}

      {family.length > 1 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">👨‍👩‍👧 {t("Οικογένεια")}</h2>
          <ul className="space-y-2 text-sm">
            {family.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2">
                <span>{f.full_name}{f.is_me ? ` (${t("εγώ")})` : ""}</span>
                {f.pay_token && !f.is_me && <Link href={`/pay/${f.pay_token}`} className="text-emerald-700 underline dark:text-emerald-400">💳 {t("Πληρωμή")}</Link>}
              </li>
            ))}
          </ul>
          <Link href="/me/classes" className="mt-3 block text-sm text-emerald-700 underline dark:text-emerald-400">{t("Κλείσε μάθημα για μέλος της οικογένειας")}</Link>
        </section>
      )}

      {inviteLink && (
        <InviteFriend
          link={inviteLink}
          text={t("Έλα να γυμναστούμε μαζί στο {gym}! Κλείσε δωρεάν δοκιμή εδώ:", { gym: gym.name })}
          labels={{
            title: t("Φέρε έναν φίλο"),
            sub: t("Στείλε του τον σύνδεσμό σου για δωρεάν δοκιμή. Το γυμναστήριο βλέπει ότι ήρθε από σένα."),
            whatsapp: "WhatsApp",
            share: t("Κοινοποίηση"),
            copy: t("Αντιγραφή συνδέσμου"),
            copied: t("Αντιγράφηκε ✓"),
          }}
        />
      )}

      {member && nativeApp && (
        <PushCard
          l={{
            title: t("Ειδοποιήσεις στο κινητό"),
            text: t("Μαθαίνεις αμέσως όταν ελευθερωθεί θέση και σου θυμίζουμε τα μαθήματά σου. Το πολύ 3 την εβδομάδα."),
            enable: t("Ενεργοποίηση ειδοποιήσεων"),
            on: t("Οι ειδοποιήσεις είναι ενεργές"),
            off: t("Απενεργοποίηση"),
            denied: t("Οι ειδοποιήσεις είναι κλειστές. Άνοιξέ τις από τις Ρυθμίσεις του κινητού → BioZeus → Ειδοποιήσεις."),
            failed: t("Δεν έγινε. Δοκίμασε ξανά σε λίγο."),
          }}
        />
      )}

      {member && <ChatLinks supabase={supabase} />}

      {member && <FnpLink supabase={supabase} gymName={gym.name} />}

      {measurements?.data && measurements.data.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Μετρήσεις")}</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-zinc-500"><th className="font-normal">{t("Ημερομηνία")}</th><th className="font-normal">{t("Βάρος")}</th><th className="font-normal">{t("Λίπος")}</th><th className="font-normal">{t("Μέση")}</th></tr></thead>
            <tbody>
              {measurements.data.map((m) => (
                <tr key={m.id}>
                  <td className="py-0.5">{date(m.measured_on)}</td>
                  <td>{m.weight_kg != null ? `${Number(m.weight_kg)} kg` : "—"}</td>
                  <td>{m.body_fat_pct != null ? `${Number(m.body_fat_pct)}%` : "—"}</td>
                  <td>{m.waist_cm != null ? `${Number(m.waist_cm)} cm` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!nativeApp && <section className={card}>
        <h2 className="mb-2 font-semibold">{t("Βάλτε την εφαρμογή στο κινητό")}</h2>
        <InstallButton label={t("Εγκατάσταση εφαρμογής")} />
        <ul className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          <li><b>iPhone:</b> {t("στο Safari πατήστε Κοινή χρήση ⬆️ και μετά «Προσθήκη στην οθόνη Αφετηρίας».")}</li>
          <li><b>Android:</b> {t("στο Chrome πατήστε ⋮ και μετά «Εγκατάσταση εφαρμογής» ή «Προσθήκη στην αρχική οθόνη».")}</li>
          <li>{t("Την πρώτη φορά που θα την ανοίξετε, συνδεθείτε ξανά με τον κωδικό από το email.")}</li>
        </ul>
      </section>}

      <div className="flex items-center justify-between">
        <LangSwitch />
        <form action={signOut}><button className="text-sm text-zinc-500 underline">{t("Έξοδος")}</button></form>
      </div>
    </div>
  );
}
