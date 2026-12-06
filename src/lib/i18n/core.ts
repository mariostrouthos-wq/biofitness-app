// Language support shared by server and client code.
// UI text is written in Greek in the code and wrapped with t("…"); the Greek text is the key.
// English translations live in en.ts. A missing translation falls back to the Greek text.
import { en } from "./en";

export const LANGS = ["el", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "el";
export const LANG_COOKIE = "lang";

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

export type Vars = Record<string, string | number | null | undefined>;
export type T = (text: string | null | undefined, vars?: Vars) => string;

// Error messages that end with a detail from the database, e.g. "Κάτι πήγε στραβά: …".
const PREFIXES = ["Κάτι πήγε στραβά: ", "Δεν στάλθηκε η πρόσκληση: ", "Δεν στάλθηκε ο κωδικός: "];

function lookup(text: string, lang: Lang) {
  if (lang === "el") return text;
  const hit = en[text];
  if (hit !== undefined) return hit;
  for (const p of PREFIXES) if (text.startsWith(p) && en[p]) return en[p] + text.slice(p.length);
  // Doses like "8-12 ανά πόδι" / "30″ ανά πλευρά"
  const per = /^([\d\-–″′ ]+) ανά (πόδι|πλευρά|χέρι)$/.exec(text);
  if (per) return `${per[1]} per ${{ "πόδι": "leg", "πλευρά": "side", "χέρι": "arm" }[per[2]]}`;
  return composed(text) ?? text;
}

const LETTER: Record<string, string> = { "Α": "A", "Β": "B", "Γ": "C", "Δ": "D", "Ε": "E", "ΣΤ": "F" }; // i18n-ignore
/**
 * English for text the program engine composes, e.g. program names "Μυϊκή μάζα · Μέσος · 4 ημέρες"
 * and day titles "Πάνω σώμα Β". Null when a part has no translation.
 */
function composed(text: string): string | null {
  const one = (part: string): string | null => {
    if (en[part] !== undefined) return en[part];
    const letter = /^(.+) (Α|Β|Γ|Δ|Ε|ΣΤ)$/.exec(part);
    if (letter && en[letter[1]] !== undefined) return `${en[letter[1]]} ${LETTER[letter[2]]}`;
    const count = /^(\d+) (.+)$/.exec(part);
    if (count && en[`{n} ${count[2]}`] !== undefined) return en[`{n} ${count[2]}`].replaceAll("{n}", count[1]);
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
const locale = (lang: Lang) => (lang === "en" ? "en-GB" : "el-GR");

export function formatters(lang: Lang) {
  const loc = locale(lang);
  return {
    locale: loc,
    euro: (n: number | string | null | undefined) =>
      new Intl.NumberFormat(lang === "en" ? "en-IE" : "el-GR", { style: "currency", currency: "EUR" }).format(Number(n ?? 0)),
    date: (d: string | null | undefined) =>
      d ? new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeZone: tz }).format(new Date(d)) : "—",
    dateTime: (d: string | null | undefined) =>
      d ? new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(d)) : "—",
    time: (d: string) => new Intl.DateTimeFormat(loc, { timeStyle: "short", timeZone: tz }).format(new Date(d)),
  };
}

/** Exercise name in the chosen language: the English name when there is one. */
export const exerciseName = (e: { name: string; name_en?: string | null }, lang: Lang) =>
  lang === "en" && e.name_en ? e.name_en : e.name;
