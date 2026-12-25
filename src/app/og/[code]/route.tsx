import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { gymByCode, isLight } from "@/lib/gym";

/** The picture shown when a gym's link is shared (WhatsApp, Facebook, iMessage): its logo, name and colour. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const gym = await gymByCode((await params).code);
  const color = gym && /^#[0-9a-fA-F]{6}$/.test(gym.color) ? gym.color : "#059669";
  const ink = isLight(color) ? "#18181b" : "#ffffff";
  const name = gym?.name ?? "BioZeus";
  // The picture maker cannot draw WebP; other addresses are not fetched from our server
  const logo = gym?.logo_url && /^data:image\/(png|jpeg);base64,/.test(gym.logo_url) ? gym.logo_url : null;
  const font = await readFile(join(process.cwd(), "src/assets/inter-display-bold.otf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: color, color: ink, fontFamily: "Inter" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="" width={150} height={150} style={{ borderRadius: 32, background: "#fff", objectFit: "contain", padding: 12 }} /> : <div style={{ display: "flex" }} />}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: name.length > 22 ? 84 : 124, lineHeight: 1.05, letterSpacing: "-0.02em" }}>{name}</div>
          {gym && <div style={{ display: "flex", marginTop: 28, fontSize: 36, opacity: 0.85 }}>BioZeus</div>}
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: [{ name: "Inter", data: font, weight: 700 }], headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
