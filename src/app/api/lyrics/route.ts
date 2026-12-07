import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title")?.trim() || "";
  const artist = req.nextUrl.searchParams.get("artist")?.trim() || "";
  const duration = req.nextUrl.searchParams.get("duration") || "210";

  if (!title) {
    return NextResponse.json({ lines: [] });
  }

  try {
    const url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}&duration=${encodeURIComponent(duration)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "nikAA-web/1.0" }
    });
    if (!res.ok) return NextResponse.json({ lines: [] });
    const data = await res.json();
    const raw = (data.syncedLyrics as string) || "";
    if (!raw) {
      const plain = (data.plainLyrics as string) || "";
      const lines = plain
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text, idx) => ({ timestamp: idx * 4, text }));
      return NextResponse.json({ lines });
    }

    const lines: { timestamp: number; text: string }[] = [];
    const regex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;
    for (const row of raw.split("\n")) {
      const m = row.match(regex);
      if (!m) continue;
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const ms = Number(m[3]) / (m[3].length === 3 ? 1000 : 100);
      const text = m[4].trim();
      if (text) lines.push({ timestamp: mins * 60 + secs + ms, text });
    }
    return NextResponse.json({ lines });
  } catch {
    return NextResponse.json({ lines: [] });
  }
}
