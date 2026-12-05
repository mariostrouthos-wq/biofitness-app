// The nutrition planner is written in English (Mario's choice); Greek is in el-nutrition.ts.
// Key = the English text; a missing Greek text falls back to English.
import type { Lang } from "./core";
import { elNutrition } from "./el-nutrition";

export type NT = (text: string, vars?: Record<string, string | number | null | undefined>) => string;

export function makeNT(lang: Lang): NT {
  return (text, vars) => {
    let s = lang === "el" ? elNutrition[text] ?? text : text;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v == null ? "" : String(v));
    return s;
  };
}
