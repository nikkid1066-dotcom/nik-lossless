import { NextRequest, NextResponse } from "next/server";
import { resolveJioSaavnStream, resolveMonochromeStream, searchJioSaavn } from "@/lib/music";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")?.trim() || "";
  const title = req.nextUrl.searchParams.get("title")?.trim() || "";
  const artist = req.nextUrl.searchParams.get("artist")?.trim() || "";

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  let streamUrl: string | null = null;

  if (id.startsWith("mc:")) {
    streamUrl = await resolveMonochromeStream(id);
    if (!streamUrl && title) {
      const fallbackMatches = await searchJioSaavn(`${title} ${artist}`, 2);
      if (fallbackMatches[0]) {
        streamUrl = await resolveJioSaavnStream(fallbackMatches[0].id);
      }
    }
  } else {
    streamUrl = await resolveJioSaavnStream(id);
  }

  if (!streamUrl) {
    return NextResponse.json({ error: "Stream unavailable" }, { status: 404 });
  }

  return NextResponse.json({ url: streamUrl });
}
