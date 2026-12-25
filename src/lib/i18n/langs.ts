// The list of languages only, without the texts, so the proxy stays small.
export const LANGS = ["el", "en", "de", "fr", "es", "it", "pt", "nl", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "el";
export const LANG_COOKIE = "lang";

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

/** The best supported language for an Accept-Language header (null when none fits). */
export function fromAcceptLanguage(header: string | null | undefined): Lang | null {
  for (const part of (header ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return null;
}
