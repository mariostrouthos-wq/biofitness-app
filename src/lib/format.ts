const tz = "Europe/Nicosia";

export const euro = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(Number(n ?? 0));

export const date = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("el-GR", { dateStyle: "medium", timeZone: tz }).format(new Date(d)) : "—";

export const dateTime = (d: string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("el-GR", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(d))
    : "—";

/** YYYY-MM-DD in Cyprus time */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

export const addDays = (iso: string, days: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  const s = typeof v === "string" ? v.trim() : "";
  return s === "" ? null : s;
};

export const num = (fd: FormData, key: string) => {
  const s = str(fd, key);
  if (s === null) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Converts a Cyprus local date + time (e.g. "2026-12-03", "18:30") to an ISO UTC timestamp. */
export function cyprusToIso(day: string, time: string) {
  const guess = new Date(`${day}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const offset = shown - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}

/** Start of a Cyprus local day as ISO UTC. */
export const dayStartIso = (day: string) => cyprusToIso(day, "00:00");

export const time = (d: string) =>
  new Intl.DateTimeFormat("el-GR", { timeStyle: "short", timeZone: tz }).format(new Date(d));
