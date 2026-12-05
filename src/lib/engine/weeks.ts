// Week-by-week plan: turns the engine's one-week template into every week of the program,
// following the progression model the engine chose (see the "progression" messages in generate.ts).
import type { Day, Item, Model, Msg, Result, Role } from "./types";

export type Phase = "intro" | "base" | "acc" | "int" | "deload";
export type Week = { week: number; phase: Phase; days: Day[] };

export const PHASE_LABEL: Record<Phase, string> = {
  intro: "Εκμάθηση τεχνικής",
  base: "Πρόοδος",
  acc: "Συσσώρευση (όγκος)",
  int: "Ένταση",
  deload: "Αποφόρτιση",
};

const TRAINED: Role[] = ["power", "plyo", "main", "sec", "acc", "iso", "core", "bal", "cond"];
const HEAVY: Role[] = ["main", "sec"];

/** The phase of a week. weeks = length of the program. */
export function phaseOf(model: Model, week: number, weeks: number): Phase {
  if (model === "block") {
    const a = Math.max(Math.round(weeks * 0.5), 2);
    if (week === weeks) return "deload";
    return week <= a ? "acc" : "int";
  }
  const every = model === "gentle" ? 4 : model === "dup" ? 5 : 6;
  if (week % every === 0) return "deload";
  if ((model === "gentle" || model === "linear") && week <= 2) return "intro";
  return "base";
}

/** "8-12 ανά πόδι" → lower or upper half of the range ("8-10 ανά πόδι" / "10-12 ανά πόδι"). Other reps stay as they are. */
export function halfRange(reps: string | null, half: "low" | "high"): string | null {
  const m = reps?.match(/^(\d+)-(\d+)(.*)$/);
  if (!m) return reps;
  const lo = +m[1], hi = +m[2];
  if (hi - lo < 2) return reps;
  const mid = Math.round((lo + hi) / 2);
  return half === "low" ? `${lo}-${mid}${m[3]}` : `${mid}-${hi}${m[3]}`;
}

/** The base title of a day (without its letter A, B, C...), to tell repeated days apart. */
const baseTitle = (t: string) => t.replace(/ (Α|Β|Γ|Δ|Ε|ΣΤ)$/, "");

const DELOAD_NOTE = "Εβδομάδα αποφόρτισης: λιγότερα σετ, ίδια τεχνική, χωρίς κούραση.";

function weekDays(r: Result, model: Model, phase: Phase, week = 1): Day[] {
  // Accessory exercises change every 4 weeks (in programs of 8+ weeks); the main lifts stay, so progress shows.
  const block = r.weeks >= 8 ? Math.floor((week - 1) / 4) : 0;
  const seen = new Map<string, number>();
  return r.days.map((d) => {
    const key = baseTitle(d.title);
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    let noted = false;
    const items = d.items.map((x): Item => {
      const y = { ...x };
      if (block > 0 && x.alt?.length) { y.ex = x.alt[(block - 1) % x.alt.length]; y.why = null; }
      const trained = TRAINED.includes(x.role);
      if (phase === "deload" && trained && y.sets) {
        // Gentle and linear: 1 set less. DUP and block: about −40% volume.
        y.sets = model === "gentle" || model === "linear" ? Math.max(y.sets - 1, 1) : Math.max(Math.round(y.sets * 0.6), 1);
        if (!noted) { y.note = y.note ? `${DELOAD_NOTE} ${y.note}` : DELOAD_NOTE; noted = true; }
      }
      if (!HEAVY.includes(x.role)) return y;
      if (phase === "intro" && y.load?.startsWith("RIR")) y.load = "RIR 3-4";
      if (phase === "acc" && y.load?.startsWith("RIR")) y.load = "RIR 2-3";
      if (phase === "int") {
        if (y.sets && y.sets > 2) y.sets -= 1;
        y.reps = halfRange(y.reps, "low");
        if (y.load?.startsWith("RIR")) y.load = "RIR 1-2";
      }
      // DUP: the first day of each kind in the week is heavy, the next light, and so on.
      if (model === "dup" && phase !== "deload") y.reps = halfRange(y.reps, n % 2 === 0 ? "low" : "high");
      return y;
    });
    return { ...d, items };
  });
}

/** Every week of the program. Results saved before the model existed get the linear model. */
export function expandWeeks(r: Result): Week[] {
  const model = r.model ?? "linear";
  return Array.from({ length: r.weeks }, (_, i) => {
    const phase = phaseOf(model, i + 1, r.weeks);
    return { week: i + 1, phase, days: weekDays(r, model, phase, i + 1) };
  });
}

/** Short list of the phases (weeks 1-2: technique, ...), for the preview. */
export function phaseSummary(r: Result): Msg[] {
  const model = r.model ?? "linear";
  const out: Msg[] = [];
  let start = 1;
  for (let w = 1; w <= r.weeks; w++) {
    const ph = phaseOf(model, w, r.weeks);
    if (w < r.weeks && phaseOf(model, w + 1, r.weeks) === ph) continue;
    out.push(start === w
      ? { k: "Εβδ. {from}: {phase}", v: { from: start }, tv: { phase: PHASE_LABEL[ph] } }
      : { k: "Εβδ. {from}-{to}: {phase}", v: { from: start, to: w }, tv: { phase: PHASE_LABEL[ph] } });
    start = w + 1;
  }
  return out;
}
