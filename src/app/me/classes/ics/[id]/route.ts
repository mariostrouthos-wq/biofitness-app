import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMyGym } from "@/lib/gym";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/[\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");

/** A booked class as an .ics file: the phone offers to add it to the calendar (with a reminder 2 hours before). */
export async function GET(_req: Request, { params }: RouteContext<"/me/classes/ics/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  if (!(await getProfile())) return new Response("Unauthorized", { status: 401 });
  const supabase = await createClient();
  const [{ data: c }, gym] = await Promise.all([
    supabase.from("class_sessions").select("id, title, starts_at, duration_min, locations(name, address)").eq("id", id).maybeSingle(),
    getMyGym(),
  ]);
  if (!c) return new Response("Not found", { status: 404 });
  const start = new Date(c.starts_at);
  const end = new Date(start.getTime() + c.duration_min * 60000);
  const loc = c.locations as unknown as { name: string; address: string | null } | null;
  const where = [gym.name, loc?.name !== gym.name ? loc?.name : null, loc?.address ?? gym.address].filter(Boolean).join(", ");
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BioZeus//Classes//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${c.id}@biozeus`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`${c.title} · ${gym.name}`)}`,
    ...(where ? [`LOCATION:${esc(where)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.title)}`, "TRIGGER:-PT2H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return new Response(body, {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `inline; filename="class-${c.id.slice(0, 8)}.ics"` },
  });
}
