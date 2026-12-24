import { createClient } from "@supabase/supabase-js";

// Fit&NutriPlans (fitnutriplans.pages.dev) reads the member's current program and sends back logged workouts.
// No session here: the member's key (made in /me/account) is checked inside the SQL functions fnp_program / fnp_log.
//   POST {op: "claim", code}                          → {token, gym, pain, pro_until} or 404 (one-time code, 15 minutes)
//   POST {op: "program", token}                       → {member, program, done, gym, pain, pro_until} or 401
//   POST {op: "gym", token}                           → {gym, pain, pro_until, member_key} or 401 (asked by the Fit&NutriPlans server for the free trial)
//   POST {op: "unlink", token}                        → {ok}: the key stops working
//   POST {op: "log", token, day, on, items}           → {id} (items: [{id: program_exercise id, pain, sets: [{kg, reps}]}])

const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?fitnutriplans\.pages\.dev$|^(capacitor|ionic):\/\/localhost$|^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") ?? "";
  return ORIGIN.test(o)
    ? { "access-control-allow-origin": o, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" }
    : {};
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(req) } });

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req) });
}

export async function POST(req: Request) {
  if (req.headers.get("origin") && !cors(req)["access-control-allow-origin"]) return json(req, { error: "origin" }, 403);
  const raw = await req.text();
  if (raw.length > 50_000) return json(req, { error: "size" }, 413);
  let b: { op?: unknown; code?: unknown; token?: unknown; day?: unknown; on?: unknown; items?: unknown };
  try { b = JSON.parse(raw); } catch { return json(req, { error: "bad" }, 400); }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  /** What Fit&NutriPlans shows about the gym (nothing before the new SQL runs). */
  const gymOf = async (key: string) => {
    const { data } = await db.rpc("fnp_gym", { p_token: key });
    return data as { gym: string; pain: boolean; pro_until: string | null; member_key: string } | null;
  };
  const shown = (g: Awaited<ReturnType<typeof gymOf>>) => (g ? { gym: g.gym, pain: g.pain, pro_until: g.pro_until } : {});

  if (b.op === "claim") {
    const code = typeof b.code === "string" ? b.code.slice(0, 40) : "";
    const { data, error } = await db.rpc("fnp_link_claim", { p_code: code });
    if (error) return json(req, { error: "server" }, 500);
    if (typeof data !== "string") return json(req, { error: "code" }, 404);
    return json(req, { token: data, ...shown(await gymOf(data)) });
  }

  const token = typeof b.token === "string" ? b.token.slice(0, 200) : "";
  if (token.length < 32) return json(req, { error: "auth" }, 401);
  if (b.op === "gym") {
    const g = await gymOf(token);
    return g ? json(req, g) : json(req, { error: "auth" }, 401);
  }
  if (b.op === "unlink") {
    const { error } = await db.rpc("fnp_unlink", { p_token: token });
    return error ? json(req, { error: "server" }, 500) : json(req, { ok: true });
  }

  if (b.op === "program") {
    const { data, error } = await db.rpc("fnp_program", { p_token: token });
    if (error) return json(req, { error: "server" }, 500);
    if (!data) return json(req, { error: "auth" }, 401);
    const [g] = await Promise.all([gymOf(token), db.rpc("fnp_opened", { p_token: token })]);
    return json(req, { ...data, ...shown(g) });
  }
  if (b.op === "log") {
    const day = typeof b.day === "string" ? b.day : "", on = typeof b.on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.on) ? b.on : "";
    if (!day || !on || !Array.isArray(b.items)) return json(req, { error: "bad" }, 400);
    const { data, error } = await db.rpc("fnp_log", { p_token: token, p_day: day, p_on: on, p_items: b.items.slice(0, 40) });
    if (error) {
      const m = error.message || "";
      return json(req, { error: /bad token/.test(m) ? "auth" : /limit/.test(m) ? "limit" : /bad (day|date)/.test(m) ? "bad" : "server" }, /bad token/.test(m) ? 401 : /limit/.test(m) ? 429 : /bad/.test(m) ? 400 : 500);
    }
    return json(req, { id: data });
  }
  return json(req, { error: "bad" }, 400);
}
