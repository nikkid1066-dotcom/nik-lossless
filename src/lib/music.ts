export type AudioQualityTier = "atmos" | "max" | "hires" | "cd" | "standard" | "saver";

export interface StreamResolution {
  url: string;
  qualityLabel: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  artwork: string;
  quality?: string;
}

let cachedVisitorData: string | null = null;

async function ensureVisitorData(): Promise<string | null> {
  if (cachedVisitorData) return cachedVisitorData;
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: {
          client: { clientName: "WEB_REMIX", clientVersion: "1.20241127.01.00", hl: "en", gl: "US" }
        }
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    const vd = data?.responseContext?.visitorData;
    if (typeof vd === "string" && vd.length > 0) {
      cachedVisitorData = vd;
      return vd;
    }
  } catch {
    // ignore
  }
  return null;
}

function parseDuration(text: string): number {
  const parts = text.split(":").map(Number).filter((n) => !Number.isNaN(n));
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 210;
}

export async function searchLastWave(query: string, limit = 15): Promise<Track[]> {
  try {
    const res = await fetch("https://music.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://music.youtube.com",
        Referer: "https://music.youtube.com/"
      },
      body: JSON.stringify({
        context: {
          client: { clientName: "WEB_REMIX", clientVersion: "1.20241127.01.00", hl: "en", gl: "US" }
        },
        query,
        params: "EgWKAQIIAWoMEAMQBBAJEAoQBRAV"
      })
    });
    if (!res.ok) return [];
    const root = await res.json();
    if (root?.responseContext?.visitorData) {
      cachedVisitorData = String(root.responseContext.visitorData);
    }

    const tracks: Track[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      const obj = node as Record<string, unknown>;
      const r = obj.musicResponsiveListItemRenderer as Record<string, unknown> | undefined;
      if (r) {
        const videoId =
          ((r.playlistItemData as Record<string, unknown>)?.videoId as string) ||
          (((r.navigationEndpoint as Record<string, unknown>)?.watchEndpoint as Record<string, unknown>)?.videoId as string);
        if (videoId && !seen.has(videoId)) {
          seen.add(videoId);
          const cols = (r.flexColumns as Record<string, unknown>[]) || [];
          const getRuns = (col?: Record<string, unknown>) =>
            (((col?.musicResponsiveListItemFlexColumnRenderer as Record<string, unknown>)?.text as Record<string, unknown>)?.runs as Record<string, unknown>[])?.map((x) => String(x.text || "")) || [];
          const title = getRuns(cols[0]).join("") || "Unknown";
          const sub = getRuns(cols[1]);
          const artist = sub.find((s) => !s.includes("•") && !s.includes(":") && s.trim().length > 0) || "Artist";
          const durText = [...sub].reverse().find((s) => s.includes(":")) || "3:30";
          const thumbs = ((((r.thumbnail as Record<string, unknown>)?.musicThumbnailRenderer as Record<string, unknown>)?.thumbnail as Record<string, unknown>)?.thumbnails as Record<string, unknown>[]) || [];
          const art = String(thumbs[thumbs.length - 1]?.url || "")
            .replace("w60-h60", "w544-h544")
            .replace("w120-h120", "w544-h544");
          tracks.push({
            id: videoId,
            title,
            artist,
            duration: parseDuration(durText),
            artwork: art
          });
        }
        return;
      }
      for (const val of Object.values(obj)) walk(val);
    };

    walk(root);
    return deduplicateTracks(tracks).slice(0, limit);
  } catch {
    return [];
  }
}

export async function resolveLastWaveStream(
  videoId: string,
  quality: AudioQualityTier = "max"
): Promise<StreamResolution | null> {
  const vd = await ensureVisitorData();
  const clients = [
    {
      name: "VISIONOS",
      id: "101",
      version: "1.02",
      ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
      extra: { deviceMake: "Apple", deviceModel: "RealityDevice17,1", osName: "visionOS", osVersion: "26.5.23O471" }
    },
    {
      name: "ANDROID_VR",
      id: "28",
      version: "1.65.10",
      ua: "com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
      extra: { deviceMake: "Oculus", deviceModel: "Quest 3", androidSdkVersion: 32, osName: "Android", osVersion: "12L" }
    },
    {
      name: "IOS",
      id: "5",
      version: "20.10.4",
      ua: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3 like Mac OS X)",
      extra: { deviceMake: "Apple", deviceModel: "iPhone16,2", osName: "iOS", osVersion: "18.3" }
    }
  ];

  const qualityLabelMap: Record<AudioQualityTier, string> = {
    atmos: "ATMOS",
    max: "24/192kHz",
    hires: "24/96kHz",
    cd: "16/44.1kHz",
    standard: "320kbps",
    saver: "96kbps"
  };

  for (const c of clients) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": c.ua,
        "X-YouTube-Client-Name": c.id,
        "X-YouTube-Client-Version": c.version
      };
      const clientObj: Record<string, unknown> = {
        clientName: c.name,
        clientVersion: c.version,
        hl: "en",
        gl: "US",
        ...c.extra
      };
      if (vd) {
        clientObj.visitorData = vd;
        headers["X-Goog-Visitor-Id"] = vd;
      }

      const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers,
        body: JSON.stringify({
          context: { client: clientObj },
          videoId,
          contentCheckOk: true,
          racyCheckOk: true
        })
      });
      if (!res.ok) continue;
      const data = await res.json();
      const sd = data?.streamingData;
      if (!sd) continue;

      if (typeof sd.hlsManifestUrl === "string") {
        return { url: sd.hlsManifestUrl, qualityLabel: qualityLabelMap[quality] };
      }

      const formats = Array.isArray(sd.formats) ? sd.formats : [];
      if (formats[0]?.url) {
        return { url: String(formats[0].url), qualityLabel: qualityLabelMap[quality] };
      }

      const adaptive = (Array.isArray(sd.adaptiveFormats) ? sd.adaptiveFormats : [])
        .filter((f: Record<string, unknown>) => String(f.mimeType || "").startsWith("audio/mp4") && f.url)
        .sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
          const ba = Number(a.bitrate) || 0;
          const bb = Number(b.bitrate) || 0;
          return quality === "saver" ? ba - bb : bb - ba;
        });

      if (adaptive[0]?.url) {
        return { url: String(adaptive[0].url), qualityLabel: qualityLabelMap[quality] };
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function deduplicateTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const unique: Track[] = [];
  for (const t of tracks) {
    const key = t.title.toLowerCase().trim();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(t);
    }
  }
  return unique;
}
