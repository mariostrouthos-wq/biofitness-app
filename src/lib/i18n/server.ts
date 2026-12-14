import { cache } from "react";
import { cookies, headers } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, formatters, fromAcceptLanguage, isLang, makeT, type Lang } from "./core";

/**
 * The chosen language (cookie). Without a choice, the store app (user agent "GymApp/") follows the phone's
 * language when we have it; everything else starts in Greek.
 */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(v)) return v;
  const h = await headers();
  if (/GymApp\//.test(h.get("user-agent") ?? "")) return fromAcceptLanguage(h.get("accept-language")) ?? DEFAULT_LANG;
  return DEFAULT_LANG;
});

/** Translation and date/money formatting for the visitor's language (server components and actions). */
export async function getI18n() {
  const lang = await getLang();
  return { lang, t: makeT(lang), ...formatters(lang) };
}
