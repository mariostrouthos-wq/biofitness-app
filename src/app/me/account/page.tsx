import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { LangSwitch } from "@/components/lang-switch";
import { signOut } from "@/app/login/actions";
import Link from "next/link";
import { NotLinked } from "../not-linked";
import { InstallButton } from "../install-button";
import { ChatLinks } from "./chat-links";
import { FnpLink } from "./fnp-link";

const card = "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

export default async function AccountPage() {
  const { t, date, euro } = await getI18n();
  const { supabase, member, profile } = await requireMember({ health: false });

  const [memberships, balance, measurements] = member
    ? await Promise.all([
        supabase.from("memberships").select("id, starts_on, ends_on, sessions_left, packages(name)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(5),
        supabase.from("member_balances").select("balance").eq("member_id", member.id).maybeSingle(),
        supabase.from("measurements").select("id, measured_on, weight_kg, body_fat_pct, waist_cm").eq("member_id", member.id).order("measured_on", { ascending: false }).limit(10),
      ])
    : [null, null, null];
  const owed = Number(balance?.data?.balance ?? 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{member?.full_name ?? profile.full_name}</h1>
        <p className="text-sm text-zinc-500">{profile.email}</p>
      </div>
      {!member && <NotLinked email={profile.email} />}
      {member && (
        <Link href="/me/check" className={`${card} block text-sm font-medium text-emerald-700 dark:text-emerald-400`}>
          📝 {t("Ερωτηματολόγιο και τεστ δύναμης")} →
        </Link>
      )}

      {memberships && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Συνδρομή")}</h2>
          <ul className="space-y-1 text-sm">
            {memberships.data?.map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span>{(m.packages as unknown as { name: string } | null)?.name ?? "—"}</span>
                <span className="text-zinc-500">
                  {date(m.starts_on)} – {m.ends_on ? date(m.ends_on) : "…"}
                  {m.sessions_left != null && ` · ${t("{n} συνεδρίες", { n: m.sessions_left })}`}
                </span>
              </li>
            ))}
            {!memberships.data?.length && <li className="text-zinc-500">{t("Χωρίς ενεργή συνδρομή")}</li>}
          </ul>
          {owed > 0 && <p className="mt-2 text-sm font-medium text-red-600">{t("Υπόλοιπο προς πληρωμή: {amount}", { amount: euro(owed) })}</p>}
        </section>
      )}

      {member && (
        <Link href="/me/body" className={`${card} block text-sm font-medium text-sky-700 dark:text-sky-400`}>
          ⚖️ {t("Σύσταση σώματος και MyTANITA")} →
        </Link>
      )}
      {member && <ChatLinks supabase={supabase} />}

      {member && <FnpLink supabase={supabase} />}

      {measurements?.data && measurements.data.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Μετρήσεις")}</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-zinc-500"><th className="font-normal">{t("Ημερομηνία")}</th><th className="font-normal">{t("Βάρος")}</th><th className="font-normal">{t("Λίπος")}</th><th className="font-normal">{t("Μέση")}</th></tr></thead>
            <tbody>
              {measurements.data.map((m) => (
                <tr key={m.id}>
                  <td className="py-0.5">{date(m.measured_on)}</td>
                  <td>{m.weight_kg != null ? `${Number(m.weight_kg)} kg` : "—"}</td>
                  <td>{m.body_fat_pct != null ? `${Number(m.body_fat_pct)}%` : "—"}</td>
                  <td>{m.waist_cm != null ? `${Number(m.waist_cm)} cm` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className={card}>
        <h2 className="mb-2 font-semibold">{t("Βάλτε την εφαρμογή στο κινητό")}</h2>
        <InstallButton label={t("Εγκατάσταση εφαρμογής")} />
        <ul className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          <li><b>iPhone:</b> {t("στο Safari πατήστε Κοινή χρήση ⬆️ και μετά «Προσθήκη στην οθόνη Αφετηρίας».")}</li>
          <li><b>Android:</b> {t("στο Chrome πατήστε ⋮ και μετά «Εγκατάσταση εφαρμογής» ή «Προσθήκη στην αρχική οθόνη».")}</li>
          <li>{t("Την πρώτη φορά που θα την ανοίξετε, συνδεθείτε ξανά με τον κωδικό από το email.")}</li>
        </ul>
      </section>

      <div className="flex items-center justify-between">
        <LangSwitch />
        <form action={signOut}><button className="text-sm text-zinc-500 underline">{t("Έξοδος")}</button></form>
      </div>
    </div>
  );
}
