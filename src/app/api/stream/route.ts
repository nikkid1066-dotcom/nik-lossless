import { NextRequest, NextResponse } from "next/server";
import { AudioQualityTier, resolveLastWaveStream, resolveStreamFallback } from "@/lib/music";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const id = sp.get("id")?.trim() || "";
  const title = sp.get("title")?.trim() || "";
  const artist = sp.get("artist")?.trim() || "";
  const quality = (sp.get("quality") || "flac24") as AudioQualityTier;

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  let resolved = await resolveLastWaveStream(id, quality);
  if (!resolved && title) {
    resolved = await resolveStreamFallback(title, artist, quality);
  }

  if (!resolved) {
    return NextResponse.json({ error: "Stream unavailable" }, { status: 404 });
  }

  return NextResponse.json(resolved);
}
