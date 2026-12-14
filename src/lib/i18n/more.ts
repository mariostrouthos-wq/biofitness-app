// i18n-ignore-file
// Member app texts for the other main European languages. Key = Greek text.
// A text missing here falls back to English (see core.ts).
import { de } from "./more/de";
import { es } from "./more/es";
import { fr } from "./more/fr";
import { it } from "./more/it";
import { nl } from "./more/nl";
import { pl } from "./more/pl";
import { pt } from "./more/pt";
import { ru } from "./more/ru";

export const MORE: Record<string, Record<string, string>> = { de, fr, es, it, pt, nl, pl, ru };

type Limb = "πόδι" | "πλευρά" | "χέρι";
export const PER: Record<string, Record<Limb, string>> = {
  de: { πόδι: "pro Bein", πλευρά: "pro Seite", χέρι: "pro Arm" },
  fr: { πόδι: "par jambe", πλευρά: "par côté", χέρι: "par bras" },
  es: { πόδι: "por pierna", πλευρά: "por lado", χέρι: "por brazo" },
  it: { πόδι: "per gamba", πλευρά: "per lato", χέρι: "per braccio" },
  pt: { πόδι: "por perna", πλευρά: "por lado", χέρι: "por braço" },
  nl: { πόδι: "per been", πλευρά: "per kant", χέρι: "per arm" },
  pl: { πόδι: "na nogę", πλευρά: "na stronę", χέρι: "na rękę" },
  ru: { πόδι: "на ногу", πλευρά: "на сторону", χέρι: "на руку" },
};
