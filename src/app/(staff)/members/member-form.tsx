import { Button, Field, Select, TextArea } from "@/components/ui";
import { LocationSelect, type Location } from "@/components/location-select";
import { getI18n } from "@/lib/i18n/server";

type Member = {
  full_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  trainer_id: string | null;
  notes: string | null;
  status: string;
  telegram_chat_id: string | null;
  viber_user_id: string | null;
  preferred_channel?: string | null;
  messages_opt_out: boolean;
  address?: string | null;
  city?: string | null;
  gender?: string | null;
  category?: string | null;
  card_number?: string | null;
  referral_source?: string | null;
  location_id?: string | null;
};
const categories = ["Member", "Παιδικό", "PT", "GPT"];
const referrals = ["Facebook", "Instagram", "Google", "Σύσταση φίλου", "Πέρασα από έξω", "Άλλο"];
type Trainer = { id: string; full_name: string; email: string | null };

export async function MemberForm({
  action,
  trainers,
  locations = [],
  member,
  initialName,
}: {
  action: (fd: FormData) => Promise<void>;
  trainers: Trainer[];
  locations?: Location[];
  member?: Member;
  /** A new member's name, already typed in the search box. */
  initialName?: string;
}) {
  const { t } = await getI18n();
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label={t("Ονοματεπώνυμο *")} name="full_name" required defaultValue={member?.full_name ?? initialName} />
      <Field label={t("Τηλέφωνο (με +357)")} name="phone" type="tel" defaultValue={member?.phone ?? ""} />
      <Field label="Email" name="email" type="email" defaultValue={member?.email ?? ""} />
      <Field label={t("Ημερομηνία γέννησης")} name="birth_date" type="date" defaultValue={member?.birth_date ?? ""} />
      <div className="sm:col-span-2"><TextArea label={t("Σημειώσεις")} name="notes" rows={3} defaultValue={member?.notes ?? ""} /></div>
      {/* A new member needs only the fields above; the rest can wait. They are sent with the form either way. */}
      <details open={!!member} className="group sm:col-span-2">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("Περισσότερα στοιχεία")}</summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <Field label={t("Διεύθυνση")} name="address" defaultValue={member?.address ?? ""} />
          <Field label={t("Πόλη")} name="city" defaultValue={member?.city ?? ""} placeholder={t("Λεμεσός")} />
          <Select label={t("Φύλο")} name="gender" defaultValue={member?.gender ?? ""}>
            <option value="">—</option>
            <option value="male">{t("Άνδρας")}</option>
            <option value="female">{t("Γυναίκα")}</option>
            <option value="other">{t("Άλλο")}</option>
          </Select>
          <Select label={t("Κατηγορία")} name="category" defaultValue={member?.category ?? ""}>
            <option value="">—</option>
            {categories.map((c) => <option key={c} value={c}>{t(c)}</option>)}
          </Select>
          <LocationSelect locations={locations} defaultValue={member?.location_id} />
          <Field label={t("Αριθμός κάρτας")} name="card_number" defaultValue={member?.card_number ?? ""} />
          <Select label={t("Πώς μας βρήκε")} name="referral_source" defaultValue={member?.referral_source ?? ""}>
            <option value="">—</option>
            {referrals.map((r) => <option key={r} value={r}>{t(r)}</option>)}
          </Select>
          <Select label={t("Προπονητής")} name="trainer_id" defaultValue={member?.trainer_id ?? ""}>
            <option value="">—</option>
            {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
          </Select>
          {member && (
            <Select label={t("Κατάσταση")} name="status" defaultValue={member.status}>
              <option value="active">{t("Ενεργό")}</option>
              <option value="inactive">{t("Ανενεργό")}</option>
            </Select>
          )}
          <Field label="Telegram chat ID" name="telegram_chat_id" defaultValue={member?.telegram_chat_id ?? ""} />
          <Field label="Viber user ID" name="viber_user_id" defaultValue={member?.viber_user_id ?? ""} />
          <Select label={t("Προτιμά μηνύματα στο")} name="preferred_channel" defaultValue={member?.preferred_channel ?? ""}>
            <option value="">{t("Όπου ορίζει ο κανόνας")}</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="telegram">Telegram</option>
            <option value="viber">Viber</option>
            <option value="email">Email</option>
            <option value="push">{t("Εφαρμογή (ειδοποιήσεις)")}</option>
          </Select>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="messages_opt_out" defaultChecked={member?.messages_opt_out} />
            {t("Δεν θέλει αυτόματα μηνύματα")}
          </label>
        </div>
      </details>
      <div className="sm:col-span-2"><Button type="submit">{t("Αποθήκευση")}</Button></div>
    </form>
  );
}
