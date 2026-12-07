import { NextRequest, NextResponse } from "next/server";
import { deduplicateTracks, searchJioSaavn, searchMonochrome } from "@/lib/music";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const source = req.nextUrl.searchParams.get("source") || "all";
  if (!q) {
    return NextResponse.json({ tracks: [] });
  }

  const [saavn, monochrome] = await Promise.all([
    source === "monochrome" ? Promise.resolve([]) : searchJioSaavn(q, 15),
    source === "jiosaavn" ? Promise.resolve([]) : searchMonochrome(q, 10)
  ]);

  const tracks = deduplicateTracks([...saavn, ...monochrome]);
  return NextResponse.json({ tracks });
}
