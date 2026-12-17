import { requirePlatformAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card, ErrorNote, Field, PageTitle } from "@/components/ui";
import { GymBrand } from "@/components/gym-brand";
import { monthlyFee, type Gym } from "@/lib/gym";
import { addPaidMonth, createGym, setGymActive, setGymFlag, setGymPrices } from "../gym/actions";

/** Platform owner: every gym that uses the app, and a form for a new one. */
export default async function PlatformPage({ searchParams }: PageProps<"/platform">) {
  const { error, created } = await searchParams;
  const { t, date, euro } = await getI18n();
  const { supabase } = await requirePlatformAdmin();
  const [{ data: gyms }, { data: invites }, { data: statRows }] = await Promise.all([
    supabase.from("gyms").select("*").order("created_at"),
    supabase.from("gym_invites").select("gym_id, email, accepted_at").eq("role", "admin"),
    // Before the new SQL runs this function does not exist: then the numbers are simply not shown.
    supabase.rpc("platform_stats"),
  ]);
  type Stat = { gym_id: string; members: number; active_members: number; visits_30: number; leads_30: number };
  const stats = new Map(((statRows ?? []) as Stat[]).map((r) => [r.gym_id, r]));
  const totals = [...stats.values()].reduce((a, r) => ({ members: a.members + r.members, active: a.active + r.active_members }), { members: 0, active: 0 });
  const overdue = (gyms ?? []).filter((g) => g.active && !g.is_default && !(g.paid_until && new Date(g.paid_until) >= new Date())).length;
  const base = await appUrl();
  const now = new Date();
  const monthly = (gyms ?? []).filter((g) => g.active).reduce((s, g) => s + monthlyFee(g as Gym), 0);

  return (
    <>
      <PageTitle>{t("Πλατφόρμα: γυμναστήρια")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof created === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {t("Έτοιμο. Ο διαχειριστής μπαίνει από {link} με το email του (κωδικός στο email) και βλέπει το δικό του CRM.", { link: `${base}/login?gym=${created}` })}
        </p>
      )}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [t("Έσοδα πλατφόρμας / μήνα"), euro(monthly)],
          [t("Γυμναστήρια"), String((gyms ?? []).filter((g) => g.active).length)],
          [t("Ενεργά μέλη"), stats.size ? `${totals.active} / ${totals.members}` : "–"],
          [t("Απλήρωτα γυμναστήρια"), String(overdue)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900 dark:ring-zinc-800">
            <p className="text-xs text-zinc-500">{k}</p>
            <p className="mt-1 text-xl font-semibold">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card title={`${t("Γυμναστήρια")} · ${euro(monthly)}/${t("μήνα")}`}>
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {gyms?.map((g) => {
              const admins = invites?.filter((i) => i.gym_id === g.id) ?? [];
              return (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <GymBrand gym={g as Gym} />
                    <p className="text-xs text-zinc-500">
                      {t("Κωδικός")}: <b className="font-mono">{g.code}</b> · {date(g.created_at)}
                      {admins.map((a) => ` · ${a.email}${a.accepted_at ? " ✓" : ` (${t("δεν μπήκε ακόμα")})`}`).join("")}
                      {!g.active && ` · ${t("ανενεργό")}`}
                    </p>
                    {stats.has(g.id) && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        {t("{a} ενεργά από {n} μέλη · {v} επισκέψεις και {l} leads τις τελευταίες 30 μέρες", {
                          a: stats.get(g.id)!.active_members, n: stats.get(g.id)!.members, v: stats.get(g.id)!.visits_30, l: stats.get(g.id)!.leads_30,
                        })}
                      </p>
                    )}
                  </div>
                  {!g.is_default && (
                    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      <span className={g.paid_until && new Date(g.paid_until) >= now ? "text-emerald-700 dark:text-emerald-400" : "font-medium text-red-600"}>
                        {euro(monthlyFee(g as Gym))}/{t("μήνα")} · {g.paid_until ? t("Πληρωμένο έως {date}", { date: date(g.paid_until) }) : t("Δεν έχει πληρωθεί ακόμα.")}
                      </span>
                      <form action={setGymFlag.bind(null, g.id, "nutrition_enabled", !g.nutrition_enabled)}>
                        <button className="underline">🥗 {g.nutrition_enabled ? t("Διατροφή: ναι") : t("Διατροφή: όχι")}</button>
                      </form>
                      <form action={setGymFlag.bind(null, g.id, "require_2fa", !g.require_2fa)}>
                        <button className="underline">🔒 {g.require_2fa ? t("2 βήματα: υποχρεωτικά") : t("2 βήματα: προαιρετικά")}</button>
                      </form>
                      <form action={addPaidMonth.bind(null, g.id)}>
                        <button className="underline">{t("+1 μήνας πληρωμένος (εκτός εφαρμογής)")}</button>
                      </form>
                      <form action={setGymPrices.bind(null, g.id)} className="flex items-center gap-1">
                        <input name="plan_price" defaultValue={Number(g.plan_price)} inputMode="decimal" aria-label={t("Τιμή πλατφόρμας")} className="w-14 rounded border px-1 py-0.5 dark:bg-zinc-800" />
                        <span>+</span>
                        <input name="nutrition_price" defaultValue={Number(g.nutrition_price)} inputMode="decimal" aria-label={t("Τιμή διατροφής")} className="w-12 rounded border px-1 py-0.5 dark:bg-zinc-800" />
                        <button className="underline">{t("Τιμές")}</button>
                      </form>
                      <form action={setGymActive.bind(null, g.id, !g.active)}>
                        <button className="underline">{g.active ? t("Απενεργοποίηση") : t("Ενεργοποίηση")}</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title={t("Νέο γυμναστήριο")}>
          <form action={createGym} className="space-y-3">
            <Field label={t("Όνομα γυμναστηρίου")} name="name" required maxLength={80} placeholder="Xfitness" />
            <Field label={t("Κωδικός για τα μέλη (λατινικά)")} name="code" required pattern="[a-zA-Z0-9][a-zA-Z0-9-]{1,30}" placeholder="xfitness" />
            <Field label={t("Email διαχειριστή του γυμναστηρίου")} name="admin_email" type="email" required />
            <label className="flex items-center gap-3 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{t("Χρώμα")}</span>
              <input type="color" name="color" defaultValue="#059669" className="h-9 w-16 rounded border" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{t("Λογότυπο (PNG/JPG, έως 200 KB)")}</span>
              <input type="file" name="logo_file" accept="image/png,image/jpeg,image/webp" />
            </label>
            <Button type="submit">{t("Δημιουργία")}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
