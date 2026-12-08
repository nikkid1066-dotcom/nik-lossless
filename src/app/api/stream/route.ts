import { NextRequest, NextResponse } from "next/server";
import { AudioQualityTier, resolveLastWaveStream } from "@/lib/music";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const id = sp.get("id")?.trim() || "";
  const quality = (sp.get("quality") || "max") as AudioQualityTier;

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  const resolved = await resolveLastWaveStream(id, quality);
  if (!resolved) {
    return NextResponse.json({ error: "Stream unavailable" }, { status: 404 });
  }

  return NextResponse.json(resolved);
}
