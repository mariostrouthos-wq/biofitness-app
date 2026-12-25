import Link from "next/link";
import { io } from "next/cache";
import { getI18n } from "@/lib/i18n/server";
import { requireMember } from "@/lib/member";
import { getMyGym } from "@/lib/gym";
import { readHours } from "@/lib/hours";
import { directionsUrl } from "@/lib/maps";
import { waNumber } from "@/lib/whatsapp";
import { GymMap } from "@/components/gym-map";
import { HoursList, OpenNow } from "@/components/hours-list";
import { BusyToday } from "@/components/member/busy";
import { Icon, type IconName } from "@/components/icons";
import { WhatsAppGlyph } from "@/components/whatsapp";

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";

const act = "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-white px-2 text-xs font-medium shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";
const Act = ({ href, icon, children }: { href: string; icon: IconName; children: string }) => <a href={href} className={act}><Icon name={icon} className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />{children}</a>;

/** The member's gym: where it is, how to get there, opening hours, how busy it is, and how to reach it. */
export default async function MyGymPage() {
  const { t } = await getI18n();
  const { supabase } = await requireMember({ health: false });
  await io();
  const gym = await getMyGym();
  const tz = gym.timezone ?? "Europe/Nicosia";
  const hours = readHours(gym.hours);
  const go = directionsUrl(gym);
  const wa = waNumber(gym.phone);

  return (
    <div className="space-y-4">
      <Link href="/me/account" className="inline-flex min-h-9 items-center text-sm text-zinc-500">← {t("Εγώ")}</Link>
      <div>
        <h1 className="text-2xl font-semibold">{gym.name}</h1>
        {gym.address && <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">{gym.address}</p>}
        {hours && <p className="mt-1 text-sm"><OpenNow hours={hours} tz={tz} /></p>}
      </div>

      {gym.lat != null && gym.lng != null && (
        <GymMap places={[{ id: gym.code, name: gym.name, lat: gym.lat, lng: gym.lng, color: gym.color }]} label={t("Χάρτης")} failed={t("Ο χάρτης δεν άνοιξε. Οι οδηγίες διαδρομής δουλεύουν.")} className="h-56 rounded-2xl" />
      )}
      <div className="flex gap-3">
        {go && <Act href={go} icon="route">{t("Οδηγίες")}</Act>}
        {gym.phone && <Act href={`tel:${gym.phone.replace(/[^\d+]/g, "")}`} icon="phone">{t("Κλήση")}</Act>}
        {wa && <a href={`https://wa.me/${wa}`} className={act}><WhatsAppGlyph className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />WhatsApp</a>}
        <Link href="/me/messages" className={act}><Icon name="messages" className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />{t("Μήνυμα")}</Link>
      </div>

      <BusyToday supabase={supabase} tz={tz} hours={hours} card={card} />

      {hours && <section className={card}><h2 className="mb-2 font-semibold">{t("Ωράριο")}</h2><HoursList hours={hours} tz={tz} /></section>}
      {!!gym.amenities?.length && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">{t("Τι έχει το γυμναστήριο")}</h2>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">{gym.amenities.map((a) => <li key={a} className="flex gap-2"><Icon name="check" strong className="h-5 w-5 shrink-0 text-emerald-600" />{t(a)}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
