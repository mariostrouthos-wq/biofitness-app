import { service, serviceOn } from "@/lib/pay";
import { icsCalendar, icsHeaders, type CalEvent } from "@/lib/calendar";

type Session = {
  id: string;
  title: string;
  kind: string | null;
  mode: string | null;
  video_url: string | null;
  notes: string | null;
  starts_at: string;
  duration_min: number;
  gym_id: string | null;
  trainer: { full_name: string | null } | null;
  locations: { name: string; address: string | null } | null;
  bookings?: { status: string; members: { full_name: string } | null }[];
};

const SELECT = "id, title, kind, mode, video_url, notes, starts_at, duration_min, gym_id, trainer:profiles(full_name), locations(name, address)";
const DAY = 86400000;

/**
 * Calendar subscription (Google / Apple / Outlook): /cal/<token>.ics
 * A member's token lists their bookings; a trainer's token lists the sessions they lead (with who booked).
 * The token is the only key, so the feed shows nothing more than the calendar entries themselves.
 */
export async function GET(req: Request, { params }: RouteContext<"/cal/[token]">) {
  const token = (await params).token.replace(/\.ics$/i, "");
  if (!/^[0-9a-f]{32}$/.test(token) || !serviceOn()) return new Response("Not found", { status: 404 });
  const db = service();
  const from = new Date(Date.now() - 30 * DAY).toISOString();
  const to = new Date(Date.now() + 180 * DAY).toISOString();

  const gymInfo = async (gymId: string | null) => {
    if (!gymId) return { name: "BioFitness", address: null as string | null };
    const { data } = await db.from("gyms").select("*").eq("id", gymId).maybeSingle();
    return { name: (data?.name as string) ?? "BioFitness", address: (data?.address as string | null) ?? null };
  };
  const where = (s: Session, gym: { name: string; address: string | null }) =>
    s.mode === "online"
      ? `Online${s.video_url ? ` · ${s.video_url}` : ""}`
      : [gym.name, s.locations?.name !== gym.name ? s.locations?.name : null, s.locations?.address ?? gym.address].filter(Boolean).join(", ");

  // Member
  const { data: member } = await db.from("members").select("id, full_name, gym_id").eq("calendar_token", token).maybeSingle();
  if (member) {
    const gym = await gymInfo(member.gym_id);
    const { data: rows } = await db
      .from("bookings")
      .select(`status, class_sessions!inner(${SELECT})`)
      .eq("member_id", member.id)
      .in("status", ["booked", "attended", "waitlisted"])
      .gte("class_sessions.starts_at", from)
      .lte("class_sessions.starts_at", to);
    const events: CalEvent[] = (rows ?? []).map((b) => {
      const s = b.class_sessions as unknown as Session;
      const trainer = s.trainer?.full_name;
      const label = s.kind === "pt" ? `${s.title}${trainer ? ` · ${trainer}` : ""}` : s.title;
      return {
        id: s.id,
        title: `${b.status === "waitlisted" ? "⏳ " : ""}${label} · ${gym.name}`,
        starts_at: s.starts_at,
        duration_min: s.duration_min,
        location: where(s, gym),
        url: s.mode === "online" ? s.video_url : null,
        description: [s.mode === "online" && s.video_url ? s.video_url : null, s.notes].filter(Boolean).join("\n") || null,
      };
    });
    return new Response(icsCalendar(gym.name, events, { alarmMinutes: 120 }), { headers: icsHeaders("calendar.ics") });
  }

  // Trainer / staff
  const { data: staff } = await db.from("profiles").select("id, full_name, role, gym_id").eq("calendar_token", token).maybeSingle();
  if (!staff || staff.role === "client") return new Response("Not found", { status: 404 });
  const gym = await gymInfo(staff.gym_id);
  const all = new URL(req.url).searchParams.get("all") === "1" && staff.role === "admin";
  let q = db
    .from("class_sessions")
    .select(`${SELECT}, bookings(status, members(full_name))`)
    .gte("starts_at", from)
    .lte("starts_at", to)
    .order("starts_at")
    .limit(2000);
  q = all ? (staff.gym_id ? q.eq("gym_id", staff.gym_id) : q) : q.eq("trainer_id", staff.id);
  const { data: sessions } = await q;
  const events: CalEvent[] = ((sessions ?? []) as unknown as Session[]).map((s) => {
    const people = (s.bookings ?? []).filter((b) => b.status === "booked" || b.status === "attended").map((b) => b.members?.full_name).filter(Boolean) as string[];
    const title =
      s.kind === "pt"
        ? `PT · ${people[0] ?? "ελεύθερο"}${people.length > 1 ? ` +${people.length - 1}` : ""}` // i18n-ignore
        : `${s.title} (${people.length})`;
    return {
      id: s.id,
      title: s.mode === "online" ? `💻 ${title}` : title,
      starts_at: s.starts_at,
      duration_min: s.duration_min,
      location: where(s, gym),
      url: s.mode === "online" ? s.video_url : null,
      description: [people.join(", "), s.notes, s.mode === "online" ? s.video_url : null].filter(Boolean).join("\n") || null,
    };
  });
  return new Response(icsCalendar(`${gym.name} · ${staff.full_name || "Πρόγραμμα"}`, events, { alarmMinutes: 30 }), { headers: icsHeaders("calendar.ics") }); // i18n-ignore
}
