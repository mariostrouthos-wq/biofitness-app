// Program engine: see generate.ts. render() turns its Greek messages into text in the chosen language.
import type { T } from "@/lib/i18n/core";
import type { Msg } from "./types";

export { generate, libraryStress, ENGINE_VERSION, ENGINE_EXERCISES, GOAL_LABEL, LEVEL_LABEL, LEVEL_DB } from "./generate";
export { blockedBy, directMuscles, guardItems, jointLoad, safeSwap, skipsMuscle } from "./safety";
export * from "./profile";
export * from "./pools";
export * from "./weeks";
export * from "./adjust";
export * from "./evidence";
export * from "./records";
export * from "./text";
export type * from "./types";

/** Text of a message. exName gives the display name of an exercise key (name_en). */
export function render(msg: Msg, t: T, exName: (nameEn: string) => string = (n) => n): string {
  const vars: Record<string, string | number> = { ...(msg.v ?? {}) };
  for (const [k, v] of Object.entries(msg.tv ?? {})) vars[k] = t(v);
  for (const [k, v] of Object.entries(msg.ex ?? {})) vars[k] = exName(v);
  for (const [k, v] of Object.entries(msg.exList ?? {})) vars[k] = v.map(exName).join(", ");
  // Two passes: a translated value may itself hold a placeholder (e.g. "{region}").
  return t(t(msg.k, vars), vars);
}
