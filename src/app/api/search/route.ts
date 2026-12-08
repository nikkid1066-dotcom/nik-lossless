import { NextRequest, NextResponse } from "next/server";
import { searchLastWave } from "@/lib/music";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ tracks: [] });
  }

  const tracks = await searchLastWave(q, 15);
  return NextResponse.json({ tracks });
}
