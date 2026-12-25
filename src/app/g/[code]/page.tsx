import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { gymShareMeta, publicGym } from "@/lib/public-gym";
import { packageFacts } from "@/lib/package-info";
import { readHours } from "@/lib/hours";
import { directionsUrl } from "@/lib/maps";
import { GymTheme } from "@/components/gym-theme";
import { GymMap } from "@/components/gym-map";
import { HoursList, OpenNow } from "@/components/hours-list";
import { Icon } from "@/components/icons";
import { BioZeusBrand, PublicShell } from "@/components/public/shell";

const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800";
const web = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : u && /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? `https://${u}` : null);

export async function generateMetadata({ params }: PageProps<"/g/[code]">): Promise<Metadata> {
  return gymShareMeta((await params).code, "page");
}

export default function PublicGymPage(props: PageProps<"/g/[code]">) {
  return <Suspense fallback={null}><Gym {...props} /></Suspense>;
}

/** A gym's public page: what you get and what it costs, classes, hours and map, and one clear way in: a free trial. */
async function Gym({ params }: PageProps<"/g/[code]">) {
  const gym = await publicGym((await params).code);
  if (!gym) notFound();
  const { t, euro } = await getI18n();
  const hours = readHours(gym.hours);
  const go = directionsUrl(gym);
  const site = web(gym.website);
  const act = "flex min-h-11 items-center gap-2 rounded-xl border border-zinc-300 px-3 text-sm font-medium dark:border-zinc-700";

  return (
    <PublicShell brand={<BioZeusBrand />} wide>
      <GymTheme gym={{ ...gym, id: null }} />
      <div className="pb-24">
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-700 p-6 text-white sm:p-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {gym.logo_url && <img src={gym.logo_url} alt="" className="mb-4 h-20 w-20 rounded-2xl bg-white object-contain p-1.5" />}
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">{gym.name}</h1>
          {gym.about && <p className="mt-3 max-w-2xl whitespace-pre-line text-white/85 sm:text-lg">{gym.about}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/lead/${gym.code}?src=page`} className="flex min-h-13 items-center rounded-xl bg-white px-6 font-semibold text-emerald-900">{t("Κλείσε δωρεάν δοκιμή")}</Link>
            <Link href={`/login?gym=${gym.code}`} className="flex min-h-13 items-center rounded-xl px-5 font-medium ring-1 ring-white/40">{t("Είμαι ήδη μέλος")}</Link>
          </div>
        </section>

        {gym.packages.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-semibold">{t("Τι παίρνεις και πόσο κοστίζει")}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gym.packages.map((p, i) => (
                <div key={i} className={card}>
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="mt-1 text-3xl font-semibold tabular-nums">{euro(p.price)}</p>
                  <ul className="mt-4 space-y-2 text-sm">{packageFacts(p, t).map((f) => <li key={f} className="flex gap-2"><Icon name="check" strong className="h-5 w-5 shrink-0 text-emerald-600" />{f}</li>)}</ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {gym.classes.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-semibold">{t("Ομαδικά μαθήματα")}</h2>
            <ul className="flex flex-wrap gap-2">
              {gym.classes.map((c) => <li key={c.title} className="rounded-xl bg-white px-4 py-2.5 ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800"><b className="block">{c.title}</b><span className="text-sm text-zinc-500">{c.per_week === 1 ? t("1 φορά την εβδομάδα") : t("{n} φορές την εβδομάδα", { n: c.per_week })}</span></li>)}
            </ul>
          </section>
        )}

        <section className="mt-8 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <div className={`${card} overflow-hidden p-0!`}>
            {gym.lat != null && gym.lng != null && <GymMap places={[{ id: gym.code, name: gym.name, lat: gym.lat, lng: gym.lng, color: gym.color }]} label={t("Χάρτης")} failed={t("Ο χάρτης δεν άνοιξε. Οι οδηγίες διαδρομής δουλεύουν.")} className="h-72" />}
            <div className="p-5">
              <h2 className="text-xl font-semibold">{t("Πού είναι")}</h2>
              {gym.address && <p className="mt-1 text-zinc-600 dark:text-zinc-400">{gym.address}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {go && <a href={go} className={act}><Icon name="route" />{t("Οδηγίες")}</a>}
                {gym.phone && <a href={`tel:${gym.phone.replace(/[^\d+]/g, "")}`} className={act}><Icon name="phone" />{gym.phone}</a>}
                {site && <a href={site} target="_blank" rel="noopener nofollow" className={act}>{t("Ιστοσελίδα")}</a>}
              </div>
            </div>
          </div>
          <div className="space-y-4">
            {hours && <div className={card}><h2 className="text-xl font-semibold">{t("Ωράριο")}</h2><p className="mt-1 mb-3 text-sm"><OpenNow hours={hours} tz={gym.timezone} /></p><HoursList hours={hours} tz={gym.timezone} /></div>}
            {gym.amenities.length > 0 && <div className={card}><h2 className="mb-3 text-xl font-semibold">{t("Τι έχει το γυμναστήριο")}</h2><ul className="space-y-2 text-sm">{gym.amenities.map((a) => <li key={a} className="flex gap-2"><Icon name="check" strong className="h-5 w-5 shrink-0 text-emerald-600" />{t(a)}</li>)}</ul></div>}
          </div>
        </section>

        <section className={`${card} mt-8`}>
          <h2 className="text-xl font-semibold">{t("Με την εφαρμογή του γυμναστηρίου")}</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {[t("Κλείνεις και ακυρώνεις μαθήματα"), t("Βλέπεις τη συνδρομή σου και τι περιλαμβάνει"), t("Ακολουθείς το πρόγραμμα προπόνησής σου"), t("Μπαίνεις με το QR από το κινητό σου")].map((x) => <li key={x} className="flex gap-2"><Icon name="check" strong className="h-5 w-5 shrink-0 text-emerald-600" />{x}</li>)}
          </ul>
          <Link href="/demo" className="mt-4 inline-flex min-h-11 items-center font-medium text-emerald-700 underline dark:text-emerald-400">{t("Δες πώς είναι, χωρίς λογαριασμό")}</Link>
        </section>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden dark:border-zinc-800 dark:bg-zinc-900/95">
        <Link href={`/lead/${gym.code}?src=page`} className="flex min-h-13 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white">{t("Κλείσε δωρεάν δοκιμή")}</Link>
      </div>
    </PublicShell>
  );
}
