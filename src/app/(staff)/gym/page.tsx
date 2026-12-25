import QRCode from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { getMyGym, monthlyFee } from "@/lib/gym";
import { canRecur, platformKeys, providers } from "@/lib/pay";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card, ErrorNote, Field, PageTitle, Select, TextArea, TextButton } from "@/components/ui";
import { GymBrand } from "@/components/gym-brand";
import { PlacePicker } from "@/components/staff/place-picker";
import { AMENITIES } from "@/lib/amenities";
import { DEFAULT_TZ, readHours, timeZones } from "@/lib/hours";
import { cancelInvite, inviteStaff, payPlatform, removeStaff, saveGym, saveGymPublic, savePaymentKeys, stopAutoRenewal } from "./actions";

const timeInput = "min-w-0 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950";

/** The gym's own settings: name, logo, colour, the link/QR for members, and the staff. */
export default async function GymPage({ searchParams }: PageProps<"/gym">) {
  const { error, saved, invited, keys: keysSaved, billing_paid, billing_failed, billing_pending } = await searchParams;
  const { t, date, euro, locale } = await getI18n();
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
  const [{ data: staff }, { data: invites }, { data: payStatus }, { data: platformPays }, { data: renewals }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role").in("role", ["admin", "trainer"]).order("full_name"),
    supabase.from("gym_invites").select("id, email, role, created_at").is("accepted_at", null).order("created_at", { ascending: false }),
    supabase.rpc("gym_payment_status"),
    supabase.from("platform_payments").select("id, amount, months, status, paid_at, period_to").eq("status", "paid").order("paid_at", { ascending: false }).limit(6),
    // Before the new SQL runs this table does not exist: then nothing is shown.
    supabase.from("auto_renewals").select("id, kind, amount, months, next_charge_on, fails, last_error").eq("active", true),
  ]);
  const platformRenewal = renewals?.find((r) => r.kind === "platform");
  const memberRenewals = renewals?.filter((r) => r.kind === "member").length ?? 0;
  const ps = (payStatus as { viva: boolean; viva_webhook: boolean; revolut: boolean; revolut_webhook: boolean }[] | null)?.[0];
  const base = await appUrl();
  const fee = monthlyFee(gym);
  const canPay = providers(platformKeys()).length > 0;
  const paidUntil = gym.paid_until ? new Date(gym.paid_until) : null;
  const overdue = fee > 0 && (!paidUntil || paidUntil < new Date());
  const hours = readHours(gym.hours);
  const link = `${base}/login?gym=${gym.code}`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#000000", light: "#ffffff" } });

  return (
    <>
      <PageTitle>{t("Γυμναστήριο")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      {saved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Αποθηκεύτηκε.")}</p>}
      {invited && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Η πρόσκληση αποθηκεύτηκε. Πες του να μπει με το email του από τη σελίδα εισόδου (κωδικός στο email).")}</p>}

      {keysSaved && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Τα κλειδιά αποθηκεύτηκαν.")}</p>}
      {billing_paid && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("Η συνδρομή πληρώθηκε. Ευχαριστούμε!")}</p>}
      {billing_pending && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{t("Δεν έχουμε ακόμα επιβεβαίωση από την τράπεζα. Αν χρεωθήκατε, θα φανεί εδώ σε λίγα λεπτά.")}</p>}
      {billing_failed && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{t("Η πληρωμή δεν ολοκληρώθηκε. Δεν χρεωθήκατε.")}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {fee > 0 && (
          <Card title={t("Συνδρομή πλατφόρμας")}>
            <p className="text-sm">
              {t("Πλατφόρμα")}: {euro(Number(gym.plan_price))}/{t("μήνα")}
              {gym.nutrition_enabled && <> + {t("Διατροφή")}: {euro(Number(gym.nutrition_price))}/{t("μήνα")}</>}
              {" = "}<b>{euro(fee)}/{t("μήνα")}</b>
            </p>
            <p className={`mt-1 text-sm ${overdue ? "font-medium text-red-600" : "text-zinc-600 dark:text-zinc-400"}`}>
              {paidUntil ? t("Πληρωμένο έως {date}", { date: date(gym.paid_until!) }) : t("Δεν έχει πληρωθεί ακόμα.")}
            </p>
            {!gym.nutrition_enabled && <p className="mt-1 text-xs text-zinc-500">{t("Θέλετε διατροφή για τα μέλη σας; +{price}/μήνα. Ζητήστε την από την πλατφόρμα.", { price: euro(Number(gym.nutrition_price)) })}</p>}
            {canPay ? (
              <form action={payPlatform} className="mt-3 flex flex-wrap items-end gap-2">
                <Select label={t("Μήνες")} name="months" defaultValue="1">
                  {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} · {euro(fee * m)}</option>)}
                </Select>
                {canRecur(platformKeys()) && gym.auto_billing !== undefined && !platformRenewal && (
                  <label className="flex w-full items-center gap-2 text-sm">
                    <input type="checkbox" name="auto_renew" className="h-4 w-4" /> {t("Αυτόματη πληρωμή με την ίδια κάρτα όταν λήγει (μόνο Viva)")}
                  </label>
                )}
                <Button type="submit" name="provider" value="viva">{t("Πληρωμή με κάρτα (Viva)")}</Button>
                <Button type="submit" name="provider" value="revolut" variant="ghost">Revolut</Button>
              </form>
            ) : null}
            {platformRenewal && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950">
                <span>
                  🔁 {t("Αυτόματη πληρωμή: {amount} στις {date}", { amount: euro(Number(platformRenewal.amount)), date: date(platformRenewal.next_charge_on) })}
                  {platformRenewal.fails > 0 && <span className="block text-xs text-red-600">{t("Η τελευταία χρέωση απέτυχε. Νέα προσπάθεια σε 2 μέρες.")}</span>}
                </span>
                <form action={stopAutoRenewal.bind(null, platformRenewal.id, "/gym")}><button className="text-xs underline">{t("Διακοπή")}</button></form>
              </div>
            )}
            {!!platformPays?.length && (
              <ul className="mt-3 space-y-1 text-xs text-zinc-500">
                {platformPays.map((p) => <li key={p.id}>{date(p.paid_at)} · {euro(Number(p.amount))} · {t("έως {date}", { date: date(p.period_to) })}</li>)}
              </ul>
            )}
          </Card>
        )}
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
            {gym.auto_billing !== undefined && (
              <label className="flex items-start gap-2 text-sm">
                <input type="hidden" name="auto_billing_shown" value="1" />
                <input type="checkbox" name="auto_billing" defaultChecked={gym.auto_billing} className="mt-0.5 h-4 w-4" />
                <span>
                  {t("Αυτόματη μηνιαία χρέωση κάρτας για τα μέλη (επιλογή του μέλους)")}
                  <span className="block text-xs text-zinc-500">
                    {t("Στην πληρωμή συνδρομής το μέλος βλέπει «Αυτόματη ανανέωση». Χρειάζεται Viva με Merchant ID + API key και ενεργό «Allow recurring payments» στη Viva.")}
                    {memberRenewals > 0 && ` ${t("Ενεργές τώρα: {n}.", { n: memberRenewals })}`}
                  </span>
                </span>
              </label>
            )}
            {gym.cancel_hours !== undefined && (
              <>
                <Field label={t("Δωρεάν ακύρωση μαθήματος μέχρι (ώρες πριν)")} name="cancel_hours" type="number" min={0} max={168} defaultValue={gym.cancel_hours} />
                <Field label={t("Σύνδεσμος για κριτική Google (στέλνεται μετά από 10 επισκέψεις)")} name="google_review_url" type="url" placeholder="https://g.page/r/..." defaultValue={gym.google_review_url ?? ""} />
              </>
            )}
            <Button type="submit">{t("Αποθήκευση")}</Button>
          </form>
          <div className="mt-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="mb-2 text-xs text-zinc-500">{t("Έτσι το βλέπουν τα μέλη:")}</p>
            <GymBrand gym={gym} />
          </div>
        </Card>

        {gym.listed !== undefined && (
          <Card title={t("Χάρτης, ωράριο και δημόσια σελίδα")}>
            <form action={saveGymPublic} className="space-y-4">
              <PlacePicker
                lat={gym.lat ?? null} lng={gym.lng ?? null} name={gym.name}
                labels={{
                  map: t("Χάρτης"), failed: t("Ο χάρτης δεν άνοιξε. Επικόλλησε τον σύνδεσμο από το Google Maps."),
                  hint: t("Πάτησε στον χάρτη εκεί που είναι η είσοδος."), paste: t("ή επικόλλησε τον σύνδεσμο από το Google Maps"),
                  bad: t("Δεν βρήκα σημείο σε αυτόν τον σύνδεσμο. Άνοιξέ τον στον υπολογιστή και αντίγραψε τη μεγάλη διεύθυνση."),
                  here: t("Είμαι τώρα στο γυμναστήριο"), denied: t("Δεν δόθηκε άδεια τοποθεσίας."), clear: t("Αφαίρεση από τον χάρτη"), none: t("Δεν έχει μπει στον χάρτη"),
                }}
              />
              <fieldset>
                <legend className="mb-1 text-sm font-medium">{t("Ωράριο")} <span className="font-normal text-zinc-500">({t("κενό = κλειστό")})</span></legend>
                {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                  const day = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, d)));
                  return (
                    <div key={d} className="flex items-center gap-2 py-0.5 text-sm">
                      <span className="w-24 first-letter:uppercase">{day}</span>
                      <input type="time" name={`from_${d}`} aria-label={`${day}, ${t("άνοιγμα")}`} defaultValue={hours?.[d]?.[0] ?? ""} className={timeInput} />
                      <span aria-hidden>–</span>
                      <input type="time" name={`to_${d}`} aria-label={`${day}, ${t("κλείσιμο")}`} defaultValue={hours?.[d]?.[1] ?? ""} className={timeInput} />
                    </div>
                  );
                })}
              </fieldset>
              <Select label={t("Ζώνη ώρας του ωραρίου")} name="timezone" defaultValue={gym.timezone ?? DEFAULT_TZ}>
                {timeZones(gym.timezone).map((z) => <option key={z}>{z}</option>)}
              </Select>
              <fieldset>
                <legend className="mb-1 text-sm font-medium">{t("Τι έχει το γυμναστήριο")}</legend>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  {AMENITIES.map((a) => <label key={a} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" name="amenities" value={a} defaultChecked={gym.amenities?.includes(a)} className="h-4 w-4" />{t(a)}</label>)}
                </div>
              </fieldset>
              <TextArea label={t("Λίγα λόγια για το γυμναστήριο")} name="about" rows={4} maxLength={1000} defaultValue={gym.about ?? ""} />
              <label className="flex items-start gap-2 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                <input type="checkbox" name="listed" defaultChecked={gym.listed} className="mt-0.5 h-4 w-4" />
                <span>
                  <b>{t("Να φαίνεται σε όλους στον χάρτη του BioZeus")}</b>
                  <span className="block text-xs text-zinc-500">{t("Όποιος ψάχνει γυμναστήριο βλέπει τα στοιχεία αυτής της κάρτας, τα μαθήματα και τις τιμές των πακέτων που πωλούνται online. Ποτέ μέλη ή προσωπικό.")}</span>
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <Button type="submit">{t("Αποθήκευση")}</Button>
                {gym.listed && <a href={`/g/${gym.code}`} target="_blank" className="text-sm underline">{t("Δες τη δημόσια σελίδα")}</a>}
              </div>
            </form>
          </Card>
        )}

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
                  <form action={removeStaff.bind(null, s.id)}><TextButton confirm={t("Να αφαιρεθεί από το προσωπικό; Δεν θα μπορεί πια να μπει στο CRM.")} className="text-xs text-red-600 underline">{t("Αφαίρεση")}</TextButton></form>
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

        <div id="payments">
          <Card title={t("Πληρωμές μελών με κάρτα")}>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
              {t("Βάλτε τα κλειδιά του δικού σας λογαριασμού Viva Wallet ή Revolut Business, για να πηγαίνουν οι πληρωμές των μελών σας κατευθείαν σε εσάς. Τα κλειδιά δεν εμφανίζονται ξανά, ούτε σε εμάς. Αφήστε κενό ό,τι δεν αλλάζει.")}
            </p>
            <p className="mb-3 text-sm">
              Viva: {ps?.viva ? "✓" : "—"}{ps?.viva_webhook ? " · webhook ✓" : ""} · Revolut: {ps?.revolut ? "✓" : "—"}{ps?.revolut_webhook ? " · webhook ✓" : ""}
              {gym.is_default && !ps?.viva && !ps?.revolut && <span className="text-zinc-500"> · {t("τώρα με τα κλειδιά της πλατφόρμας")}</span>}
            </p>
            <form action={savePaymentKeys} className="space-y-3" autoComplete="off">
              <fieldset className="space-y-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <legend className="px-1 text-sm font-medium">Viva Wallet</legend>
                <Field label="Smart Checkout Client ID" name="viva_client_id" autoComplete="off" />
                <Field label="Smart Checkout Client Secret" name="viva_client_secret" type="password" autoComplete="new-password" />
                <Field label={t("Κωδικός πηγής πληρωμών (Source code)")} name="viva_source_code" inputMode="numeric" autoComplete="off" />
                <Field label={t("Merchant ID (για το webhook)")} name="viva_merchant_id" autoComplete="off" />
                <Field label={t("API Key (για το webhook)")} name="viva_api_key" type="password" autoComplete="new-password" />
                <p className="text-xs text-zinc-500">
                  {t("Στην πηγή πληρωμών της Viva βάλτε Success και Failure URL")}: <code className="break-all">{base}/pay/viva</code>
                  <br />Webhook (Transaction Payment Created): <code className="break-all">{base}/api/pay/viva?gym={gym.code}</code>
                </p>
                {ps?.viva && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="clear_viva" /> {t("Αφαίρεση κλειδιών Viva")}</label>}
              </fieldset>
              <fieldset className="space-y-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <legend className="px-1 text-sm font-medium">Revolut Business</legend>
                <Field label="Merchant API Secret key" name="revolut_secret_key" type="password" autoComplete="new-password" />
                <Field label={t("Webhook signing secret (προαιρετικό)")} name="revolut_webhook_secret" type="password" autoComplete="new-password" />
                <p className="text-xs text-zinc-500">Webhook (ORDER_COMPLETED): <code className="break-all">{base}/api/pay/revolut?gym={gym.code}</code></p>
                {ps?.revolut && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="clear_revolut" /> {t("Αφαίρεση κλειδιών Revolut")}</label>}
              </fieldset>
              <Button type="submit">{t("Αποθήκευση κλειδιών")}</Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
