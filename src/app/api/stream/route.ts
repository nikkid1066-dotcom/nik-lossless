import { NextRequest, NextResponse } from "next/server";
import {
  AudioQualityTier,
  CustomServerConfig,
  StreamResolution,
  resolveCustomHiFiStream,
  resolveJioSaavnStream,
  resolveMonochromeStream,
  resolveNevaStream,
  resolveSubsonicStream,
  searchJioSaavn
} from "@/lib/music";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const id = sp.get("id")?.trim() || "";
  const title = sp.get("title")?.trim() || "";
  const artist = sp.get("artist")?.trim() || "";
  const quality = (sp.get("quality") || "max") as AudioQualityTier;
  const customType = (sp.get("customType") || "none") as CustomServerConfig["type"];
  const customUrl = sp.get("customUrl")?.trim() || "";
  const customUser = sp.get("customUser")?.trim() || "";
  const customPass = sp.get("customPass")?.trim() || "";

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  let resolved: StreamResolution | null = null;

  if (id.startsWith("sub:")) {
    resolved = resolveSubsonicStream(
      { type: customType, url: customUrl, username: customUser, password: customPass },
      id,
      quality
    );
  } else if (id.startsWith("nv:")) {
    const nevaUrl = await resolveNevaStream(id);
    if (nevaUrl) {
      resolved = { url: nevaUrl, qualityLabel: quality === "saver" ? "96kbps" : "256kbps AAC" };
    } else if (title) {
      const fallbackMatches = await searchJioSaavn(`${title} ${artist}`, 2);
      if (fallbackMatches[0]) {
        resolved = await resolveJioSaavnStream(fallbackMatches[0].id, quality);
      }
    }
  } else if (id.startsWith("mc:")) {
    if (customType === "hifi" && customUrl) {
      resolved = await resolveCustomHiFiStream(customUrl, id, quality);
    }
    if (!resolved) {
      const mcUrl = await resolveMonochromeStream(id);
      if (mcUrl) {
        resolved = { url: mcUrl, qualityLabel: "16/44.1kHz" };
      }
    }
    if (!resolved && title) {
      const fallbackMatches = await searchJioSaavn(`${title} ${artist}`, 2);
      if (fallbackMatches[0]) {
        resolved = await resolveJioSaavnStream(fallbackMatches[0].id, quality);
      }
    }
  } else {
    resolved = await resolveJioSaavnStream(id, quality);
  }

  if (!resolved) {
    return NextResponse.json({ error: "Stream unavailable" }, { status: 404 });
  }

  return NextResponse.json(resolved);
}
