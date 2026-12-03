import { Button, Field, Select, TextArea } from "@/components/ui";
import { LocationSelect, type Location } from "@/components/location-select";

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

export function MemberForm({
  action,
  trainers,
  locations = [],
  member,
}: {
  action: (fd: FormData) => Promise<void>;
  trainers: Trainer[];
  locations?: Location[];
  member?: Member;
}) {
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Ονοματεπώνυμο *" name="full_name" required defaultValue={member?.full_name} />
      <Field label="Τηλέφωνο (με +357)" name="phone" type="tel" defaultValue={member?.phone ?? ""} />
      <Field label="Email" name="email" type="email" defaultValue={member?.email ?? ""} />
      <Field label="Ημερομηνία γέννησης" name="birth_date" type="date" defaultValue={member?.birth_date ?? ""} />
      <Field label="Διεύθυνση" name="address" defaultValue={member?.address ?? ""} />
      <Field label="Πόλη" name="city" defaultValue={member?.city ?? ""} placeholder="Λεμεσός" />
      <Select label="Φύλο" name="gender" defaultValue={member?.gender ?? ""}>
        <option value="">—</option>
        <option value="male">Άνδρας</option>
        <option value="female">Γυναίκα</option>
        <option value="other">Άλλο</option>
      </Select>
      <Select label="Κατηγορία" name="category" defaultValue={member?.category ?? ""}>
        <option value="">—</option>
        {categories.map((c) => <option key={c} value={c}>{c}</option>)}
      </Select>
      <LocationSelect locations={locations} defaultValue={member?.location_id} />
      <Field label="Αριθμός κάρτας" name="card_number" defaultValue={member?.card_number ?? ""} />
      <Select label="Πώς μας βρήκε" name="referral_source" defaultValue={member?.referral_source ?? ""}>
        <option value="">—</option>
        {referrals.map((r) => <option key={r} value={r}>{r}</option>)}
      </Select>
      <Select label="Προπονητής" name="trainer_id" defaultValue={member?.trainer_id ?? ""}>
        <option value="">—</option>
        {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
      </Select>
      {member && (
        <Select label="Κατάσταση" name="status" defaultValue={member.status}>
          <option value="active">Ενεργό</option>
          <option value="inactive">Ανενεργό</option>
        </Select>
      )}
      <Field label="Telegram chat ID" name="telegram_chat_id" defaultValue={member?.telegram_chat_id ?? ""} />
      <Field label="Viber user ID" name="viber_user_id" defaultValue={member?.viber_user_id ?? ""} />
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="messages_opt_out" defaultChecked={member?.messages_opt_out} />
        Δεν θέλει αυτόματα μηνύματα
      </label>
      <div className="sm:col-span-2"><TextArea label="Σημειώσεις" name="notes" rows={3} defaultValue={member?.notes ?? ""} /></div>
      <div className="sm:col-span-2"><Button type="submit">Αποθήκευση</Button></div>
    </form>
  );
}
