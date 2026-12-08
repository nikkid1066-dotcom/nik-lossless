export type AudioQualityTier =
  | "flac24"
  | "flac16"
  | "obsidian_atmos"
  | "true_atmos"
  | "opus160"
  | "opus96"
  | "opus48";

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
  quality: AudioQualityTier = "flac24"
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
    flac24: "FLAC 24 Bits",
    flac16: "FLAC 16 Bits",
    obsidian_atmos: "Obsidian Dolby Atmos",
    true_atmos: "True Dolby Atmos",
    opus160: "OPUS 160 kbps",
    opus96: "OPUS 96 kbps",
    opus48: "OPUS 48 kbps"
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
          return quality === "opus48" || quality === "opus96" ? ba - bb : bb - ba;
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

// Pure-JS DES-ECB for JioSaavn CDN fallback when Vercel datacenter IPs are bot-gated by YouTube
const DES_IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4,
  62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
  57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3,
  61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7
];
const DES_FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31,
  38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
  36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27,
  34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25
];
const DES_E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11,
  12, 13, 12, 13, 14, 15, 16, 17, 16, 17, 18, 19, 20, 21, 20, 21,
  22, 23, 24, 25, 24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1
];
const DES_P = [
  16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10,
  2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25
];
const DES_PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18,
  10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22,
  14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4
];
const DES_PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4,
  26, 8, 16, 7, 27, 20, 13, 2, 41, 52, 31, 37, 47, 55, 30, 40,
  51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32
];
const DES_SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const DES_S = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11]
];

function bytesToBits(bytes: Uint8Array): number[] {
  const bits: number[] = [];
  for (const b of bytes) for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  return bits;
}
function bitsToBytes(bits: number[]): Uint8Array {
  const out = new Uint8Array(bits.length / 8);
  for (let i = 0; i < out.length; i++) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i * 8 + j];
    out[i] = val;
  }
  return out;
}
function permute(bits: number[], table: number[]): number[] {
  return table.map((pos) => bits[pos - 1]);
}
function generateSubkeys(keyBytes: Uint8Array): number[][] {
  const pc1 = permute(bytesToBits(keyBytes), DES_PC1);
  let c = pc1.slice(0, 28);
  let d = pc1.slice(28);
  const subkeys: number[][] = [];
  for (let round = 0; round < 16; round++) {
    const s = DES_SHIFTS[round];
    c = c.slice(s).concat(c.slice(0, s));
    d = d.slice(s).concat(d.slice(0, s));
    subkeys.push(permute(c.concat(d), DES_PC2));
  }
  return subkeys;
}
function desBlockDecrypt(block: Uint8Array, subkeys: number[][]): Uint8Array {
  const ip = permute(bytesToBits(block), DES_IP);
  let l = ip.slice(0, 32);
  let r = ip.slice(32);
  for (let round = 15; round >= 0; round--) {
    const exp = permute(r, DES_E);
    const xored = exp.map((b, i) => b ^ subkeys[round][i]);
    const sOut: number[] = [];
    for (let box = 0; box < 8; box++) {
      const chunk = xored.slice(box * 6, box * 6 + 6);
      const row = (chunk[0] << 1) | chunk[5];
      const col = (chunk[1] << 3) | (chunk[2] << 2) | (chunk[3] << 1) | chunk[4];
      const val = DES_S[box][row * 16 + col];
      for (let bit = 3; bit >= 0; bit--) sOut.push((val >> bit) & 1);
    }
    const f = permute(sOut, DES_P);
    const nextR = l.map((b, i) => b ^ f[i]);
    l = r;
    r = nextR;
  }
  return bitsToBytes(permute(r.concat(l), DES_FP));
}

function decryptFallbackURL(encryptedBase64: string, quality: AudioQualityTier): string | null {
  try {
    const raw = Buffer.from(encryptedBase64, "base64");
    if (raw.length === 0 || raw.length % 8 !== 0) return null;
    const subkeys = generateSubkeys(new TextEncoder().encode("38346591"));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 8) out.set(desBlockDecrypt(raw.subarray(i, i + 8), subkeys), i);
    const pad = out[out.length - 1];
    const unpadded = pad >= 1 && pad <= 8 ? out.subarray(0, out.length - pad) : out;
    const decrypted = Buffer.from(unpadded).toString("utf8");
    return decrypted.replace("_96.mp4", quality === "opus48" || quality === "opus96" ? "_96.mp4" : "_320.mp4");
  } catch {
    return null;
  }
}

export async function resolveLosslessAddon(
  addonUrl: string,
  title: string,
  artist: string,
  quality: AudioQualityTier
): Promise<StreamResolution | null> {
  const cleanBase = addonUrl.trim().replace(/\/+$/, "");
  if (!cleanBase.startsWith("http")) return null;
  const labelMap: Record<AudioQualityTier, string> = {
    flac24: "FLAC 24 Bits",
    flac16: "FLAC 16 Bits",
    obsidian_atmos: "Obsidian Dolby Atmos",
    true_atmos: "True Dolby Atmos",
    opus160: "OPUS 160 kbps",
    opus96: "OPUS 96 kbps",
    opus48: "OPUS 48 kbps"
  };

  const q = encodeURIComponent(`${title} ${artist}`.trim());
  const candidates = [
    `${cleanBase}/api/stream?q=${q}&quality=${quality}`,
    `${cleanBase}/stream?q=${q}&quality=${quality}`,
    `${cleanBase}/search?q=${q}`
  ];

  for (const endpoint of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(endpoint, {
        signal: controller.signal,
        headers: { "User-Agent": "nikAA-LastWaveAddon/1.0" }
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const url = data?.url || data?.streamUrl || data?.data?.url || data?.results?.[0]?.url;
      if (typeof url === "string" && url.startsWith("http")) {
        return { url, qualityLabel: data?.qualityLabel || labelMap[quality] };
      }
    } catch {
      continue;
    }
  }
  return null;
}

export async function resolveStreamFallback(
  title: string,
  artist: string,
  quality: AudioQualityTier
): Promise<StreamResolution | null> {
  try {
    const q = `${title} ${artist}`.trim();
    const sRes = await fetch(
      `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&n=2&q=${encodeURIComponent(q)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" } }
    );
    if (!sRes.ok) return null;
    const sData = await sRes.json();
    const id = sData?.results?.[0]?.id;
    if (!id) return null;
    const dRes = await fetch(
      `https://www.jiosaavn.com/api.php?__call=song.getDetails&_format=json&_marker=0&cc=in&pids=${encodeURIComponent(id)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" } }
    );
    if (!dRes.ok) return null;
    const dData = await dRes.json();
    const song = dData?.songs?.[0] || dData?.[id];
    if (song?.encrypted_media_url) {
      const url = decryptFallbackURL(song.encrypted_media_url, quality);
      if (url) {
        const fallbackLabel =
          quality === "opus48"
            ? "OPUS 48 kbps"
            : quality === "opus96"
              ? "OPUS 96 kbps"
              : "320 kbps AAC";
        return { url, qualityLabel: fallbackLabel };
      }
    }
  } catch {
    // ignore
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
