import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** What a gym looks like to its members and staff (name, logo, colour). */
export type Gym = {
  id: string | null;
  code: string;
  name: string;
  logo_url: string | null;
  color: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  // Platform subscription (changed only by the platform owner)
  nutrition_enabled?: boolean;
  require_2fa?: boolean;
  plan_price?: number | string;
  nutrition_price?: number | string;
  paid_until?: string | null;
  is_default?: boolean;
  // CRM rules (set by the gym's admin)
  cancel_hours?: number;
  google_review_url?: string | null;
  auto_billing?: boolean;
  // Members who may have Fit&NutriPlans free, and for how many months (set by the platform)
  fnp_seats?: number;
  fnp_months?: number;
  // Place, hours and public page (missing until their SQL runs)
  lat?: number | null;
  lng?: number | null;
  hours?: unknown;
  about?: string | null;
  amenities?: string[];
  listed?: boolean;
  timezone?: string;
};

/** Whether the gym has the nutrition add-on (BioFitness always; others for +10 €/month). Before the SQL runs: yes. */
export const nutritionOn = (g: Gym) => g.nutrition_enabled !== false;

/** For nutrition pages: a gym without the nutrition add-on goes back to `back`. */
export async function requireNutrition(back: string) {
  if (!nutritionOn(await getMyGym())) redirect(back);
}

/** What the gym pays the platform per month. */
export const monthlyFee = (g: Gym) => Number(g.plan_price ?? 0) + (g.nutrition_enabled ? Number(g.nutrition_price ?? 0) : 0);

/** BioFitness: the first gym, and what everyone sees until the multi-gym SQL has run. */
export const DEFAULT_GYM: Gym = { id: null, code: "biofitness", name: "BioFitness", logo_url: null, color: "#059669" };

/** Cookie with the gym code a visitor picked on the sign-in page (the shared app asks for it first). */
export const GYM_COOKIE = "gym";

export const GYM_CODE = /^[a-z0-9][a-z0-9-]{1,30}$/;
export const normCode = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

/** The signed-in user's gym. */
export const getMyGym = cache(async (): Promise<Gym> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return DEFAULT_GYM;
  const { data: profile, error } = await supabase.from("profiles").select("gym_id").eq("id", user.id).maybeSingle();
  if (error || !profile?.gym_id) return DEFAULT_GYM;
  const { data } = await supabase
    .from("gyms")
    .select("*") // "*": columns added by later SQL are simply missing until it runs
    .eq("id", profile.gym_id)
    .maybeSingle();
  return (data as Gym | null) ?? DEFAULT_GYM;
});

/** A gym by the code members type in (public: only name, logo and colour). Null if there is no such gym. */
export async function gymByCode(code: string): Promise<Gym | null> {
  const c = normCode(code);
  if (!GYM_CODE.test(c)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gym_by_code", { p_code: c });
  if (error) return c === DEFAULT_GYM.code ? DEFAULT_GYM : null; // before the SQL runs only BioFitness exists
  const row = (data as Omit<Gym, "id">[] | null)?.[0];
  return row ? { id: null, ...row } : null;
}

/** The gym a visitor of the sign-in page chose (cookie), if any. */
export async function chosenGym(): Promise<Gym | null> {
  const code = (await cookies()).get(GYM_COOKIE)?.value;
  return code ? gymByCode(code) : null;
}

/** Whether a colour is light enough to need dark text on it. */
export const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};
