export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  artwork: string;
  source: "jiosaavn" | "monochrome" | "subsonic";
  quality?: string;
}

export interface CustomServerConfig {
  type: "none" | "subsonic" | "hifi";
  url: string;
  username?: string;
  password?: string;
}

export function unescapeHTML(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

// Pure-JS DES-ECB decryption (Node 22 OpenSSL 3 disables legacy des-ecb)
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
  for (const b of bytes) {
    for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  }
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

export function decryptJioSaavnURL(encryptedBase64: string, is320: boolean): string | null {
  try {
    const raw = Buffer.from(encryptedBase64, "base64");
    if (raw.length === 0 || raw.length % 8 !== 0) return null;
    const subkeys = generateSubkeys(new TextEncoder().encode("38346591"));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 8) {
      out.set(desBlockDecrypt(raw.subarray(i, i + 8), subkeys), i);
    }
    const pad = out[out.length - 1];
    const unpadded = pad >= 1 && pad <= 8 ? out.subarray(0, out.length - pad) : out;
    const decrypted = Buffer.from(unpadded).toString("utf8");
    return decrypted.replace("_96.mp4", is320 ? "_320.mp4" : "_160.mp4");
  } catch {
    return null;
  }
}

export async function searchJioSaavn(query: string, limit = 15): Promise<Track[]> {
  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&n=${limit}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" },
      next: { revalidate: 300 }
    });
    if (!res.ok) return [];
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    return results
      .filter((item: Record<string, unknown>) => typeof item?.id === "string")
      .map((item: Record<string, unknown>) => ({
        id: `js:${item.id}`,
        title: unescapeHTML(String(item.song || item.title || "Unknown")),
        artist: unescapeHTML(String(item.primary_artists || item.singers || "Unknown Artist")),
        album: item.album ? unescapeHTML(String(item.album)) : undefined,
        duration: Number(item.duration) || 210,
        artwork: String(item.image || "").replace("150x150", "500x500"),
        source: "jiosaavn" as const,
        quality: "320kbps AAC"
      }));
  } catch {
    return [];
  }
}

export async function resolveJioSaavnStream(songId: string): Promise<string | null> {
  const cleanId = songId.startsWith("js:") ? songId.slice(3) : songId;
  try {
    const url = `https://www.jiosaavn.com/api.php?__call=song.getDetails&_format=json&_marker=0&cc=in&pids=${encodeURIComponent(cleanId)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const song = data?.songs?.[0] || data?.[cleanId];
    if (!song) return null;

    if (song.encrypted_media_url) {
      const is320 = song["320kbps"] === "true" || song["320kbps"] === true;
      const decrypted = decryptJioSaavnURL(song.encrypted_media_url, is320);
      if (decrypted) return decrypted;
    }
    return song.media_preview_url || null;
  } catch {
    return null;
  }
}

const MONOCHROME_INSTANCES = [
  "https://api.monochrome.tf",
  "https://triton.squid.wtf",
  "https://hifi-one.spotisaver.net"
];

export async function searchMonochrome(query: string, limit = 10): Promise<Track[]> {
  for (const base of MONOCHROME_INSTANCES) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${base}/search/?s=${encodeURIComponent(query)}`, {
        signal: controller.signal,
        headers: { "User-Agent": "nikAA-web/1.0" }
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const items = data?.data?.items || data?.items || [];
      if (!Array.isArray(items) || items.length === 0) continue;

      return items.slice(0, limit).map((item: Record<string, unknown>) => {
        const artistObj = (item.artist as Record<string, unknown>) || (Array.isArray(item.artists) ? (item.artists[0] as Record<string, unknown>) : {});
        const albumObj = (item.album as Record<string, unknown>) || {};
        const cover = typeof albumObj.cover === "string"
          ? `https://resources.tidal.com/images/${albumObj.cover.replace(/-/g, "/")}/640x640.jpg`
          : "";
        return {
          id: `mc:${item.id}`,
          title: String(item.title || "Unknown"),
          artist: String(artistObj?.name || "TIDAL Artist"),
          album: typeof albumObj.title === "string" ? albumObj.title : undefined,
          duration: Number(item.duration) || 210,
          artwork: cover,
          source: "monochrome" as const,
          quality: String(item.audioQuality || "LOSSLESS")
        };
      });
    } catch {
      continue;
    }
  }
  return [];
}

export async function resolveMonochromeStream(trackId: string): Promise<string | null> {
  const cleanId = trackId.startsWith("mc:") ? trackId.slice(3) : trackId;
  for (const base of MONOCHROME_INSTANCES) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${base}/track/?id=${encodeURIComponent(cleanId)}&quality=HIGH`, {
        signal: controller.signal,
        headers: { "User-Agent": "nikAA-web/1.0" }
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const direct = data?.data?.manifestMimeType === "application/vnd.tidal.bts" && data?.data?.manifest
        ? (() => {
            try {
              const decoded = JSON.parse(Buffer.from(data.data.manifest, "base64").toString("utf8"));
              return Array.isArray(decoded.urls) ? decoded.urls[0] : null;
            } catch {
              return null;
            }
          })()
        : data?.OriginalTrackUrl || data?.data?.OriginalTrackUrl || data?.url;
      if (typeof direct === "string" && direct.startsWith("http")) {
        return direct;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export async function searchCustomHiFi(baseUrl: string, query: string, limit = 12): Promise<Track[]> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (!cleanBase.startsWith("http")) return [];
  try {
    const res = await fetch(`${cleanBase}/search/?s=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "nikAA-web/1.0" }
    });
    if (!res.ok) return [];
    const data = await res.json();
    const items = data?.data?.items || data?.items || [];
    if (!Array.isArray(items)) return [];
    return items.slice(0, limit).map((item: Record<string, unknown>) => {
      const artistObj = (item.artist as Record<string, unknown>) || (Array.isArray(item.artists) ? (item.artists[0] as Record<string, unknown>) : {});
      const albumObj = (item.album as Record<string, unknown>) || {};
      const cover = typeof albumObj.cover === "string"
        ? `https://resources.tidal.com/images/${albumObj.cover.replace(/-/g, "/")}/640x640.jpg`
        : "";
      return {
        id: `mc:${item.id}`,
        title: String(item.title || "Unknown"),
        artist: String(artistObj?.name || "HiFi Artist"),
        album: typeof albumObj.title === "string" ? albumObj.title : undefined,
        duration: Number(item.duration) || 210,
        artwork: cover,
        source: "monochrome" as const,
        quality: String(item.audioQuality || "LOSSLESS")
      };
    });
  } catch {
    return [];
  }
}

export async function resolveCustomHiFiStream(baseUrl: string, trackId: string): Promise<string | null> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanId = trackId.startsWith("mc:") ? trackId.slice(3) : trackId;
  if (!cleanBase.startsWith("http")) return null;
  for (const quality of ["HI_RES_LOSSLESS", "LOSSLESS", "HIGH"]) {
    try {
      const res = await fetch(`${cleanBase}/track/?id=${encodeURIComponent(cleanId)}&quality=${quality}`, {
        headers: { "User-Agent": "nikAA-web/1.0" }
      });
      if (!res.ok) continue;
      const data = await res.json();
      const direct = data?.data?.manifestMimeType === "application/vnd.tidal.bts" && data?.data?.manifest
        ? (() => {
            try {
              const decoded = JSON.parse(Buffer.from(data.data.manifest, "base64").toString("utf8"));
              return Array.isArray(decoded.urls) ? decoded.urls[0] : null;
            } catch {
              return null;
            }
          })()
        : data?.OriginalTrackUrl || data?.data?.OriginalTrackUrl || data?.url;
      if (typeof direct === "string" && direct.startsWith("http")) {
        return direct;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export async function searchSubsonic(cfg: CustomServerConfig, query: string, limit = 15): Promise<Track[]> {
  const cleanBase = cfg.url.replace(/\/+$/, "");
  if (!cleanBase.startsWith("http") || !cfg.username || !cfg.password) return [];
  try {
    const params = new URLSearchParams({
      u: cfg.username,
      p: cfg.password,
      v: "1.16.1",
      c: "nikAA",
      f: "json",
      query,
      songCount: String(limit)
    });
    const res = await fetch(`${cleanBase}/rest/search3.view?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    const songs = data?.["subsonic-response"]?.searchResult3?.song || [];
    if (!Array.isArray(songs)) return [];
    return songs.map((s: Record<string, unknown>) => {
      const coverId = s.coverArt ? String(s.coverArt) : "";
      const artParams = new URLSearchParams({
        u: cfg.username!,
        p: cfg.password!,
        v: "1.16.1",
        c: "nikAA",
        id: coverId
      });
      return {
        id: `sub:${s.id}`,
        title: String(s.title || "Unknown"),
        artist: String(s.artist || "Subsonic Artist"),
        album: typeof s.album === "string" ? s.album : undefined,
        duration: Number(s.duration) || 210,
        artwork: coverId ? `${cleanBase}/rest/getCoverArt.view?${artParams.toString()}` : "",
        source: "subsonic" as const,
        quality: String(s.suffix || "FLAC").toUpperCase()
      };
    });
  } catch {
    return [];
  }
}

export function resolveSubsonicStream(cfg: CustomServerConfig, trackId: string): string | null {
  const cleanBase = cfg.url.replace(/\/+$/, "");
  const cleanId = trackId.startsWith("sub:") ? trackId.slice(4) : trackId;
  if (!cleanBase.startsWith("http") || !cfg.username || !cfg.password) return null;
  const params = new URLSearchParams({
    u: cfg.username,
    p: cfg.password,
    v: "1.16.1",
    c: "nikAA",
    id: cleanId
  });
  return `${cleanBase}/rest/stream.view?${params.toString()}`;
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
