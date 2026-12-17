// Calendar files (.ics) for Google Calendar, Apple Calendar and Outlook.
// A single booking downloads as one event; the subscription link (/cal/<token>) holds every booking
// of a member, or every session of a trainer, and the calendar app refreshes it by itself.

export type CalEvent = {
  id: string;
  title: string;
  starts_at: string;
  duration_min: number;
  location?: string | null;
  description?: string | null;
  url?: string | null;
  cancelled?: boolean;
};

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");

/** Lines longer than 75 bytes must be folded (RFC 5545). */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function icsCalendar(name: string, events: CalEvent[], opts: { alarmMinutes?: number } = {}) {
  const now = stamp(new Date());
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BioZeus//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:Europe/Nicosia", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) {
    const start = new Date(e.starts_at);
    const end = new Date(start.getTime() + e.duration_min * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@biozeus`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(e.title)}`,
      ...(e.cancelled ? ["STATUS:CANCELLED"] : []),
      ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
      ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
      ...(e.url ? [`URL:${esc(e.url)}`] : []),
      ...(opts.alarmMinutes && !e.cancelled
        ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${opts.alarmMinutes}M`, "END:VALARM"]
        : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const icsHeaders = (filename: string) => ({
  "content-type": "text/calendar; charset=utf-8",
  "content-disposition": `inline; filename="${filename}"`,
  "cache-control": "no-store",
});

/** Links for the "add to my calendar" box. Google needs the webcal/https address of the feed. */
export function subscribeLinks(base: string, token: string) {
  const https = `${base.replace(/\/$/, "")}/cal/${token}.ics`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
  };
}
