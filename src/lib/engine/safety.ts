// One place that answers "may this person do this exercise?": how much an exercise loads a joint, which pain or health
// condition leaves it out, which muscles it trains, and what replaces it. generate.ts uses it for the programs it writes;
// guardItems() applies the same rules to any other program (ready-made ones, swaps, "no equipment today").
import {
  CONDITION_AVOID, CONDITION_LABEL, FALLBACK, POOLS, POOL_MUSCLES, REGION_LABEL, STRESS_NAMES, groupStress, stress,
  type Condition, type Pool, type PoolItem, type Region,
} from "./pools";
import type { Injury, LibraryEntry, Msg } from "./types";

// ---------------------------------------------------------------- how much an exercise loads a joint
/** Joint stress of a library variant: its model exercise's, raised by what the name says (jumps, overhead, behind the neck, deep range). */
export function libraryStress(e: LibraryEntry, r: Region): number {
  let s = e.m ? stress(e.m, r) : 0;
  const f = e.f ?? "";
  if (f.includes("J") && (r === "knee" || r === "ankle" || r === "hip")) s = 3;
  if (f.includes("O") && r === "shoulder") s = 3;
  if (f.includes("N") && (r === "shoulder" || r === "neck")) s = Math.max(s, r === "neck" ? 2 : 3);
  if (f.includes("D") && (r === "knee" || r === "hip" || r === "lowback") && s > 0) s = Math.min(s + 1, 3);
  return s;
}

/** Groups and equipment of every hand-picked exercise. */
export const GROUPS_OF = new Map<string, { pools: Pool[]; req: string; lvl: number }>();
for (const [pool, list] of Object.entries(POOLS)) for (const x of list as PoolItem[]) {
  const g = GROUPS_OF.get(x.name) ?? { pools: [], req: x.req.join(" "), lvl: x.lvl };
  g.pools.push(pool as Pool);
  g.lvl = Math.min(g.lvl, x.lvl);
  GROUPS_OF.set(x.name, g);
}
const LISTED = new Set(STRESS_NAMES());

const indexes = new WeakMap<readonly LibraryEntry[], Map<string, LibraryEntry>>();
const NO_LIBRARY: readonly LibraryEntry[] = [];
export function libraryIndex(library: readonly LibraryEntry[] = NO_LIBRARY): Map<string, LibraryEntry> {
  let ix = indexes.get(library);
  if (!ix) indexes.set(library, (ix = new Map(library.filter((e) => !GROUPS_OF.has(e.n)).map((e) => [e.n, e]))));
  return ix;
}

// Exercises that only the ready-made programs use (running, CrossFit, strongman, sport drills) have no entry in the tables,
// so their name decides. Gentle ones (isometrics, stretches, mobility, water) load nothing.
const GENTLE = /isometric|stretch|mobil|arom|pendulum|foam roll|nerve|breathing|\b(quad|glute|hamstring) set|heel (slide|prop)|ankle (pumps|alphabet)|pelvic tilt|chin tuck|pool walking|deep water|joint position|weight shift|rocking|prone (lying|hang|knee|hip)|table slide|pulley|wall slide|cane |scapular retraction|supine|toe yoga|arch doming|ball squeeze|abdominal bracing|marching|bent-knee fall|piriformis|open book|cat-cow|side-lying|straight leg raise|arc quad|terminal knee/i;
const RUN = /\brun\b|\brunning\b|sprint|\bjog|shuttle|agility|carioca|shuffle|[ab]-skip|\bskips?\b|strides/i;
const JUMP = /\bjump|\bhops?\b|\bbound\b|rebounding|double under|plyo(?! ball)/i;
const OLY = /\bclean\b|\bsnatch\b|\bjerk\b|thruster|man maker/i;
const NAME_LOAD: [RegExp, Partial<Record<Region, number>>][] = [
  [RUN, { knee: 3, ankle: 3, hip: 2, lowback: 1 }],
  [/walk\/jog/i, { knee: 2, ankle: 2, hip: 1 }],
  [JUMP, { knee: 3, ankle: 3, hip: 3, lowback: 1 }],
  [OLY, { knee: 2, hip: 2, lowback: 3, shoulder: 3, wrist: 3, elbow: 2, neck: 2 }],
  [/deadlift|rack pull|atlas|tire flip|keg|sandbag|log lift|good morning/i, { lowback: 3, hip: 2, wrist: 2, elbow: 1 }],
  [/pistol|decline squat|overhead squat|wall ball|slide board/i, { knee: 3, hip: 2, ankle: 2 }],
  [/squat|lunge|leg press|step-(down|over)|step over/i, { knee: 2, hip: 2, ankle: 1 }],
  [/mini squat|squat \(partial\)|ball wall squat|lateral step-up/i, { knee: 1, hip: 1, ankle: 1 }],
  [/sled|yoke|carry/i, { knee: 1, ankle: 1, lowback: 2, wrist: 2, elbow: 1 }],
  [/cycling|\bbike\b|treadmill walk|retro|brisk walking|slide|star excursion|wobble|bosu/i, { knee: 1, ankle: 1 }],
  [/swimming|boxing|ergometer|ski erg/i, { shoulder: 2, elbow: 1, wrist: 1 }],
  [/handstand|muscle up|ring dips|\bdips?\b|rope climb|overhead|push press|shoulder press|throw|hitting|sledgehammer|halo|windmill|dislocates|wall climb|alternating kettlebell press/i, { shoulder: 3, elbow: 2, wrist: 2, neck: 2 }],
  [/pull[- ]?ups?|chin[- ]?ups?|hang(ing|board)?\b|lever/i, { shoulder: 2, elbow: 2, wrist: 2 }],
  [/push[- ]?ups?|bench press|floor press|pin presses|\brow\b|fallout|chest pass|l-sit|downward dog|seated press-up/i, { shoulder: 2, elbow: 2, wrist: 2 }],
  [/push[- ]?ups?|downward dog|handstand/i, { wrist: 3 }],
  [/(front|lateral) raise|flyes?\b/i, { shoulder: 2, wrist: 1, elbow: 1 }],
  [/^(?!.*(hamstring|leg|mcgill)).*curl|skull crusher|triceps|plate pinch|grip/i, { elbow: 2, wrist: 2, shoulder: 1 }],
  [/skull crusher|ring dips|\bdips?\b/i, { elbow: 3 }],
  [/sit-?ups?\b|flutter|crunch|hanging pike|swings?\b|bent over|renegade|hyperextension|windmill|sledgehammer/i, { lowback: 2 }],
  [/sit-?ups?\b|flutter|crunch/i, { neck: 2 }],
  [/calf raise/i, { ankle: 2 }],
];
function nameLoad(name: string, r: Region): number {
  if (GENTLE.test(name)) return 0;
  let s = 0;
  for (const [re, v] of NAME_LOAD) if (v[r] && re.test(name)) s = Math.max(s, v[r]!);
  // "Mini Squat", "Single-leg Squat (partial)": the small range wins over the general squat rule.
  if (/mini squat|\(partial\)|ball wall squat/i.test(name)) s = Math.min(s, 1);
  return s;
}

/** Joint stress of any exercise, 0-3: the tables, the group's least stress, the model exercise's for a library variant, or the name. */
export function jointLoad(name: string, r: Region, library?: readonly LibraryEntry[]): number {
  const own = GROUPS_OF.get(name), e = own ? undefined : libraryIndex(library).get(name);
  if (own) return Math.max(stress(name, r), groupStress(own.pools, own.req, r));
  if (e) return Math.max(libraryStress(e, r), stress(name, r), groupStress(e.p, e.r, r));
  return LISTED.has(name) ? stress(name, r) : nameLoad(name, r);
}

// ---------------------------------------------------------------- the rules
/** Joint stress from which an exercise is left out. A chronic problem counts its pain too: 7+/10 is handled like an active injury.
    When the person said which movements hurt and the pain is mild, generate.ts leaves those out itself, so the rest may stay up to 2. */
export const injuryLimit = (i: Pick<Injury, "status" | "pain" | "moves">): number =>
  ((i.pain ?? 0) >= 7 ? 1 : i.status !== "active" ? 3 : i.moves?.length && i.pain != null && i.pain <= 3 ? 3 : 2);
/** Pain the person has measured as mild (0-3/10): the only case where they may put an exercise back themselves. */
export const isMild = (i: Pick<Injury, "pain">): boolean => i.pain != null && i.pain <= 3;
/** Flags of a library name that a condition leaves out (J impact, S lying on the back, F spinal flexion). */
export const FLAG_AVOID: Partial<Record<Condition, string>> = { pregnancy: "JSF", postpartum: "J", heart: "J", osteoporosis: "JF" };

export type Person = { injuries?: Injury[]; conditions?: Condition[]; avoid_muscles?: string[] };
export type Block = { region?: Region; condition?: Condition; load: number; mild: boolean };

/** Why this person should not do an exercise for a health reason, or null. The strictest reason wins. */
export function blockedBy(name: string, p: Person, library?: readonly LibraryEntry[]): Block | null {
  let hit: Block | null = null;
  for (const i of p.injuries ?? []) {
    if (i.status === "healed" && !i.surgery) continue;
    const load = jointLoad(name, i.region, library);
    if (load < injuryLimit(i)) continue;
    const mild = isMild(i);
    if (!hit || (hit.mild && !mild) || (hit.mild === mild && load > hit.load)) hit = { region: i.region, load, mild };
  }
  if (hit && !hit.mild) return hit;
  const e = GROUPS_OF.has(name) ? undefined : libraryIndex(library).get(name);
  const known = !!e || GROUPS_OF.has(name) || LISTED.has(name);
  for (const c of p.conditions ?? []) {
    const list = CONDITION_AVOID[c] ?? [], flags = FLAG_AVOID[c] ?? "";
    if (list.includes(name) || (e?.m && list.includes(e.m)) || [...flags].some((f) => e?.f?.includes(f))
      || (!known && flags.includes("J") && !GENTLE.test(name) && (JUMP.test(name) || OLY.test(name) || /sprint/i.test(name)))) return { condition: c, load: 3, mild: false };
  }
  return hit;
}
export const blockLabel = (b: Block): string => (b.region ? REGION_LABEL[b.region] : CONDITION_LABEL[b.condition!]);

// ---------------------------------------------------------------- muscles the person chose to leave out
/** Groups whose first muscle in POOL_MUSCLES does not say all they train directly. */
const ALSO_TRAINS: Partial<Record<Pool, string[]>> = {
  olympic: ["Τετρακέφαλοι", "Οπίσθιοι μηριαίοι", "Γλουτοί"], coreAntiRot: ["Κοιλιακοί"], rotation: ["Κοιλιακοί"], carry: ["Κοιλιακοί"], jumpH: ["Τετρακέφαλοι", "Γλουτοί"], jumpV: ["Τετρακέφαλοι", "Γλουτοί"],
};
const NAME_MUSCLE: [RegExp, string][] = [
  [/push[- ]?ups?|bench press|floor press|pin presses|chest pass|\bdips?\b|flyes?\b/i, "Στήθος"],
  [/shoulder press|kettlebell press|push press|handstand|(front|lateral) raise|\bjerk\b|thruster|log lift|wall ball|halo/i, "Ώμοι"],
  [/\brow\b|pull[- ]?ups?|muscle up|rope climb|lever|rack pull/i, "Πλάτη"],
  [/^(?!.*(hamstring|leg|mcgill|wrist)).*curl/i, "Δικέφαλα"],
  [/triceps|skull crusher/i, "Τρικέφαλα"],
  [/squat|lunge|leg press|step-(down|over|up)|thruster|wall ball/i, "Τετρακέφαλοι"],
  [/deadlift|hamstring curl|rack pull/i, "Οπίσθιοι μηριαίοι"],
  [/glute|hip (abduction|extension|hike)|bridge|hyperextension/i, "Γλουτοί"],
  [/calf raise/i, "Γάμπες"],
  [/sit-?ups?\b|flutter|crunch|curl-up|l-sit|fallout|plank|hanging pike/i, "Κοιλιακοί"],
];
/** Muscles an exercise trains directly (the main muscle of each of its groups). Muscles that only help do not count. */
export function directMuscles(name: string, library?: readonly LibraryEntry[]): string[] {
  const pools = GROUPS_OF.get(name)?.pools ?? (libraryIndex(library).get(name)?.p as Pool[] | undefined);
  if (pools) return [...new Set(pools.flatMap((x) => [POOL_MUSCLES[x]?.[0], ...(ALSO_TRAINS[x] ?? [])]).filter((x): x is string => !!x))];
  if (LISTED.has(name) || GENTLE.test(name)) return [];
  return [...new Set(NAME_MUSCLE.filter(([re]) => re.test(name)).map(([, mu]) => mu))];
}
export const skipsMuscle = (name: string, avoid: readonly string[] | undefined, library?: readonly LibraryEntry[]): string | null =>
  (avoid?.length ? directMuscles(name, library).find((x) => avoid.includes(x)) ?? null : null);

// ---------------------------------------------------------------- what replaces an exercise
export type SwapContext = Person & {
  library?: readonly LibraryEntry[];
  /** Equipment tokens the person has. Leave out for everything. */
  tokens?: Iterable<string>;
  /** Exercises already in the day, and ones the person never wants. */
  have?: Iterable<string>;
  never?: Iterable<string>;
};
const CARDIO = ["Stationary Bike", "Elliptical", "Rowing Machine", "Swimming", "Brisk Walking", "Marching in Place"];
const CARDIO_NEEDS: Record<string, string> = { "Stationary Bike": "CARDIO", Elliptical: "CARDIO", "Rowing Machine": "CARDIO", Swimming: "POOL" };
const IS_CARDIO = /\bbike\b|cycling|walk(ing)?\b(?!.*lunge)|swimming|elliptical|rowing machine|ski erg|ergometer|stair climber|boxing|treadmill|jump rope|jumping jacks|high knees|battle rope/i;
export const isCardio = (name: string): boolean => (RUN.test(name) || IS_CARDIO.test(name)) && !GROUPS_OF.has(name) && !/farmer|carry|yoke|lunge|wall walk/i.test(name);
const DRILLS = ["Leg Swings", "Arm Circles", "Cat-Cow", "Marching in Place"];
const MUSCLE_POOL: Record<string, Pool> = {
  "Στήθος": "hpushB", "Ώμοι": "vpush", "Πλάτη": "hpull", "Δικέφαλα": "biceps", "Τρικέφαλα": "triceps", "Τετρακέφαλοι": "squatB", "Οπίσθιοι μηριαίοι": "hingeB", "Γλουτοί": "glute", "Γάμπες": "calf", "Κοιλιακοί": "coreAntiExt",
};

/** The closest exercise this person may do instead: same movement first, then the nearest one. null = nothing fits. */
export function safeSwap(name: string, c: SwapContext, role?: string): string | null {
  const have = new Set(c.have ?? []), never = new Set([...(c.never ?? [])].map((x) => x.toLowerCase())), tokens = c.tokens ? new Set(["BW", ...c.tokens]) : null;
  const ok = (n: string) => n !== name && !have.has(n) && !never.has(n.toLowerCase()) && !blockedBy(n, c, c.library) && !skipsMuscle(n, c.avoid_muscles, c.library);
  const fits = (req: string) => !tokens || req.split(" ").every((t) => t.split("|").some((x) => tokens.has(x)));
  if (role === "warm" || role === "cool") return (isCardio(name) ? CARDIO.filter((n) => n !== "Swimming" && (!tokens || !CARDIO_NEEDS[n] || tokens.has(CARDIO_NEEDS[n]))) : DRILLS).find(ok) ?? null;
  if (isCardio(name)) return CARDIO.find((n) => (!tokens ? n !== "Swimming" : !CARDIO_NEEDS[n] || tokens.has(CARDIO_NEEDS[n])) && ok(n)) ?? null;
  const e = libraryIndex(c.library).get(name);
  const mine = GROUPS_OF.get(name)?.pools ?? (e?.p as Pool[] | undefined)
    ?? (JUMP.test(name) ? (["jumpV"] as Pool[]) : directMuscles(name, c.library).map((x) => MUSCLE_POOL[x]).filter(Boolean));
  const lvl = Math.max(GROUPS_OF.get(name)?.lvl ?? e?.l ?? 1, 1);
  const seen = new Set<Pool>();
  let wave = mine.filter((x) => x in POOLS);
  for (let depth = 0; depth < 3 && wave.length; depth++) {
    const found: { n: string; s: number }[] = [];
    for (const pool of wave) {
      seen.add(pool);
      (POOLS[pool] as PoolItem[]).forEach((x, i) => {
        if (x.lvl > lvl || !fits(x.req.join(" ")) || !ok(x.name)) return;
        const load = Math.max(0, ...(c.injuries ?? []).filter((j) => j.status !== "healed").map((j) => jointLoad(x.name, j.region, c.library)));
        found.push({ n: x.name, s: load * 6 + i });
      });
    }
    if (found.length) return found.sort((a, b) => a.s - b.s)[0].n;
    wave = [...new Set(wave.flatMap((x) => FALLBACK[x] ?? []))].filter((x) => !seen.has(x));
  }
  return null;
}

// ---------------------------------------------------------------- the same rules for any list of exercises
export type GuardItem = {
  ex: string; role?: string; sets?: number | null; reps?: string | null; duration?: string | null; distance?: string | null; load?: string | null; tempo?: string | null;
  orig?: string; why?: Msg | null; rh?: unknown; pg?: Guarded; opt?: string;
};
/** What happened to an item: the exercise it replaced, for which area or condition, and whether the person may put it back. */
export type Guarded = { from: string; region?: Region; condition?: Condition; mild: boolean };
export type GuardResult<T> = {
  items: T[];
  /** Left out for a health reason, with nothing safe to replace them. */
  out: Guarded[];
  /** Left out because the person chose to skip the muscle: offered as extras. opt = the muscle. */
  optional: T[];
  /** Exercises that train the body (no warm-up, cool-down or rehab), and how many of them had a health reason against them. */
  total: number; hit: number;
};
const HOLDS = /^(Plank|Knee Plank|Side Plank|Wall Sit|Copenhagen Plank|Hollow Hold|Bear Crawl|Single-leg Stand)$/;
/** "400 m" or "5 km" of running → about the same time on another machine. */
function sameTime(distance: string): string {
  const x = distance.replace(/(\d)\.(\d{3})\b/g, "$1$2").match(/(\d+(?:[.,]\d+)?)\s*(km|χλμ|χιλ|m|μ)/i);
  if (!x) return "10′";
  const meters = parseFloat(x[1].replace(",", ".")) * (/^(km|χλμ|χιλ)/i.test(x[2]) ? 1000 : 1), secs = meters * 0.36;
  return secs < 120 ? `${Math.max(20, Math.round(secs / 10) * 10)}″` : `${Math.round(secs / 60)}′`;
}

/**
 * Applies the person's pain, conditions and skipped muscles to one day of any program.
 * Health: replaced by the closest safe exercise, or left out. Choice: moved to the optional ones. Rehab items (rh) stay.
 * c.allow = exercises the person put back (works only while the pain is mild), c.keep = optional exercises they added.
 */
export function guardItems<T extends GuardItem>(items: readonly T[], c: SwapContext & { allow?: Iterable<string>; keep?: Iterable<string> }): GuardResult<T> {
  const allow = new Set(c.allow ?? []), keep = new Set(c.keep ?? []), have = new Set(items.map((x) => x.ex));
  const r: GuardResult<T> = { items: [], out: [], optional: [], total: 0, hit: 0 };
  for (const x of items) {
    const side = x.role === "warm" || x.role === "cool";
    if (x.rh) { r.items.push(x); continue; }
    if (!side) r.total++;
    const muscle = side || keep.has(x.ex) ? null : skipsMuscle(x.ex, c.avoid_muscles, c.library);
    const b = blockedBy(x.ex, c, c.library);
    if (muscle) { if (!b) r.optional.push({ ...x, opt: muscle }); continue; }
    if (!b || (b.mild && allow.has(x.ex))) { r.items.push(x); continue; }
    if (!side) r.hit++;
    const pg: Guarded = { from: x.ex, mild: b.mild, ...(b.region ? { region: b.region } : { condition: b.condition }) };
    const alt = safeSwap(x.ex, { ...c, have }, x.role);
    if (!alt) { if (!side) r.out.push(pg); continue; }
    have.add(alt);
    const y: T = { ...x, orig: x.orig ?? x.ex, ex: alt, pg, why: { k: "{new} αντί για {old} ({reason})", ex: { new: alt, old: x.ex }, tv: { reason: blockLabel(b) } } };
    if (y.load) y.load = "RPE 5-6"; // the written weight was for another exercise
    if (y.tempo) y.tempo = null;
    if (isCardio(alt)) {
      if (y.distance) y.duration = sameTime(y.distance);
      else if (y.reps && /\d\s*(km|m|χλμ|χιλ|μ)(?![α-ωά-ώa-z])/i.test(y.reps)) { y.duration = sameTime(y.reps); y.reps = null; }
      else if (!y.duration) { y.duration = side ? "3′" : "30″"; y.reps = null; }
      y.distance = null;
    } else if (HOLDS.test(alt)) { if (!y.duration) y.duration = "20-30″"; y.reps = null; y.distance = null; }
    else if (!y.reps) { y.reps = "10-12"; y.duration = null; y.distance = null; }
    r.items.push(y);
  }
  return r;
}
