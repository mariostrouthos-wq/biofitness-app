/** Opens directions in the phone's maps app (Google Maps link: works on every phone and computer). */
export const directionsUrl = (p: { lat?: number | null; lng?: number | null; address?: string | null }) => {
  const to = p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : p.address;
  return to ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}` : null;
};

/** Distance in km between two points on the globe. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** A place typed as "34.68, 33.04" or pasted from a Google Maps / OpenStreetMap address. */
export function parsePlace(text: string): { lat: number; lng: number } | null {
  const s = text.trim();
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(s) ?? /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(s)
    ?? /[?&](?:q|query|destination|ll)=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i.exec(s) ?? /^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/.exec(s);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
