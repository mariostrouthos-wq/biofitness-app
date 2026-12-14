import QRCode from "qrcode";
import { io } from "next/cache";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { getMyGym } from "@/lib/gym";
import { appUrl } from "@/lib/app-url";
import { today } from "@/lib/format";
import { NotLinked } from "../not-linked";

/**
 * Member card: a QR code that the front desk scans with a phone or tablet. It opens the member's page in the CRM
 * (staff only, same gym), where the check-in button is.
 */
export default async function CardPage() {
  const { t, date } = await getI18n();
  const { supabase, member, profile } = await requireMember({ health: false });
  if (!member) return <NotLinked email={profile.email} />;
  await io();
  const [gym, { data: membership }] = await Promise.all([
    getMyGym(),
    supabase.from("memberships").select("ends_on, sessions_left, packages(name)").eq("member_id", member.id).order("starts_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const qr = await QRCode.toString(`${await appUrl()}/members/${member.id}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } });
  const ends = membership?.ends_on ?? null;
  const valid = !!membership && (!ends || ends >= today());

  return (
    <div className="space-y-4">
      <Link href="/me/account" className="text-sm text-zinc-500">← {t("Πίσω")}</Link>
      <section className="overflow-hidden rounded-3xl bg-emerald-600 text-white shadow-lg">
        <div className="flex items-center justify-between px-5 pt-5">
          <div className="flex items-center gap-2">
            {gym.logo_url && <img src={gym.logo_url} alt="" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />}
            <span className="font-semibold">{gym.name}</span>
          </div>
          <span className="text-xs uppercase tracking-wider opacity-80">{t("Κάρτα μέλους")}</span>
        </div>
        <div className="px-5 pb-4 pt-3">
          <p className="text-xl font-semibold">{member.full_name}</p>
          <p className="text-sm opacity-90">
            {membership ? ((membership.packages as unknown as { name: string } | null)?.name ?? t("Συνδρομή")) : t("Χωρίς ενεργή συνδρομή")}
            {ends ? ` · ${valid ? t("Λήγει {date}", { date: date(ends) }) : t("Έληξε στις {date}", { date: date(ends) })}` : ""}
          </p>
        </div>
        <div className="mx-5 mb-5 rounded-2xl bg-white p-5">
          <div className="mx-auto w-full max-w-[240px] [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
      </section>
      <p className="text-center text-sm text-zinc-500">{t("Δείξε το QR στη ρεσεψιόν για να γίνει η είσοδός σου.")}</p>
    </div>
  );
}
