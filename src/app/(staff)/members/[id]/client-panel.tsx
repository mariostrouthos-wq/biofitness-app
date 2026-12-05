import Link from "next/link";
import { Button, Card, Field, Select } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { e1rm } from "@/lib/engine";
import { currentPlan } from "@/lib/member";
import { today } from "@/lib/format";
import { addFitnessTest } from "../actions";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Ex = { name: string; name_en: string | null } | null;

const SWAP_REASON: Record<string, string> = {
  pain: "πόνος", equipment: "χωρίς εξοπλισμό", hard: "πολύ δύσκολη", easy: "πολύ εύκολη", dislike: "δεν του αρέσει", other: "άλλο",
};

/** What the member did in the app: questionnaires, strength tests (with estimated 1RM) and exercise swaps. */
export async function ClientPanel({ supabase, memberId }: { supabase: Supabase; memberId: string }) {
  const { t, lang, date } = await getI18n();
  const [plan, requests, tests, swaps] = await Promise.all([
    currentPlan(supabase, memberId),
    supabase.from("profile_requests").select("id, status, created_at, note").eq("member_id", memberId).order("created_at", { ascending: false }).limit(5),
    supabase.from("fitness_tests").select("id, weight_kg, reps, tested_on, exercises(name, name_en)").eq("member_id", memberId).order("tested_on", { ascending: false }).limit(20),
    supabase.from("exercise_swaps").select("id, reason, created_at, from:exercises!exercise_swaps_from_exercise_id_fkey(name, name_en), to:exercises!exercise_swaps_to_exercise_id_fkey(name, name_en)").eq("member_id", memberId).order("created_at", { ascending: false }).limit(10),
  ]);
  // Before the new SQL is run the tables do not exist: say so once instead of showing empty lists.
  if (requests.error && (requests.error.code === "42P01" || requests.error.code === "PGRST205")) {
    return <Card title={t("Ερωτηματολόγιο, τεστ και αλλαγές")}><p className="text-sm text-zinc-500">{t("Τρέξτε το νέο SQL στο Supabase για να ενεργοποιηθούν.")}</p></Card>;
  }
  const exName = (e: unknown) => ((e as Ex) ? exerciseName(e as NonNullable<Ex>, lang) : "—");
  const options = new Map<string, string>();
  for (const d of plan?.days ?? []) for (const r of d.program_exercises) if (r.reps && !r.duration) options.set(r.exercises.id, exerciseName(r.exercises, lang));
  const pending = requests.data?.find((r) => r.status === "pending");

  return (
    <Card title={t("Ερωτηματολόγιο, τεστ και αλλαγές")}>
      {pending ? (
        <Link href={`/members/${memberId}/generate`} className="mb-3 block rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          📝 {t("Νέο ερωτηματολόγιο στις {date}: ελέγξτε το και φτιάξτε το πρόγραμμα →", { date: date(pending.created_at.slice(0, 10)) })}
        </Link>
      ) : (
        <p className="mb-3 text-sm text-zinc-500">
          {requests.data?.length ? t("Τελευταίο ερωτηματολόγιο: {date}", { date: date(requests.data[0].created_at.slice(0, 10)) }) : t("Το μέλος δεν έχει συμπληρώσει ερωτηματολόγιο. Το βρίσκει στην εφαρμογή του.")}
        </p>
      )}

      <h3 className="mb-2 text-sm font-medium">{t("Τεστ δύναμης")}</h3>
      {options.size > 0 && (
        <form action={addFitnessTest.bind(null, memberId)} className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:items-end">
          <div className="col-span-2">
            <Select label={t("Άσκηση")} name="exercise_id" required>
              {[...options].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </div>
          <Field label="kg" name="weight_kg" inputMode="decimal" required />
          <Field label={t("Επαν.")} name="reps" inputMode="numeric" required />
          <input type="hidden" name="tested_on" value={today()} />
          <Button type="submit">{t("Προσθήκη")}</Button>
        </form>
      )}
      <ul className="mb-3 space-y-1 text-sm">
        {tests.data?.map((x) => {
          const max = e1rm(Number(x.weight_kg), x.reps ?? 0);
          return (
            <li key={x.id}>
              <span className="font-medium">{exName(x.exercises)}</span>: {Number(x.weight_kg)} kg × {x.reps}
              {max && <span className="text-zinc-500"> · {t("1RM ≈ {kg} kg", { kg: Math.round(max) })}</span>}
              <span className="text-zinc-500"> · {date(x.tested_on)}</span>
            </li>
          );
        })}
        {!tests.data?.length && <li className="text-zinc-500">{t("Κανένα τεστ ακόμα. Με τεστ, το νέο πρόγραμμα γράφει και κιλά (≈ kg).")}</li>}
      </ul>

      <h3 className="mb-2 text-sm font-medium">{t("Αλλαγές ασκήσεων από το μέλος")}</h3>
      <ul className="space-y-1 text-sm">
        {swaps.data?.map((s) => (
          <li key={s.id}>
            {exName(s.from)} → <span className="font-medium">{exName(s.to)}</span>
            <span className="text-zinc-500"> · {t(SWAP_REASON[s.reason] ?? "άλλο")} · {date(s.created_at.slice(0, 10))}</span>
          </li>
        ))}
        {!swaps.data?.length && <li className="text-zinc-500">{t("Καμία αλλαγή.")}</li>}
      </ul>
    </Card>
  );
}
