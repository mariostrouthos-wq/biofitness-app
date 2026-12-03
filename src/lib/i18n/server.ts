import { cache } from "react";
import { cookies } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, formatters, isLang, makeT, type Lang } from "./core";

export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : DEFAULT_LANG;
});

/** Translation and date/money formatting for the visitor's language (server components and actions). */
export async function getI18n() {
  const lang = await getLang();
  return { lang, t: makeT(lang), ...formatters(lang) };
}
