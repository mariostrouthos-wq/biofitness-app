import { headers } from "next/headers";

/** The app's address (e.g. https://biofitness-app.vercel.app), from the current request. */
export async function appUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "biofitness-app.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
