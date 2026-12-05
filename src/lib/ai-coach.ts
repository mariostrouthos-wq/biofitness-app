// The coach's AI assistant: free text ("man, 25, beginner, knee pain 5/10, 4 days…") becomes an engine profile.
// The AI only fills the profile; the engine still chooses every exercise and runs all its safety checks.
// Server only: needs ANTHROPIC_API_KEY (set in Vercel → Settings → Environment Variables).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import {
  CONDITIONS, CONDITION_LABEL, ENGINE_EXERCISES, EQUIPMENT, FOCUS, GOAL_LABEL, GOALS, LEVEL_LABEL, LEVELS, MOVES, MOVE_LABEL, REGIONS, REGION_LABEL,
  sanitizeProfile, type Profile,
} from "@/lib/engine";

const tuple = (xs: readonly string[]) => xs as [string, ...string[]];

const InjurySchema = z.object({
  region: z.enum(tuple(REGIONS)),
  status: z.enum(["active", "chronic", "healed"]),
  pain: z.number().nullable().describe("0-10, null if not said"),
  weeks: z.number().nullable().describe("weeks since it started, null if not said"),
  surgery: z.boolean(),
  moves: z.array(z.enum(tuple(MOVES))).describe("movements that hurt; empty if not said"),
});

const ProfileSchema = z.object({
  goal: z.enum(tuple(GOALS)),
  goal2: z.enum(tuple(GOALS)).nullable(),
  level: z.enum(tuple(LEVELS)).nullable(),
  sex: z.enum(["m", "f"]).nullable(),
  age: z.number().nullable(),
  years_training: z.number().nullable(),
  days: z.number().describe("training days per week, 1-6"),
  minutes: z.number().describe("minutes per session, 20-120"),
  place: z.enum(["gym", "home", "outdoor"]),
  equipment: z.array(z.enum(tuple(Object.keys(EQUIPMENT)))).describe("only for home/outdoor; the gym has everything"),
  injuries: z.array(InjurySchema),
  conditions: z.array(z.enum(tuple(CONDITIONS))),
  sport: z.string().nullable(),
  season: z.enum(["off", "pre", "in"]).nullable(),
  focus: z.array(z.enum(tuple(FOCUS))).describe("max 4 muscle groups to bring up"),
  style: z.enum(["normal", "supersets", "circuit"]),
  weeks: z.number().nullable().describe("program length in weeks, 2-16; null = engine decides"),
  rehab_warmup: z.array(z.enum(tuple(REGIONS))).describe("regions whose rehab exercises always go in the warm-up"),
  progress_pct: z.number().nullable().describe("difficulty increase for the next block, %, 0-30"),
  sleep_hours: z.number().nullable(),
  stress: z.number().nullable().describe("1-5"),
  job: z.enum(["sedentary", "active"]).nullable(),
  never: z.array(z.string()).describe("exercises to avoid, English names"),
  favorites: z.array(z.string()).describe("exercises to include, English names"),
});

const OutSchema = z.object({
  reply: z.string().describe("1-3 short sentences to the coach: what you understood and set"),
  question: z.string().nullable().describe("one question only if something essential is missing or unclear, else null"),
  profile: ProfileSchema,
});

const list = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k} = ${v}`).join("; ");

const SYSTEM = `You help a gym coach set up a training program. The coach writes in free text (usually Greek). You turn it into the profile that a rule-based program engine reads. You do NOT choose exercises: the engine does, with its own safety rules and sources.

Fields:
- goal / goal2: ${list(GOAL_LABEL)}. "general strengthening + knee rehab" → goal fit or health, plus the knee as an injury and rehab_warmup.
- level: ${list(LEVEL_LABEL)}. years_training = years of regular training (beginner ≈ 0).
- injuries: region ${list(REGION_LABEL)}; status active (recent/painful), chronic (long-lasting), healed. pain 0-10. moves = movements that hurt: ${list(MOVE_LABEL)}.
- conditions: ${list(CONDITION_LABEL)}.
- rehab_warmup: regions whose gentle rehab exercises the coach wants in every warm-up.
- weeks: program length if the coach says it. progress_pct: % harder for the next block if the coach says so (e.g. "then +10%").
- focus (Greek muscle names exactly as listed), style (supersets/circuit only if asked), place and equipment (home/outdoor only).
- never / favorites: English exercise names, only if the coach names exercises.

Rules:
- You get the current profile. Change only what the coach's text says or clearly implies; keep everything else as it is.
- Never invent health data. Pain or injury only if written.
- Ask a question only when something essential is missing (e.g. how many days, when nothing in the profile or text says it). Otherwise question = null.
- Reply in the coach's language: {LANG}. Keep it short and plain.`;

export type ChatTurn = { role: "coach" | "ai"; text: string };

/** Returns the new profile, the AI's short reply and an optional question; or an error message (Greek key, translate it). */
export async function aiProfile(current: Profile, turns: ChatTurn[], lang: string):
  Promise<{ profile: Profile; reply: string; question: string | null; unknown: string[] } | { error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { error: "Το AI δεν είναι ενεργό ακόμα: λείπει το ANTHROPIC_API_KEY στο Vercel." };
  const history = turns.slice(-12).map((x) => `${x.role === "coach" ? "Coach" : "You"}: ${x.text.slice(0, 2000)}`).join("\n");
  const known = { ...current };
  delete known.prefs;
  const client = new Anthropic();
  try {
    const res = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: "low", format: betaZodOutputFormat(OutSchema) },
      system: SYSTEM.replace("{LANG}", lang === "en" ? "English" : "Greek"),
      messages: [{ role: "user", content: `Current profile (JSON):\n${JSON.stringify(known)}\n\nConversation:\n${history}` }],
    });
    if (res.stop_reason === "refusal") return { error: "Το AI δεν απάντησε σε αυτό. Γράψτε το αλλιώς ή χρησιμοποιήστε τη φόρμα." };
    const out = res.parsed_output;
    if (!out) return { error: "Το AI δεν απάντησε σωστά. Δοκιμάστε ξανά." };
    // Exercise names must be the engine's own: unknown ones are left out and reported.
    const byLower = new Map(ENGINE_EXERCISES.map((n) => [n.toLowerCase(), n]));
    const unknown: string[] = [];
    const fix = (names: string[]) => names.flatMap((n) => { const k = byLower.get(n.trim().toLowerCase()); if (!k) unknown.push(n); return k ? [k] : []; });
    const profile = sanitizeProfile({
      ...current,
      ...out.profile,
      never: fix(out.profile.never),
      favorites: fix(out.profile.favorites),
      // What the AI cannot know stays as it was.
      prefs: current.prefs, weight_kg: current.weight_kg, height_cm: current.height_cm, block: current.block,
      parq_yes: current.parq_yes, cleared: current.cleared, target_date: current.target_date,
    });
    return { profile, reply: out.reply, question: out.question, unknown };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { error: "Το κλειδί ANTHROPIC_API_KEY δεν είναι σωστό. Ελέγξτε το στο Vercel." };
    if (e instanceof Anthropic.RateLimitError) return { error: "Πολλά αιτήματα στο AI. Δοκιμάστε σε ένα λεπτό." };
    if (e instanceof Anthropic.APIError && e.status === 400 && /credit/i.test(e.message)) return { error: "Δεν υπάρχει υπόλοιπο στον λογαριασμό Anthropic (Billing)." };
    console.error("aiProfile", e);
    return { error: "Το AI δεν απάντησε. Δοκιμάστε ξανά." };
  }
}
