import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { Button, Card } from "@/components/ui";
import { MemberPicker } from "@/components/member-picker";
import { addToFamily, removeFromFamily } from "../actions";
import { stopAutoRenewal } from "../../gym/actions";

type M = { id: string; full_name: string; family_id: string | null; referred_by: string | null; referral_code: string };

/** Family (the head books classes and pays for the others in the app) and friend referrals. */
export async function FamilyCard({ member }: { member: M }) {
  const { t } = await getI18n();
  const supabase = await createClient();
  const head = member.family_id ?? member.id;
  const [{ data: family }, { data: all }, { data: referrer }, { count: brought }, { data: renewal }] = await Promise.all([
    supabase.from("members").select("id, full_name, family_id").or(`id.eq.${head},family_id.eq.${head}`).order("full_name"),
    supabase.from("members").select("id, full_name, phone, email").eq("status", "active").is("family_id", null).neq("id", member.id).order("full_name"),
    member.referred_by ? supabase.from("members").select("id, full_name").eq("id", member.referred_by).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("referred_by", member.id),
    supabase.from("auto_renewals").select("id, amount, next_charge_on, fails, last_error").eq("kind", "member").eq("member_id", member.id).eq("active", true).maybeSingle(),
  ]);
  const others = (family ?? []).filter((f) => f.id !== member.id);
  const hasFamily = (family ?? []).length > 1;

  const { euro, date } = await getI18n();
  return (
    <Card title={t("Οικογένεια και συστάσεις")}>
      {renewal && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950">
          <span>
            🔁 {t("Αυτόματη ανανέωση: {amount} στις {date}", { amount: euro(Number(renewal.amount)), date: date(renewal.next_charge_on) })}
            {renewal.fails > 0 && <span className="block text-xs text-red-600">{renewal.last_error}</span>}
          </span>
          <form action={stopAutoRenewal.bind(null, renewal.id, `/members/${member.id}`)}><button className="text-xs underline">{t("Διακοπή")}</button></form>
        </div>
      )}
      {hasFamily ? (
        <ul className="mb-3 space-y-1 text-sm">
          {(family ?? []).map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2">
              <span>
                {f.id === member.id ? <b>{f.full_name}</b> : <Link href={`/members/${f.id}`} className="underline">{f.full_name}</Link>}
                {f.id === head && <span className="ml-1 text-xs text-emerald-700">({t("υπεύθυνος")})</span>}
              </span>
              {f.id !== head && (
                <form action={removeFromFamily.bind(null, member.id, f.id)}><button className="text-xs text-zinc-500 underline">{t("Αφαίρεση")}</button></form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-zinc-500">{t("Δεν ανήκει σε οικογένεια. Ο υπεύθυνος της οικογένειας κλείνει μαθήματα και πληρώνει για όλους από την εφαρμογή.")}</p>
      )}
      {others.length < 8 && (
        <form action={addToFamily.bind(null, member.id)} className="space-y-2">
          <MemberPicker members={all ?? []} label={t("Προσθήκη μέλους στην οικογένεια")} searchPlaceholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")} noMatch={t("Κανένα μέλος δεν ταιριάζει")} />
          <Button type="submit" variant="ghost">{t("Προσθήκη")}</Button>
        </form>
      )}
      <p className="mt-4 border-t border-zinc-200 pt-3 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        {referrer ? <>{t("Ήρθε από σύσταση του")} <Link href={`/members/${referrer.id}`} className="underline">{referrer.full_name}</Link>. </> : null}
        {t("Έφερε {n} φίλους.", { n: brought ?? 0 })}
      </p>
    </Card>
  );
}
