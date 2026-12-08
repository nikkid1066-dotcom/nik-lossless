import { NextRequest, NextResponse } from "next/server";
import {
  AudioQualityTier,
  resolveLastWaveStream,
  resolveLosslessAddon,
  resolveStreamFallback
} from "@/lib/music";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const id = sp.get("id")?.trim() || "";
  const title = sp.get("title")?.trim() || "";
  const artist = sp.get("artist")?.trim() || "";
  const quality = (sp.get("quality") || "flac24") as AudioQualityTier;
  const addonUrl = sp.get("addonUrl")?.trim() || "";

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  let resolved = null;

  if (addonUrl && title) {
    resolved = await resolveLosslessAddon(addonUrl, title, artist, quality);
  }

  if (!resolved) {
    resolved = await resolveLastWaveStream(id, quality);
  }

  if (!resolved && title) {
    resolved = await resolveStreamFallback(title, artist, quality);
  }

  if (!resolved) {
    return NextResponse.json({ error: "Stream unavailable" }, { status: 404 });
  }

  return NextResponse.json(resolved);
}
