import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { LangSwitch } from "@/components/lang-switch";
import { canRecur, gymKeys, providers, service, settlePending } from "@/lib/pay";
import { payable } from "./payable";
import { startPayment } from "./actions";
import { PayForm, type PayItem } from "./pay-form";
import { headers } from "next/headers";

/**
 * The member's pay link (sent by the staff, in reminders, or from /me): pay what is owed with a card,
 * through Viva Wallet or Revolut. Opens without signing in; the secret token in the address is the key.
 */
export default function PayPage(props: PageProps<"/pay/[token]">) {
  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pb-4">
      <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
        <Pay {...props} />
      </Suspense>
    </div>
  );
}

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

async function Pay({ params, searchParams }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  // A card payment that never came back here (closed tab, slow bank) is picked up now, before the balance is shown.
  if (/^[0-9a-f]{32}$/.test(token)) await settlePending({ payToken: token, limit: 5 }).catch(() => 0);
  const info = await payable(token, sp.a);
  if (!info) notFound();
  const { t, euro, date } = await getI18n();
  const keys = await gymKeys(info.gymId);
  const list = providers(keys);
  // Automatic renewal: only if the gym switched it on (before the new SQL the column does not exist: off).
  const { data: gymRow } = info.gymId ? await service().from("gyms").select("*").eq("id", info.gymId).maybeSingle() : { data: null };
  const autoOk = !!(gymRow as { auto_billing?: boolean } | null)?.auto_billing && canRecur(keys);
  const inApp = /GymApp\//.test((await headers()).get("user-agent") ?? "") || sp.from === "app";
  const { data: recent } = await service()
    .from("payments").select("id, receipt_no, amount, paid_on").eq("member_id", info.memberId)
    .order("paid_on", { ascending: false }).order("receipt_no", { ascending: false }).limit(5);
  // A link from the app's "buy a PT package" button preselects that package.
  const wanted = typeof sp.pkg === "string" && info.packages.some((p) => p.id === sp.pkg) ? sp.pkg : null;
  const label = { set: t("Ποσό που ζητήθηκε"), due: t("Ληξιπρόθεσμο τώρα"), all: t("Όλο το υπόλοιπο") };

  return (
    <div className="space-y-4">
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        {/* In the phone app there is no browser back button: always a way back to the app */}
        {inApp ? (
          <Link href="/me/account" className="-ml-1 flex min-h-11 items-center gap-1 pr-2 text-[15px] font-medium text-emerald-700 dark:text-emerald-400">‹ {t("Πίσω")}</Link>
        ) : (
          <p className="text-lg font-bold text-emerald-600">{info.gymName}</p>
        )}
        <LangSwitch />
      </header>

      {sp.paid && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          ✅ {t("Η πληρωμή έγινε. Ευχαριστούμε! Η απόδειξη είναι παρακάτω και σου στάλθηκε.")}
        </p>
      )}
      {sp.pending && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ⏳ {t("Δεν έχουμε ακόμα επιβεβαίωση από την τράπεζα. Αν χρεώθηκες, θα φανεί εδώ σε λίγα λεπτά.")}
        </p>
      )}
      {sp.failed && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {t("Η πληρωμή δεν ολοκληρώθηκε. Δεν χρεώθηκες. Δοκίμασε ξανά ή πλήρωσε στη ρεσεψιόν.")}
        </p>
      )}

      <section className={card}>
        <h1 className="text-xl font-semibold">{t("Γεια σου {name}!", { name: info.firstName })}</h1>
        {info.balance > 0 ? (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {t("Υπόλοιπο στον λογαριασμό σου: {amount}", { amount: euro(info.balance) })}
            {info.dueNow < info.balance && <> · {t("ληξιπρόθεσμο τώρα: {amount}", { amount: euro(info.dueNow) })}</>}
          </p>
        ) : (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("Δεν χρωστάς τίποτα. Ευχαριστούμε!")}</p>
        )}

        {(info.choices.length > 0 || info.packages.length > 0) && (list.length ? (
          <PayForm
            action={startPayment.bind(null, token)}
            hidden={typeof sp.a === "string" ? { a: sp.a } : undefined}
            providers={list}
            initial={wanted ? `pkg:${wanted}` : undefined}
            auto={autoOk ? {
              label: t("Αυτόματη ανανέωση με την ίδια κάρτα"),
              note: t("Η κάρτα χρεώνεται αυτόματα την ίδια τιμή όταν λήγει η συνδρομή. Τη σταματάς όποτε θέλεις από την εφαρμογή (Εγώ)."),
            } : undefined}
            items={[
              ...info.choices.map((c): PayItem => ({ value: c.amount.toFixed(2), title: label[c.key], amount: euro(c.amount), group: "due" })),
              ...info.packages.map((p): PayItem => ({
                value: `pkg:${p.id}`,
                title: p.name,
                sub: [
                  p.days && (p.days === 1 ? t("1 ημέρα") : t("{n} ημέρες", { n: p.days })),
                  p.sessions && (p.sessions === 1 ? t("1 επίσκεψη") : t("{n} επισκέψεις", { n: p.sessions })),
                  p.credits && `${p.credits} credits`,
                ].filter(Boolean).join(" · ") || undefined,
                amount: euro(p.price),
                // Memberships (a month or more) first, then single services and visits
                group: (p.days ?? 0) >= 28 && !(p.sessions && p.sessions <= 1) ? "plan" : "service",
              })),
            ]}
            labels={{
              due: t("Οφειλή"),
              packages: t("Πακέτα"),
              plans: t("Συνδρομές"),
              services: t("Υπηρεσίες και επισκέψεις"),
              payViva: t("Πληρωμή με κάρτα"),
              payRevolut: "Revolut Pay",
              secure: t("Τα στοιχεία της κάρτας τα βάζεις στη σελίδα της τράπεζας. Εμείς δεν τα βλέπουμε."),
              startsNote: t("Η νέα συνδρομή ξεκινά σήμερα ή μόλις λήξει η τωρινή σου."),
            }}
          />
        ) : (
          <p className="mt-4 rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {t("Η online πληρωμή δεν είναι ακόμα ενεργή. Μπορείς να πληρώσεις στη ρεσεψιόν.")}
          </p>
        ))}
      </section>

      {!!recent?.length && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Πρόσφατες πληρωμές")}</h2>
          <ul className="space-y-1 text-sm">
            {recent.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <span>{date(p.paid_on)} · {euro(p.amount)}</span>
                <Link href={`/pay/${token}/r/${p.id}`} className="text-emerald-700 underline dark:text-emerald-400">🧾 {t("Απόδειξη Νο {n}", { n: p.receipt_no })}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
