import { NextRequest, NextResponse } from "next/server";
import {
  CustomServerConfig,
  deduplicateTracks,
  searchCustomHiFi,
  searchJioSaavn,
  searchMonochrome,
  searchNevaYTMusic,
  searchSubsonic
} from "@/lib/music";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim() || "";
  const source = sp.get("source") || "all";
  const customType = (sp.get("customType") || "none") as CustomServerConfig["type"];
  const customUrl = sp.get("customUrl")?.trim() || "";
  const customUser = sp.get("customUser")?.trim() || "";
  const customPass = sp.get("customPass")?.trim() || "";

  if (!q) {
    return NextResponse.json({ tracks: [] });
  }

  const customCfg: CustomServerConfig = {
    type: customType,
    url: customUrl,
    username: customUser,
    password: customPass
  };

  const [customTracks, saavn, neva, monochrome] = await Promise.all([
    customType === "subsonic" && customUrl && (source === "all" || source === "subsonic")
      ? searchSubsonic(customCfg, q, 15)
      : customType === "hifi" && customUrl && (source === "all" || source === "monochrome")
        ? searchCustomHiFi(customUrl, q, 15)
        : Promise.resolve([]),
    source === "all" || source === "jiosaavn" ? searchJioSaavn(q, 12) : Promise.resolve([]),
    source === "all" || source === "neva" ? searchNevaYTMusic(q, 10) : Promise.resolve([]),
    source === "all" || source === "monochrome" ? searchMonochrome(q, 8) : Promise.resolve([])
  ]);

  const tracks = deduplicateTracks([...customTracks, ...saavn, ...neva, ...monochrome]);
  return NextResponse.json({ tracks });
}
