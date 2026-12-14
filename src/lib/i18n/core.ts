// Language support shared by server and client code.
// UI text is written in Greek in the code and wrapped with t("…"); the Greek text is the key.
// English translations live in en.ts. A missing translation falls back to the Greek text.
// The other European languages (member app) live in more.ts; a missing text there falls back to English.
import { en } from "./en";
import { MORE, PER } from "./more";

export const LANGS = ["el", "en", "de", "fr", "es", "it", "pt", "nl", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "el";
export const LANG_COOKIE = "lang";

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

export type Vars = Record<string, string | number | null | undefined>;
export type T = (text: string | null | undefined, vars?: Vars) => string;

// Error messages that end with a detail from the database, e.g. "Κάτι πήγε στραβά: …".
const PREFIXES = ["Κάτι πήγε στραβά: ", "Δεν στάλθηκε η πρόσκληση: ", "Δεν στάλθηκε ο κωδικός: "];

/** Name of each language in itself, for the language picker. */
export const LANG_NAMES: Record<Lang, string> = {
  el: "Ελληνικά", en: "English", de: "Deutsch", fr: "Français", es: "Español", it: "Italiano", pt: "Português", nl: "Nederlands", pl: "Polski", ru: "Русский",
}; // i18n-ignore

/** Content that exists only in Greek and English (exercise names, library) is shown in English for every other language. */
export const contentLang = (lang: Lang): "el" | "en" => (lang === "el" ? "el" : "en");

/** The best supported language for an Accept-Language header (null when none fits). */
export function fromAcceptLanguage(header: string | null | undefined): Lang | null {
  for (const part of (header ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return null;
}

function lookup(text: string, lang: Lang): string {
  if (lang === "el") return text;
  if (lang !== "en") {
    const per = /^([\d\-–″′ ]+) ανά (πόδι|πλευρά|χέρι)$/.exec(text);
    if (per && PER[lang]) return `${per[1]} ${PER[lang][per[2] as "πόδι"]}`;
    const own = MORE[lang]?.[text];
    if (own !== undefined) return own;
    for (const p of PREFIXES) if (text.startsWith(p) && MORE[lang]?.[p]) return MORE[lang][p] + text.slice(p.length);
    const c = composed(text, MORE[lang] ?? {});
    if (c != null) return c;
  }
  const hit = en[text];
  if (hit !== undefined) return hit;
  for (const p of PREFIXES) if (text.startsWith(p) && en[p]) return en[p] + text.slice(p.length);
  // Doses like "8-12 ανά πόδι" / "30″ ανά πλευρά"
  const per = /^([\d\-–″′ ]+) ανά (πόδι|πλευρά|χέρι)$/.exec(text);
  if (per) return `${per[1]} per ${{ "πόδι": "leg", "πλευρά": "side", "χέρι": "arm" }[per[2]]}`;
  return composed(text, {}) ?? text;
}

const LETTER: Record<string, string> = { "Α": "A", "Β": "B", "Γ": "C", "Δ": "D", "Ε": "E", "ΣΤ": "F" }; // i18n-ignore
/**
 * English for text the program engine composes, e.g. program names "Μυϊκή μάζα · Μέσος · 4 ημέρες"
 * and day titles "Πάνω σώμα Β". Null when a part has no translation.
 */
function composed(text: string, own: Record<string, string>): string | null {
  const get = (k: string) => own[k] ?? en[k];
  const one = (part: string): string | null => {
    if (get(part) !== undefined) return get(part);
    const letter = /^(.+) (Α|Β|Γ|Δ|Ε|ΣΤ)$/.exec(part);
    if (letter && get(letter[1]) !== undefined) return `${get(letter[1])} ${LETTER[letter[2]]}`;
    const count = /^(\d+) (.+)$/.exec(part);
    if (count && get(`{n} ${count[2]}`) !== undefined) return get(`{n} ${count[2]}`).replaceAll("{n}", count[1]);
    return null;
  };
  const parts = text.split(" · ");
  if (parts.length === 1) return one(text);
  const out = parts.map(one);
  return out.every((x) => x != null) ? out.join(" · ") : null;
}

export function makeT(lang: Lang): T {
  return (text, vars) => {
    if (text == null) return "";
    let s = lookup(text, lang);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v == null ? "" : String(v));
    return s;
  };
}

const tz = "Europe/Nicosia";
const LOCALES: Record<Lang, string> = { el: "el-GR", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL", pl: "pl-PL", ru: "ru-RU" };
const locale = (lang: Lang) => LOCALES[lang];

export function formatters(lang: Lang) {
  const loc = locale(lang);
  return {
    locale: loc,
    euro: (n: number | string | null | undefined) =>
      new Intl.NumberFormat(lang === "en" ? "en-IE" : LOCALES[lang], { style: "currency", currency: "EUR" }).format(Number(n ?? 0)),
    date: (d: string | null | undefined) =>
      d ? new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeZone: tz }).format(new Date(d)) : "—",
    dateTime: (d: string | null | undefined) =>
      d ? new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(d)) : "—",
    time: (d: string) => new Intl.DateTimeFormat(loc, { timeStyle: "short", timeZone: tz }).format(new Date(d)),
  };
}

/** Exercise name in the chosen language: the English name when there is one. */
export const exerciseName = (e: { name: string; name_en?: string | null }, lang: Lang) =>
  lang !== "el" && e.name_en ? e.name_en : e.name;
