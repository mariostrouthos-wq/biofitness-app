import { Button, Field, Select, TextArea } from "@/components/ui";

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
};
type Trainer = { id: string; full_name: string; email: string | null };

export function MemberForm({
  action,
  trainers,
  member,
}: {
  action: (fd: FormData) => Promise<void>;
  trainers: Trainer[];
  member?: Member;
}) {
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Ονοματεπώνυμο *" name="full_name" required defaultValue={member?.full_name} />
      <Field label="Τηλέφωνο (με +357)" name="phone" type="tel" defaultValue={member?.phone ?? ""} />
      <Field label="Email" name="email" type="email" defaultValue={member?.email ?? ""} />
      <Field label="Ημερομηνία γέννησης" name="birth_date" type="date" defaultValue={member?.birth_date ?? ""} />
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
