import { headers } from "next/headers";
import type { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import type { FnpStatus } from "@/lib/fnp";
import { setFnpPain, unlinkFitNutriPlans } from "../actions";
import { FnpConnect } from "./fnp-connect";

type Db = Awaited<ReturnType<typeof createClient>>;

const card = "scroll-mt-20 rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";

/** Fit&NutriPlans: the member sees the coach's program there, and workouts logged there come back here. */
export async function FnpLink({ supabase, gymName }: { supabase: Db; gymName: string }) {
  const { t, date } = await getI18n();
  const { data, error } = await supabase.rpc("fnp_link_status");
  // Before the new SQL is run the function does not exist, or it knows nothing about consent: show nothing.
  const s = data as FnpStatus | null;
  if (error || !s || s.pain === undefined) return null;
  const nativeApp = /GymApp\//.test((await headers()).get("user-agent") ?? "");
  return (
    <section className={card} id="fitnutriplans">
      <h2 className="mb-1 font-semibold">📱 Fit&amp;NutriPlans</h2>
      <p className="mb-3 text-sm text-zinc-500">{t("Το πρόγραμμα του προπονητή σου στην εφαρμογή Fit&NutriPlans, μαζί με διατροφή και πρόοδο.")}</p>
      {s.trial && (
        <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          🎁 {s.trial_ends ? t("Δωρεάν από το {gym} έως {date}.", { gym: gymName, date: date(s.trial_ends) }) : t("Δώρο από το {gym}: ολόκληρο το Fit&NutriPlans δωρεάν για {n} μήνες.", { gym: gymName, n: s.months ?? 3 })}
        </p>
      )}
      {s.linked && (
        <p className="mb-3 text-sm">
          ✅ {t("Συνδεδεμένο")}
          {s.last_used_at && <span className="text-zinc-500"> · {t("τελευταία χρήση {d}", { d: date(s.last_used_at.slice(0, 10)) })}</span>}
        </p>
      )}
      <FnpConnect
        linked={s.linked}
        pain={s.pain}
        nativeApp={nativeApp}
        l={{
          with: t("Με τη σύνδεση:"),
          gives: t("Το Fit&NutriPlans παίρνει το μικρό σου όνομα, το πρόγραμμα του προπονητή σου με τις σημειώσεις του και ποιες προπονήσεις έχεις κάνει."),
          gets: t("Το γυμναστήριο βλέπει τις προπονήσεις αυτού του προγράμματος που καταγράφεις εκεί και ποιες μέρες ανοίγεις την εφαρμογή."),
          never: t("Δεν περνούν η κάρτα υγείας, οι μετρήσεις, οι πληρωμές και η διατροφή σου."),
          pain: t("Να βλέπει ο προπονητής μου και σε ποια άσκηση πόνεσα (στοιχείο υγείας, προαιρετικό)"),
          agree: t("Συμφωνώ και σύνδεση"),
          again: t("Άνοιγμα σε αυτή τη συσκευή"),
          stop: t("Σταματάς τη σύνδεση όποτε θέλεις, και από τις δύο εφαρμογές."),
          failed: t("Δεν έγινε η σύνδεση. Δοκιμάστε ξανά."),
          notOpened: t("Αν δεν άνοιξε μόνο του:"),
          app: t("Άνοιγμα της εφαρμογής"),
          browser: t("Άνοιγμα στον browser"),
          play: t("Κατέβασέ την από το Google Play"),
          code: t("Ή γράψε αυτόν τον κωδικό στο Fit&NutriPlans, στο Εγώ → Το γυμναστήριό μου. Ισχύει 15 λεπτά."),
        }}
      />
      {s.linked && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          <form action={setFnpPain.bind(null, !s.pain)}>
            <button className="min-h-11 text-left underline">{s.pain ? t("Ο προπονητής βλέπει πού πόνεσα: σταμάτα το") : t("Ο προπονητής δεν βλέπει πού πόνεσα: επίτρεψέ το")}</button>
          </form>
          <form action={unlinkFitNutriPlans}>
            <button className="min-h-11 underline">{t("Αποσύνδεση")}</button>
          </form>
        </div>
      )}
    </section>
  );
}
