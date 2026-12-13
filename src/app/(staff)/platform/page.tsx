import { requirePlatformAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card, ErrorNote, Field, PageTitle } from "@/components/ui";
import { GymBrand } from "@/components/gym-brand";
import type { Gym } from "@/lib/gym";
import { createGym, setGymActive } from "../gym/actions";

/** Platform owner: every gym that uses the app, and a form for a new one. */
export default async function PlatformPage({ searchParams }: PageProps<"/platform">) {
  const { error, created } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase } = await requirePlatformAdmin();
  const [{ data: gyms }, { data: invites }] = await Promise.all([
    supabase.from("gyms").select("id, code, name, logo_url, color, active, is_default, created_at").order("created_at"),
    supabase.from("gym_invites").select("gym_id, email, accepted_at").eq("role", "admin"),
  ]);
  const base = await appUrl();

  return (
    <>
      <PageTitle>{t("Πλατφόρμα: γυμναστήρια")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {typeof created === "string" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          {t("Έτοιμο. Ο διαχειριστής μπαίνει από {link} με το email του (κωδικός στο email) και βλέπει το δικό του CRM.", { link: `${base}/login?gym=${created}` })}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card title={t("Γυμναστήρια")}>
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
                  </div>
                  {!g.is_default && (
                    <form action={setGymActive.bind(null, g.id, !g.active)}>
                      <button className="text-xs underline">{g.active ? t("Απενεργοποίηση") : t("Ενεργοποίηση")}</button>
                    </form>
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
