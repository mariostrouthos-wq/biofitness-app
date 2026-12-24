/** Fit&NutriPlans, the training and nutrition app that members can connect (see src/app/api/fnp/route.ts). */
export const FNP_URL = process.env.NEXT_PUBLIC_FNP_URL || "https://fitnutriplans.pages.dev";
/** Opens the store app when it is installed (registered by the app from version 1.0.2). */
export const FNP_SCHEME = "fitnutriplans";
export const FNP_PLAY_URL = "https://play.google.com/store/apps/details?id=com.mariostrouthos.fitnutriplans";

/** Version of the text the member agrees to in /me/account. Change it whenever what is shared changes. */
export const FNP_CONSENT = "2026-12-24";

/** What fnp_link_status() returns. `pain`, `trial`: only after the 2026-12-24 SQL. */
export type FnpStatus = { linked: boolean; created_at: string | null; last_used_at: string | null; pain?: boolean; trial?: boolean; trial_ends?: string | null; months?: number };
