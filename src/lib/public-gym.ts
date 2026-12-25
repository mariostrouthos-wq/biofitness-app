import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/app-url";
import { getI18n } from "@/lib/i18n/server";
import { GYM_CODE, gymByCode, normCode } from "@/lib/gym";
import type { PackageInfo } from "@/lib/package-info";

/** What a gym publishes about itself (only when its admin switched the public page on). */
export type PublicGym = {
  code: string; name: string; logo_url: string | null; color: string; address: string | null; phone: string | null; email: string | null; website: string | null;
  lat: number | null; lng: number | null; hours: unknown; about: string | null; amenities: string[]; timezone: string; cancel_hours: number;
  packages: (PackageInfo & { name: string; price: number })[]; classes: { title: string; per_week: number }[];
};
export type DirectoryGym = Pick<PublicGym, "code" | "name" | "logo_url" | "color" | "address" | "hours" | "amenities" | "timezone"> & { lat: number; lng: number };

export async function publicGym(code: string): Promise<PublicGym | null> {
  const c = normCode(code);
  if (!GYM_CODE.test(c)) return null;
  const { data } = await (await createClient()).rpc("gym_public", { p_code: c });
  return (data as PublicGym | null) ?? null;
}

/** Gyms on the public map. Empty before the SQL runs. */
export async function gymsDirectory(): Promise<DirectoryGym[]> {
  const { data } = await (await createClient()).rpc("gyms_directory");
  return ((data ?? []) as DirectoryGym[]).filter((g) => g.lat != null && g.lng != null);
}

/** Title, text and picture shown when a gym's link is shared in a chat or on social media. */
export async function gymShareMeta(code: unknown, text: "join" | "page" | "trial"): Promise<Metadata> {
  const { t, lang } = await getI18n();
  const gym = typeof code === "string" ? await gymByCode(code) : null;
  const name = gym?.name ?? "BioZeus";
  const title = !gym ? t("BioZeus: η εφαρμογή του γυμναστηρίου σου") : text === "trial" ? t("Δωρεάν δοκιμή στο {gym}", { gym: name }) : text === "join" ? t("Η εφαρμογή μελών του {gym}", { gym: name }) : name;
  const description = text === "trial" ? t("Άφησε τα στοιχεία σου και το γυμναστήριο θα σε καλέσει για να κλείσετε ώρα.") : text === "page" ? t("Μαθήματα, τιμές, ωράριο και χάρτης.") : t("Κρατήσεις μαθημάτων, πρόγραμμα προπόνησης, συνδρομή και check-in με το κινητό.");
  const images = [{ url: `${await appUrl()}${gym ? `/og/${gym.code}` : `/share-${lang === "el" ? "el" : "en"}.jpg`}`, width: 1200, height: 630, alt: name }];
  return { title, description, openGraph: { title, description, type: "website", siteName: "BioZeus", images }, twitter: { card: "summary_large_image", title, description, images } };
}
