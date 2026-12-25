// Opening hours of a gym: {"1": ["06:00","22:00"], …, "7": null}, 1 = Monday, in the gym's own time zone.
export type Hours = Partial<Record<string, [string, string] | null>>;

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Hours from the database, with anything malformed dropped. Null when no day is filled in. */
export function readHours(v: unknown): Hours | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Hours = {};
  for (let d = 1; d <= 7; d++) {
    const x = (v as Record<string, unknown>)[d];
    if (Array.isArray(x) && x.length === 2 && x.every((h) => typeof h === "string" && HM.test(h))) out[d] = [x[0], x[1]];
  }
  return Object.keys(out).length ? out : null;
}

/** Weekday (1 = Monday) and time "HH:MM" now in a time zone. */
export function nowIn(tz: string, at = new Date()) {
  const f = (zone: string) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  let parts;
  try { parts = f(tz); } catch { parts = f("Europe/Nicosia"); }
  const get = (k: string) => parts.find((p) => p.type === k)!.value;
  return { day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1, time: `${get("hour")}:${get("minute")}` };
}

export type OpenState = { open: true; until: string } | { open: false; opens: string; inDays: number } | { open: false; opens: null };

/** Whether the gym is open now, and when that changes. Closing after midnight (e.g. 06:00-01:00) also works. */
export function openState(h: Hours, now: { day: number; time: string }): OpenState {
  const today = h[now.day];
  const before = h[now.day === 1 ? 7 : now.day - 1];
  if (before && before[1] <= before[0] && now.time < before[1]) return { open: true, until: before[1] };
  if (today) {
    const late = today[1] <= today[0]; // closes after midnight (00:00 too)
    if (now.time >= today[0] && (late || now.time < today[1])) return { open: true, until: today[1] };
    if (now.time < today[0]) return { open: false, opens: today[0], inDays: 0 };
  }
  for (let i = 1; i <= 7; i++) {
    const d = h[((now.day - 1 + i) % 7) + 1];
    if (d) return { open: false, opens: d[0], inDays: i };
  }
  return { open: false, opens: null };
}

export const DEFAULT_TZ = "Europe/Nicosia";
/** Time zones to choose from. The runtime's list leaves out some valid names (Europe/Nicosia is one), so those are added. */
export const timeZones = (current?: string | null) => [...new Set([DEFAULT_TZ, ...(current ? [current] : []), ...Intl.supportedValuesOf("timeZone")])].sort();
export const isTimeZone = (tz: string) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } };
