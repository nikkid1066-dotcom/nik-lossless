import { NextRequest, NextResponse } from "next/server";
import {
  CustomServerConfig,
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
  const customType = (sp.get("customType") || "none") as CustomServerConfig["type"];
  const customUrl = sp.get("customUrl")?.trim() || "";
  const customUser = sp.get("customUser")?.trim() || "";
  const customPass = sp.get("customPass")?.trim() || "";

  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  let streamUrl: string | null = null;

  if (id.startsWith("sub:")) {
    streamUrl = resolveSubsonicStream(
      { type: customType, url: customUrl, username: customUser, password: customPass },
      id
    );
  } else if (id.startsWith("nv:")) {
    streamUrl = await resolveNevaStream(id);
    if (!streamUrl && title) {
      const fallbackMatches = await searchJioSaavn(`${title} ${artist}`, 2);
      if (fallbackMatches[0]) {
        streamUrl = await resolveJioSaavnStream(fallbackMatches[0].id);
      }
    }
  } else if (id.startsWith("mc:")) {
    if (customType === "hifi" && customUrl) {
      streamUrl = await resolveCustomHiFiStream(customUrl, id);
    }
    if (!streamUrl) {
      streamUrl = await resolveMonochromeStream(id);
    }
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
