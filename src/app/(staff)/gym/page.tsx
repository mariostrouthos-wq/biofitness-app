import QRCode from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { getMyGym } from "@/lib/gym";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card, ErrorNote, Field, PageTitle, Select } from "@/components/ui";
import { GymBrand } from "@/components/gym-brand";
import { cancelInvite, inviteStaff, removeStaff, saveGym } from "./actions";

/** The gym's own settings: name, logo, colour, the link/QR for members, and the staff. */
export default async function GymPage({ searchParams }: PageProps<"/gym">) {
  const { error, saved, invited } = await searchParams;
  const { t, date } = await getI18n();
  const { supabase, profile } = await requireAdmin();
  const gym = await getMyGym();
  if (!gym.id) {
    return (
      <>
        <PageTitle>{t("Γυμναστήριο")}</PageTitle>
        <p className="text-sm text-zinc-500">{t("Χρειάζεται πρώτα να τρέξει το νέο SQL για πολλά γυμναστήρια.")}</p>
      </>
    );
  }
  const [{ data: staff }, { data: invites }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role").in("role", ["admin", "trainer"]).order("full_name"),
    supabase.from("gym_invites").select("id, email, role, created_at").is("accepted_at", null).order("created_at", { ascending: false }),
  ]);
  const link = `${await appUrl()}/login?gym=${gym.code}`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#000000", light: "#ffffff" } });

  return (
    <>
      <PageTitle>{t("Γυμναστήριο")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Αποθηκεύτηκε.")}</p>}
      {invited && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Η πρόσκληση αποθηκεύτηκε. Πες του να μπει με το email του από τη σελίδα εισόδου (κωδικός στο email).")}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("Όνομα και εμφάνιση")}>
          <form action={saveGym} className="space-y-3">
            <Field label={t("Όνομα γυμναστηρίου")} name="name" defaultValue={gym.name} required maxLength={80} />
            <label className="flex items-center gap-3 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{t("Χρώμα")}</span>
              <input type="color" name="color" defaultValue={gym.color} className="h-9 w-16 rounded border" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">{t("Λογότυπο (PNG/JPG, έως 200 KB)")}</span>
              <input type="file" name="logo_file" accept="image/png,image/jpeg,image/webp" />
            </label>
            {gym.logo_url && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remove_logo" /> {t("Αφαίρεση λογότυπου")}</label>
            )}
            <Field label={t("Διεύθυνση")} name="address" defaultValue={gym.address ?? ""} />
            <Field label={t("Τηλέφωνο")} name="phone" defaultValue={gym.phone ?? ""} />
            <Field label="Email" name="email" type="email" defaultValue={gym.email ?? ""} />
            <Field label={t("Ιστοσελίδα")} name="website" defaultValue={gym.website ?? ""} />
            <Button type="submit">{t("Αποθήκευση")}</Button>
          </form>
          <div className="mt-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="mb-2 text-xs text-zinc-500">{t("Έτσι το βλέπουν τα μέλη:")}</p>
            <GymBrand gym={gym} />
          </div>
        </Card>

        <Card title={t("Σύνδεσμος για τα μέλη")}>
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">
            {t("Τα μέλη κατεβάζουν την εφαρμογή και γράφουν τον κωδικό, ή σκανάρουν το QR. Βάλ' το στη ρεσεψιόν.")}
          </p>
          <p className="mb-1 text-sm">{t("Κωδικός γυμναστηρίου")}: <b className="font-mono text-lg">{gym.code}</b></p>
          <p className="mb-3 break-all text-sm"><a href={link} className="underline">{link}</a></p>
          <div className="w-48 rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: qr }} />
        </Card>

        <Card title={t("Προσωπικό")}>
          <ul className="mb-4 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {staff?.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <span>{s.full_name || s.email} · <span className="text-zinc-500">{s.role === "admin" ? t("Διαχειριστής") : t("Προπονητής")}</span></span>
                {s.id !== profile.id && (
                  <form action={removeStaff.bind(null, s.id)}><button className="text-xs text-red-600 underline">{t("Αφαίρεση")}</button></form>
                )}
              </li>
            ))}
            {invites?.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-zinc-500">
                <span>✉️ {i.email} · {i.role === "admin" ? t("Διαχειριστής") : t("Προπονητής")} · {t("πρόσκληση {date}", { date: date(i.created_at) })}</span>
                <form action={cancelInvite.bind(null, i.id)}><button className="text-xs underline">{t("Ακύρωση")}</button></form>
              </li>
            ))}
          </ul>
          <form action={inviteStaff} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <Field label={t("Email νέου μέλους προσωπικού")} name="email" type="email" required />
            <Select label={t("Ρόλος")} name="role" defaultValue="trainer">
              <option value="trainer">{t("Προπονητής")}</option>
              <option value="admin">{t("Διαχειριστής")}</option>
            </Select>
            <Button type="submit">{t("Πρόσκληση")}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
