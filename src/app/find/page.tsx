import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { getI18n } from "@/lib/i18n/server";
import { gymShareMeta, gymsDirectory } from "@/lib/public-gym";
import { readHours } from "@/lib/hours";
import { OpenNow } from "@/components/hours-list";
import { BioZeusBrand, PublicShell } from "@/components/public/shell";
import { FindGym } from "@/components/public/find-gym";
import { TellMyGym } from "@/components/public/tell-my-gym";

export const generateMetadata = (): Promise<Metadata> => gymShareMeta(null, "join");

export default function FindPage() {
  return <Suspense fallback={null}><Find /></Suspense>;
}

/** Find your gym: every gym that chose to appear, on a map and in a list. */
async function Find() {
  const { t } = await getI18n();
  await io();
  const gyms = await gymsDirectory();
  return (
    <PublicShell brand={<BioZeusBrand />} wide>
      <h1 className="text-2xl font-semibold">{t("Βρες το γυμναστήριό σου")}</h1>
      <p className="mt-1 mb-4 text-zinc-600 dark:text-zinc-400">{t("Δες τιμές, μαθήματα και ωράριο, ή μπες στην εφαρμογή αν είσαι ήδη μέλος.")}</p>
      {gyms.length > 0 ? (
        <FindGym
          gyms={gyms.map((g) => {
            const hours = readHours(g.hours);
            return { code: g.code, name: g.name, logo: g.logo_url, color: g.color, address: g.address, lat: g.lat, lng: g.lng, open: hours ? <OpenNow hours={hours} tz={g.timezone} /> : null };
          })}
          labels={{
            map: t("Χάρτης"), failed: t("Ο χάρτης δεν άνοιξε. Διάλεξε από τη λίστα."), search: t("Όνομα ή περιοχή"), near: t("Κοντά μου"),
            denied: t("Δεν δόθηκε άδεια τοποθεσίας. Ψάξε με όνομα ή περιοχή."), none: t("Δεν βρέθηκε γυμναστήριο με αυτό το όνομα."), km: t("{n} χλμ. μακριά", { n: "{n}" }),
          }}
        />
      ) : <p className="rounded-2xl bg-white p-4 text-sm text-zinc-600 ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800">{t("Κανένα γυμναστήριο δεν έχει μπει ακόμα στον χάρτη. Ζήτησε τον κωδικό από τη ρεσεψιόν.")}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <TellMyGym />
        <Link href="/join" className="flex min-h-14 items-center justify-center rounded-2xl border border-zinc-300 font-medium dark:border-zinc-700">{t("Έχω κωδικό γυμναστηρίου")}</Link>
      </div>
    </PublicShell>
  );
}
