import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { LangSwitch } from "@/components/lang-switch";
import { gymKeys, providers, service, settlePending } from "@/lib/pay";
import { payable } from "./payable";
import { startPayment } from "./actions";

/**
 * The member's pay link (sent by the staff, in reminders, or from /me): pay what is owed with a card,
 * through Viva Wallet or Revolut. Opens without signing in; the secret token in the address is the key.
 */
export default function PayPage(props: PageProps<"/pay/[token]">) {
  return (
    <div className="mx-auto min-h-dvh max-w-md p-4">
      <Suspense fallback={<p className="p-6 text-sm text-zinc-500">…</p>}>
        <Pay {...props} />
      </Suspense>
    </div>
  );
}

const choice =
  "flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 px-4 py-3 has-[:checked]:border-emerald-600 has-[:checked]:bg-emerald-50 dark:border-zinc-700 dark:has-[:checked]:bg-emerald-950";
const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

async function Pay({ params, searchParams }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  // A card payment that never came back here (closed tab, slow bank) is picked up now, before the balance is shown.
  if (/^[0-9a-f]{32}$/.test(token)) await settlePending({ payToken: token, limit: 5 }).catch(() => 0);
  const info = await payable(token, sp.a);
  if (!info) notFound();
  const { t, euro, date } = await getI18n();
  const list = providers(await gymKeys(info.gymId));
  const { data: recent } = await service()
    .from("payments").select("id, receipt_no, amount, paid_on").eq("member_id", info.memberId)
    .order("paid_on", { ascending: false }).order("receipt_no", { ascending: false }).limit(5);
  // A link from the app's "buy a PT package" button preselects that package.
  const wanted = typeof sp.pkg === "string" && info.packages.some((p) => p.id === sp.pkg) ? sp.pkg : null;
  const label = { set: t("Ποσό που ζητήθηκε"), due: t("Ληξιπρόθεσμο τώρα"), all: t("Όλο το υπόλοιπο") };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <p className="text-lg font-bold text-emerald-600">{info.gymName}</p>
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
          <form action={startPayment.bind(null, token)} className="mt-4 space-y-3">
            {typeof sp.a === "string" && <input type="hidden" name="a" value={sp.a} />}
            <fieldset className="space-y-2">
              {info.choices.map((c, i) => (
                <label key={c.key} className={choice}>
                  <span className="flex items-center gap-2 text-sm">
                    <input type="radio" name="amount" value={c.amount.toFixed(2)} defaultChecked={!wanted && i === 0} className="accent-emerald-600" />
                    {label[c.key]}
                  </span>
                  <span className="text-lg font-semibold">{euro(c.amount)}</span>
                </label>
              ))}
            </fieldset>
            {info.packages.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">{t("Αγορά ή ανανέωση πακέτου")}</legend>
                {info.packages.map((p, i) => (
                  <label key={p.id} className={choice}>
                    <span className="flex items-center gap-2 text-sm">
                      <input type="radio" name="amount" value={`pkg:${p.id}`} defaultChecked={wanted ? p.id === wanted : !info.choices.length && i === 0} className="accent-emerald-600" />
                      <span>
                        {p.name}
                        <span className="block text-xs text-zinc-500">
                          {[
                            p.days && t("{n} ημέρες", { n: p.days }),
                            p.sessions && t("{n} επισκέψεις", { n: p.sessions }),
                            p.credits && `${p.credits} credits`,
                          ].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </span>
                    <span className="text-lg font-semibold">{euro(p.price)}</span>
                  </label>
                ))}
                <p className="text-xs text-zinc-500">{t("Η νέα συνδρομή ξεκινά σήμερα ή μόλις λήξει η τωρινή σου.")}</p>
              </fieldset>
            )}
            <p className="text-xs text-zinc-500">{t("Διάλεξε πώς θα πληρώσεις με κάρτα:")}</p>
            <div className="grid gap-2">
              {list.includes("viva") && (
                <button name="provider" value="viva" className="rounded-xl bg-emerald-600 px-4 py-3 font-medium text-white hover:bg-emerald-700">
                  💳 {t("Κάρτα μέσω Viva Wallet")}
                </button>
              )}
              {list.includes("revolut") && (
                <button name="provider" value="revolut" className="rounded-xl bg-zinc-900 px-4 py-3 font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900">
                  💳 {t("Κάρτα ή Revolut Pay μέσω Revolut")}
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-500">🔒 {t("Τα στοιχεία της κάρτας τα βάζεις στη σελίδα της τράπεζας. Εμείς δεν τα βλέπουμε.")}</p>
          </form>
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
