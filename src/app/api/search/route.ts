import { NextRequest, NextResponse } from "next/server";
import {
  CustomServerConfig,
  deduplicateTracks,
  searchCustomHiFi,
  searchJioSaavn,
  searchMonochrome,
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

  const [customTracks, saavn, monochrome] = await Promise.all([
    customType === "subsonic" && customUrl
      ? searchSubsonic(customCfg, q, 15)
      : customType === "hifi" && customUrl
        ? searchCustomHiFi(customUrl, q, 15)
        : Promise.resolve([]),
    source === "monochrome" ? Promise.resolve([]) : searchJioSaavn(q, 15),
    source === "jiosaavn" ? Promise.resolve([]) : searchMonochrome(q, 10)
  ]);

  const tracks = deduplicateTracks([...customTracks, ...saavn, ...monochrome]);
  return NextResponse.json({ tracks });
}
