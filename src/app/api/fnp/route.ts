import { createClient } from "@supabase/supabase-js";

// Fit&NutriPlans (fitnutriplans.pages.dev) reads the member's current program and sends back logged workouts.
// No session here: the member's key (made in /me/account) is checked inside the SQL functions fnp_program / fnp_log.
//   POST {op: "program", token}                       → {member, program, done} or 401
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
  let b: { op?: unknown; token?: unknown; day?: unknown; on?: unknown; items?: unknown };
  try { b = JSON.parse(raw); } catch { return json(req, { error: "bad" }, 400); }
  const token = typeof b.token === "string" ? b.token.slice(0, 200) : "";
  if (token.length < 32) return json(req, { error: "auth" }, 401);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

  if (b.op === "program") {
    const { data, error } = await db.rpc("fnp_program", { p_token: token });
    if (error) return json(req, { error: "server" }, 500);
    if (!data) return json(req, { error: "auth" }, 401);
    return json(req, data);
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
