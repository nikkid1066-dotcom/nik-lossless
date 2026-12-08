"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Heart,
  Home,
  ListMusic,
  Music2,
  Palette,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  X
} from "lucide-react";

interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  artwork: string;
  source: "jiosaavn" | "monochrome" | "subsonic" | "neva";
  quality?: string;
}

interface CustomServer {
  type: "none" | "subsonic" | "hifi";
  url: string;
  username: string;
  password: string;
}

interface LyricLine {
  timestamp: number;
  text: string;
}

const MOOD_PRESETS = [
  { id: "midnight", name: "Midnight", emoji: "🌑", bg: "#09090D", accent: "#7C5CFF" },
  { id: "monochrome", name: "Monochrome", emoji: "⬜", bg: "#000000", accent: "#FFFFFF" },
  { id: "ocean", name: "Calm Ocean", emoji: "🌊", bg: "#071E2E", accent: "#38BDF8" },
  { id: "sunset", name: "Warm Sunset", emoji: "🌅", bg: "#2A0F14", accent: "#FB7185" },
  { id: "forest", name: "Forest Zen", emoji: "🌿", bg: "#0A1F16", accent: "#34D399" },
  { id: "lavender", name: "Lavender Haze", emoji: "💜", bg: "#1B112B", accent: "#C084FC" },
  { id: "cyber", name: "Neon Cyber", emoji: "⚡", bg: "#0D0B26", accent: "#22D3EE" },
  { id: "velvet", name: "Rose Velvet", emoji: "🌹", bg: "#280B1C", accent: "#F472B6" }
];

const MOOD_CHIPS = ["Energize", "Chill", "Focus", "Workout", "Late Night", "Party"];

type AudioQualityTier = "atmos" | "max" | "hires" | "cd" | "standard" | "saver";

const QUALITY_TIERS: {
  id: AudioQualityTier;
  title: string;
  badge: string;
  subtitle: string;
  shortLabel: string;
}[] = [
  {
    id: "atmos",
    title: "Dolby Atmos",
    badge: "ATMOS",
    subtitle: "Spatial Immersive Audio • Master Audio",
    shortLabel: "ATMOS"
  },
  {
    id: "max",
    title: "Max Quality",
    badge: "24-BIT / 192k",
    subtitle: "Up to 24-bit / 192 kHz • Lossless Studio FLAC",
    shortLabel: "24/192kHz"
  },
  {
    id: "hires",
    title: "Hi-Res Audio",
    badge: "24-BIT / 96k",
    subtitle: "24-bit / 96 kHz • Lossless Studio FLAC",
    shortLabel: "24/96kHz"
  },
  {
    id: "cd",
    title: "CD Lossless",
    badge: "16-BIT / 44.1k",
    subtitle: "16-bit / 44.1 kHz • Lossless CD FLAC",
    shortLabel: "16/44.1kHz"
  },
  {
    id: "standard",
    title: "Standard Quality",
    badge: "320 kbps",
    subtitle: "320 kbps • MP3 / AAC",
    shortLabel: "320kbps"
  },
  {
    id: "saver",
    title: "Data Saver",
    badge: "96 kbps",
    subtitle: "96 kbps • High Efficiency AAC",
    shortLabel: "96kbps"
  }
];

const EQ_BANDS = ["25", "40", "63", "100", "160", "250", "400", "630", "1k", "1.6k", "2.5k", "4k", "6.3k", "10k", "16k"];
const EQ_PRESETS: Record<string, number[]> = {
  Flat: Array(15).fill(0),
  "Bass Boost": [6, 5.5, 5, 4, 2.5, 1, 0, 0, 0, 0, 0.5, 1, 1.5, 1.5, 1],
  "Vocal Clarity": [-2, -1.5, -1, 0, 1, 2, 3, 3.5, 4, 3.5, 2.5, 1.5, 0.5, 0, -0.5],
  "V-Shape": [5, 4.5, 3.5, 2, 0.5, -1, -2, -2, -1, 0.5, 2, 3.5, 4.5, 5, 4],
  "AutoEQ Studio": [2.5, 2, 1.5, 0.5, 0, -0.5, 0.5, 1, 1.5, 2, 2.5, 1.5, 0.5, 1.5, 2]
};

function getLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function NikListenPage() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [tab, setTab] = useState<"home" | "explore" | "library" | "mood">("home");
  const [selectedMoodChip, setSelectedMoodChip] = useState("Energize");
  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [trending, setTrending] = useState<Track[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchSource, setSearchSource] = useState<"all" | "jiosaavn" | "neva" | "monochrome" | "subsonic">("all");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [nowPlayingPanel, setNowPlayingPanel] = useState<"art" | "lyrics" | "queue" | "eq">("art");
  const [qualitySheetOpen, setQualitySheetOpen] = useState(false);
  const [streamingQuality, setStreamingQuality] = useState<AudioQualityTier>("max");
  const [activeQualityLabel, setActiveQualityLabel] = useState("24/192kHz");
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [eqPreset, setEqPreset] = useState("Flat");
  const [eqGains, setEqGains] = useState<number[]>(EQ_PRESETS.Flat);

  // Mood Studio Theme State
  const [bgColor, setBgColor] = useState("#09090D");
  const [accentColor, setAccentColor] = useState("#7C5CFF");
  const [glowIntensity, setGlowIntensity] = useState(0.45);
  const [glassOpacity, setGlassOpacity] = useState(0.14);
  const [hexInput, setHexInput] = useState("#09090D");
  const [customServer, setCustomServer] = useState<CustomServer>({
    type: "none",
    url: "",
    username: "",
    password: ""
  });
  const [serverSavedMsg, setServerSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedBg = localStorage.getItem("nikaa.bg");
      const savedAccent = localStorage.getItem("nikaa.accent");
      const savedGlow = localStorage.getItem("nikaa.glow");
      const savedGlass = localStorage.getItem("nikaa.glass");
      const savedLiked = localStorage.getItem("nikaa.liked");
      const savedRecent = localStorage.getItem("nikaa.recent");
      const savedServer = localStorage.getItem("nikaa.customServer");
      const savedQuality = localStorage.getItem("nikaa.quality") as AudioQualityTier | null;
      if (savedBg) {
        setBgColor(savedBg);
        setHexInput(savedBg);
      }
      if (savedAccent) setAccentColor(savedAccent);
      if (savedGlow) setGlowIntensity(Number(savedGlow));
      if (savedGlass) setGlassOpacity(Number(savedGlass));
      if (savedLiked) setLikedTracks(JSON.parse(savedLiked));
      if (savedRecent) setRecentTracks(JSON.parse(savedRecent));
      if (savedServer) setCustomServer(JSON.parse(savedServer));
      if (savedQuality) setStreamingQuality(savedQuality);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("nikaa.bg", bgColor);
      localStorage.setItem("nikaa.accent", accentColor);
      localStorage.setItem("nikaa.glow", String(glowIntensity));
      localStorage.setItem("nikaa.glass", String(glassOpacity));
    } catch {
      // ignore
    }
  }, [bgColor, accentColor, glowIntensity, glassOpacity]);

  const isLight = useMemo(() => getLuminance(bgColor) > 0.58, [bgColor]);
  const primaryText = isLight ? "rgba(12,12,18,0.92)" : "#FFFFFF";
  const secondaryText = isLight ? "rgba(12,12,18,0.62)" : "rgba(255,255,255,0.66)";
  const glassStyle: React.CSSProperties = {
    background: isLight
      ? `rgba(255, 255, 255, ${Math.max(0.38, glassOpacity + 0.25)})`
      : `rgba(255, 255, 255, ${glassOpacity})`,
    backdropFilter: "blur(26px) saturate(160%)",
    WebkitBackdropFilter: "blur(26px) saturate(160%)",
    border: isLight ? "1px solid rgba(0,0,0,0.1)" : "1px solid rgba(255,255,255,0.16)",
    boxShadow: "0 14px 36px rgba(0,0,0,0.26)"
  };

  useEffect(() => {
    loadMoodFeed(selectedMoodChip);
  }, [selectedMoodChip]);

  function buildServerParams(): string {
    if (customServer.type === "none" || !customServer.url.trim()) return "";
    const p = new URLSearchParams({
      customType: customServer.type,
      customUrl: customServer.url.trim(),
      customUser: customServer.username.trim(),
      customPass: customServer.password
    });
    return `&${p.toString()}`;
  }

  async function loadMoodFeed(mood: string) {
    setLoadingFeed(true);
    try {
      const extra = buildServerParams();
      const [picksRes, trendRes] = await Promise.all([
        fetch(`/api/search?q=${encodeURIComponent(`${mood} hits`)}${extra}`),
        fetch(`/api/search?q=${encodeURIComponent(`top ${mood} songs 2026`)}${extra}`)
      ]);
      const picksData = await picksRes.json();
      const trendData = await trendRes.json();
      const picks: Track[] = picksData.tracks || [];
      const used = new Set(picks.map((t) => t.title.toLowerCase().trim()));
      const uniqueTrend = (trendData.tracks || []).filter(
        (t: Track) => !used.has(t.title.toLowerCase().trim())
      );
      setQuickPicks(picks);
      setTrending(uniqueTrend);
    } catch {
      // ignore
    } finally {
      setLoadingFeed(false);
    }
  }

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(searchQuery)}&source=${searchSource}${buildServerParams()}`
      );
      const data = await res.json();
      setSearchResults(data.tracks || []);
    } finally {
      setSearching(false);
    }
  }

  async function playTrack(track: Track, list?: Track[], qualityOverride?: AudioQualityTier) {
    if (list && list.length > 0) {
      setQueue(list);
      const idx = list.findIndex((t) => t.id === track.id);
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else if (!queue.some((t) => t.id === track.id)) {
      setQueue((prev) => [track, ...prev]);
      setCurrentIndex(0);
    }

    const qTier = qualityOverride ?? streamingQuality;
    const tierObj = QUALITY_TIERS.find((t) => t.id === qTier);
    setActiveQualityLabel(tierObj?.shortLabel || "320kbps");

    setCurrentTrack(track);
    setDuration(track.duration);
    setCurrentTime(0);
    setIsBuffering(true);
    setErrorMsg(null);
    setLyrics([]);

    setRecentTracks((prev) => {
      const next = [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 25);
      try {
        localStorage.setItem("nikaa.recent", JSON.stringify(next));
      } catch {}
      return next;
    });

    setLoadingLyrics(true);
    fetch(
      `/api/lyrics?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}&duration=${Math.round(track.duration)}`
    )
      .then((r) => r.json())
      .then((d) => setLyrics(d.lines || []))
      .catch(() => {})
      .finally(() => setLoadingLyrics(false));

    try {
      const res = await fetch(
        `/api/stream?id=${encodeURIComponent(track.id)}&title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}&quality=${qTier}${buildServerParams()}`
      );
      const data = await res.json();
      if (!res.ok || !data.url) {
        setIsBuffering(false);
        setIsPlaying(false);
        setErrorMsg(`Could not load stream for ${track.title}`);
        return;
      }

      if (data.qualityLabel) {
        setActiveQualityLabel(data.qualityLabel);
      }

      if (audioRef.current) {
        audioRef.current.src = data.url;
        audioRef.current.load();
        await audioRef.current.play();
        setIsPlaying(true);
        setIsBuffering(false);
      }
    } catch (err) {
      setIsBuffering(false);
      setIsPlaying(false);
      const detail = err instanceof Error ? err.message : "Unknown playback error";
      setErrorMsg(`Playback error for ${track.title}: ${detail}`);
    }
  }

  function togglePlayPause() {
    if (!audioRef.current || !currentTrack) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }

  function playNext() {
    if (queue.length === 0) return;
    let nextIdx = (currentIndex + 1) % queue.length;
    if (isShuffle && queue.length > 1) {
      while (nextIdx === currentIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
    }
    setCurrentIndex(nextIdx);
    playTrack(queue[nextIdx], queue);
  }

  function playPrev() {
    if (currentTime > 3 && audioRef.current) {
      audioRef.current.currentTime = 0;
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    setCurrentIndex(prevIdx);
    playTrack(queue[prevIdx], queue);
  }

  function toggleLike(track: Track) {
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
      try {
        localStorage.setItem("nikaa.liked", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  const isLiked = (track: Track) => likedTracks.some((t) => t.id === track.id);

  const activeLyricIndex = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (lyrics[i].timestamp <= currentTime + 0.25) idx = i;
    }
    return idx;
  }, [lyrics, currentTime]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: bgColor,
        color: primaryText,
        position: "relative",
        overflowX: "hidden",
        transition: "background-color 0.35s ease, color 0.25s ease",
        ["--accent" as string]: accentColor
      }}
    >
      {/* Liquid Glass Ambient Blobs */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          overflow: "hidden",
          zIndex: 0
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 480,
            height: 480,
            borderRadius: "50%",
            background: accentColor,
            opacity: glowIntensity * 0.45,
            filter: "blur(120px)",
            top: -120,
            left: -100
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 420,
            height: 420,
            borderRadius: "50%",
            background: accentColor,
            opacity: glowIntensity * 0.3,
            filter: "blur(130px)",
            bottom: -80,
            right: -80
          }}
        />
      </div>

      {/* Hidden HTML5 Audio Element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onPlaying={() => setIsBuffering(false)}
        onWaiting={() => setIsBuffering(true)}
        onEnded={() => {
          if (repeatMode === "one" && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else {
            playNext();
          }
        }}
      />

      {/* Main Content */}
      <main
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 960,
          margin: "0 auto",
          padding: "20px 18px 180px"
        }}
      >
        {/* Top Header */}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22
          }}
        >
          <div>
            <div style={{ fontSize: 13, color: secondaryText, fontWeight: 500 }}>
              nik listen • Liquid Glass &amp; Monochrome HiFi
            </div>
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: -0.6 }}>
              nikAA
            </h1>
          </div>

          <button
            onClick={() => setTab("mood")}
            style={{
              ...glassStyle,
              color: primaryText,
              borderRadius: 999,
              padding: "9px 16px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 14
            }}
          >
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                background: bgColor,
                border: `2px solid ${accentColor}`
              }}
            />
            Mood
          </button>
        </header>

        {/* HOME TAB */}
        {tab === "home" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
              {MOOD_CHIPS.map((chip) => {
                const active = chip === selectedMoodChip;
                return (
                  <button
                    key={chip}
                    onClick={() => setSelectedMoodChip(chip)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 999,
                      border: active ? "none" : glassStyle.border,
                      background: active ? accentColor : glassStyle.background,
                      color: active ? (getLuminance(accentColor) > 0.65 ? "#000" : "#FFF") : primaryText,
                      fontWeight: 600,
                      fontSize: 14,
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            {recentTracks.length > 0 && (
              <section>
                <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Listen Again</h2>
                <div style={{ display: "flex", gap: 14, overflowX: "auto", paddingBottom: 6 }}>
                  {recentTracks.slice(0, 10).map((track) => (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, recentTracks)}
                      style={{ width: 136, flexShrink: 0, cursor: "pointer" }}
                    >
                      <img
                        src={track.artwork || "/placeholder.png"}
                        alt={track.title}
                        style={{
                          width: 136,
                          height: 136,
                          borderRadius: 16,
                          objectFit: "cover",
                          background: "rgba(255,255,255,0.08)"
                        }}
                      />
                      <div
                        style={{
                          marginTop: 8,
                          fontWeight: 600,
                          fontSize: 14,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis"
                        }}
                      >
                        {track.title}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: secondaryText,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis"
                        }}
                      >
                        {track.artist}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Quick Picks</h2>
                {loadingFeed && <span style={{ fontSize: 12, color: accentColor }}>Loading...</span>}
              </div>
              <div style={{ ...glassStyle, borderRadius: 24, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                {quickPicks.slice(0, 8).map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    active={currentTrack?.id === track.id}
                    liked={isLiked(track)}
                    accent={accentColor}
                    primaryText={primaryText}
                    secondaryText={secondaryText}
                    onPlay={() => playTrack(track, quickPicks)}
                    onToggleLike={() => toggleLike(track)}
                  />
                ))}
              </div>
            </section>

            <section>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Trending For Your Mood</h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                  gap: 14
                }}
              >
                {trending.slice(0, 8).map((track) => (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, trending)}
                    style={{
                      ...glassStyle,
                      borderRadius: 20,
                      padding: 10,
                      cursor: "pointer"
                    }}
                  >
                    <img
                      src={track.artwork}
                      alt={track.title}
                      style={{
                        width: "100%",
                        aspectRatio: "1/1",
                        borderRadius: 14,
                        objectFit: "cover",
                        background: "rgba(255,255,255,0.08)"
                      }}
                    />
                    <div
                      style={{
                        marginTop: 8,
                        fontWeight: 600,
                        fontSize: 14,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis"
                      }}
                    >
                      {track.title}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: secondaryText,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis"
                      }}
                    >
                      {track.artist}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* EXPLORE TAB */}
        {tab === "explore" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <form
              onSubmit={runSearch}
              style={{
                ...glassStyle,
                borderRadius: 18,
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: 10
              }}
            >
              <Search size={18} color={secondaryText} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, artists, albums (JioSaavn + Monochrome HiFi)..."
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: primaryText,
                  fontSize: 15
                }}
              />
              <button
                type="submit"
                style={{
                  background: accentColor,
                  color: getLuminance(accentColor) > 0.65 ? "#000" : "#FFF",
                  border: "none",
                  borderRadius: 12,
                  padding: "7px 14px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                Search
              </button>
            </form>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {(["all", "jiosaavn", "neva", "monochrome", "subsonic"] as const).map((src) => {
                const active = searchSource === src;
                return (
                  <button
                    key={src}
                    onClick={() => setSearchSource(src)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: 999,
                      border: active ? "none" : glassStyle.border,
                      background: active ? accentColor : glassStyle.background,
                      color: active ? (getLuminance(accentColor) > 0.65 ? "#000" : "#FFF") : primaryText,
                      fontSize: 12,
                      fontWeight: 600,
                      textTransform: "capitalize",
                      cursor: "pointer"
                    }}
                  >
                    {src === "all"
                      ? "All Sources"
                      : src === "neva"
                        ? "Neva YT"
                        : src === "monochrome"
                          ? "Monochrome HiFi"
                          : src === "subsonic"
                            ? "Subsonic FLAC"
                            : "JioSaavn 320k"}
                  </button>
                );
              })}
            </div>

            {searching ? (
              <div style={{ padding: 40, textAlign: "center", color: secondaryText }}>Searching...</div>
            ) : searchResults.length > 0 ? (
              <div style={{ ...glassStyle, borderRadius: 24, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                {searchResults.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    active={currentTrack?.id === track.id}
                    liked={isLiked(track)}
                    accent={accentColor}
                    primaryText={primaryText}
                    secondaryText={secondaryText}
                    onPlay={() => playTrack(track, searchResults)}
                    onToggleLike={() => toggleLike(track)}
                  />
                ))}
              </div>
            ) : (
              <div style={{ ...glassStyle, borderRadius: 24, padding: 30, textAlign: "center", color: secondaryText }}>
                Search any track to stream from JioSaavn 320kbps or Monochrome HiFi.
              </div>
            )}
          </div>
        )}

        {/* LIBRARY TAB */}
        {tab === "library" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Liked Songs ({likedTracks.length})</h2>
            <div style={{ ...glassStyle, borderRadius: 24, padding: 12 }}>
              {likedTracks.length === 0 ? (
                <div style={{ padding: 24, textAlign: "center", color: secondaryText }}>
                  Tap the heart on any song in nikAA to save it here.
                </div>
              ) : (
                likedTracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    active={currentTrack?.id === track.id}
                    liked={true}
                    accent={accentColor}
                    primaryText={primaryText}
                    secondaryText={secondaryText}
                    onPlay={() => playTrack(track, likedTracks)}
                    onToggleLike={() => toggleLike(track)}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {/* MOOD STUDIO TAB */}
        {tab === "mood" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <h2 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>Mood &amp; HiFi Studio</h2>
              <p style={{ margin: "4px 0 0", color: secondaryText, fontSize: 14 }}>
                Customize your background color and connect a HiFi / Subsonic FLAC server.
              </p>
            </div>

            {/* Custom HiFi / Subsonic Server */}
            <div style={{ ...glassStyle, borderRadius: 24, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>Custom HiFi / Subsonic Server</div>
                <div style={{ fontSize: 12, color: secondaryText }}>
                  Optional: connect Navidrome, octo-fiesta, or a self-hosted Monochrome HiFi API for true FLAC.
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(
                  [
                    { id: "none", label: "Default (320k)" },
                    { id: "hifi", label: "HiFi API URL" },
                    { id: "subsonic", label: "Subsonic / Navidrome" }
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setCustomServer((prev) => ({ ...prev, type: opt.id }))}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 999,
                      border: customServer.type === opt.id ? "none" : glassStyle.border,
                      background: customServer.type === opt.id ? accentColor : "rgba(255,255,255,0.06)",
                      color: customServer.type === opt.id ? (getLuminance(accentColor) > 0.65 ? "#000" : "#FFF") : primaryText,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {customServer.type !== "none" && (
                <>
                  <input
                    value={customServer.url}
                    onChange={(e) => setCustomServer((prev) => ({ ...prev, url: e.target.value }))}
                    placeholder={customServer.type === "subsonic" ? "https://your-navidrome.example.com" : "https://your-hifi-api.example.com"}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: glassStyle.border,
                      background: "rgba(255,255,255,0.06)",
                      color: primaryText,
                      fontSize: 13
                    }}
                  />
                  {customServer.type === "subsonic" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <input
                        value={customServer.username}
                        onChange={(e) => setCustomServer((prev) => ({ ...prev, username: e.target.value }))}
                        placeholder="Username"
                        style={{
                          padding: "10px 12px",
                          borderRadius: 12,
                          border: glassStyle.border,
                          background: "rgba(255,255,255,0.06)",
                          color: primaryText,
                          fontSize: 13
                        }}
                      />
                      <input
                        type="password"
                        value={customServer.password}
                        onChange={(e) => setCustomServer((prev) => ({ ...prev, password: e.target.value }))}
                        placeholder="Password"
                        style={{
                          padding: "10px 12px",
                          borderRadius: 12,
                          border: glassStyle.border,
                          background: "rgba(255,255,255,0.06)",
                          color: primaryText,
                          fontSize: 13
                        }}
                      />
                    </div>
                  )}
                </>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  onClick={() => {
                    try {
                      localStorage.setItem("nikaa.customServer", JSON.stringify(customServer));
                      setServerSavedMsg("Saved! Searches will now use your server.");
                      setTimeout(() => setServerSavedMsg(null), 3000);
                    } catch {}
                  }}
                  style={{
                    padding: "9px 16px",
                    borderRadius: 12,
                    border: "none",
                    background: accentColor,
                    color: getLuminance(accentColor) > 0.65 ? "#000" : "#FFF",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer"
                  }}
                >
                  Save Server
                </button>
                {serverSavedMsg && <span style={{ fontSize: 12, color: accentColor }}>{serverSavedMsg}</span>}
              </div>
            </div>

            <div style={{ ...glassStyle, borderRadius: 24, padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontWeight: 600 }}>Background Color (Any Color)</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => {
                    setBgColor(e.target.value);
                    setHexInput(e.target.value.toUpperCase());
                  }}
                  style={{ width: 48, height: 34, border: "none", background: "transparent", cursor: "pointer" }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontWeight: 600 }}>Accent / Glow Color</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  style={{ width: 48, height: 34, border: "none", background: "transparent", cursor: "pointer" }}
                />
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <input
                  value={hexInput}
                  onChange={(e) => setHexInput(e.target.value)}
                  placeholder="#09090D"
                  style={{
                    flex: 1,
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: glassStyle.border,
                    background: "rgba(255,255,255,0.06)",
                    color: primaryText,
                    fontFamily: "monospace"
                  }}
                />
                <button
                  onClick={() => {
                    if (/^#[0-9A-Fa-f]{6}$/.test(hexInput.trim())) {
                      setBgColor(hexInput.trim());
                    }
                  }}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 12,
                    border: "none",
                    background: accentColor,
                    color: getLuminance(accentColor) > 0.65 ? "#000" : "#FFF",
                    fontWeight: 600,
                    cursor: "pointer"
                  }}
                >
                  Apply
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                gap: 12
              }}
            >
              {MOOD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setBgColor(p.bg);
                    setAccentColor(p.accent);
                    setHexInput(p.bg);
                  }}
                  style={{
                    ...glassStyle,
                    borderRadius: 18,
                    padding: 12,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    color: primaryText,
                    cursor: "pointer",
                    textAlign: "left"
                  }}
                >
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: "50%",
                      background: p.bg,
                      border: `2.5px solid ${p.accent}`,
                      flexShrink: 0
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {p.emoji} {p.name}
                    </div>
                    <div style={{ fontSize: 11, color: secondaryText, fontFamily: "monospace" }}>{p.bg}</div>
                  </div>
                </button>
              ))}
            </div>

            <div style={{ ...glassStyle, borderRadius: 24, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <span>Ambient Glow ({Math.round(glowIntensity * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={glowIntensity}
                  onChange={(e) => setGlowIntensity(Number(e.target.value))}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <span>Glass Frost ({Math.round(glassOpacity * 100)}%)</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.45}
                  step={0.02}
                  value={glassOpacity}
                  onChange={(e) => setGlassOpacity(Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Floating Dock: Error + MiniPlayer + Tab Bar */}
      <div
        style={{
          position: "fixed",
          bottom: 12,
          left: "50%",
          transform: "translateX(-50%)",
          width: "calc(100% - 24px)",
          maxWidth: 680,
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          gap: 10
        }}
      >
        {errorMsg && (
          <div
            style={{
              ...glassStyle,
              borderRadius: 16,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 13
            }}
          >
            <span>⚠️ {errorMsg}</span>
            <button
              onClick={() => setErrorMsg(null)}
              style={{ background: "transparent", border: "none", color: primaryText, cursor: "pointer" }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {currentTrack && (
          <div
            onClick={() => setNowPlayingOpen(true)}
            style={{
              ...glassStyle,
              borderRadius: 20,
              overflow: "hidden",
              cursor: "pointer"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px" }}>
              <img
                src={currentTrack.artwork}
                alt={currentTrack.title}
                style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover" }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 14,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis"
                  }}
                >
                  {currentTrack.title}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: secondaryText,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis"
                  }}
                >
                  {currentTrack.artist} • {currentTrack.quality || currentTrack.source}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlayPause();
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: primaryText,
                  cursor: "pointer",
                  padding: 6
                }}
              >
                {isBuffering ? <Sparkles size={20} /> : isPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playNext();
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: primaryText,
                  cursor: "pointer",
                  padding: 6
                }}
              >
                <SkipForward size={20} />
              </button>
            </div>
            <div style={{ height: 3, background: "rgba(255,255,255,0.08)" }}>
              <div
                style={{
                  height: "100%",
                  width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%`,
                  background: accentColor
                }}
              />
            </div>
          </div>
        )}

        {/* Floating Tab Bar */}
        <nav
          style={{
            ...glassStyle,
            borderRadius: 26,
            padding: "6px 10px",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 6
          }}
        >
          {(
            [
              { id: "home", label: "Home", Icon: Home },
              { id: "explore", label: "Explore", Icon: Search },
              { id: "library", label: "Library", Icon: ListMusic },
              { id: "mood", label: "Mood", Icon: Palette }
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                style={{
                  background: active ? `${accentColor}28` : "transparent",
                  border: "none",
                  borderRadius: 18,
                  padding: "8px 4px",
                  color: active ? accentColor : secondaryText,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Fullscreen Now Playing Modal */}
      {nowPlayingOpen && currentTrack && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            backgroundColor: bgColor,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "20px 24px 28px",
            overflowY: "auto"
          }}
        >
          <div style={{ width: "100%", maxWidth: 460, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              onClick={() => setNowPlayingOpen(false)}
              style={{ ...glassStyle, borderRadius: 999, width: 40, height: 40, color: primaryText, cursor: "pointer", display: "grid", placeItems: "center" }}
            >
              <ChevronDown size={20} />
            </button>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.4, color: secondaryText }}>
                PLAYING ON nikAA
              </div>
              <div style={{ fontSize: 12, color: accentColor }}>{currentTrack.quality || currentTrack.source}</div>
            </div>
            <button
              onClick={() => {
                setNowPlayingOpen(false);
                setTab("mood");
              }}
              style={{ ...glassStyle, borderRadius: 999, width: 40, height: 40, color: accentColor, cursor: "pointer", display: "grid", placeItems: "center" }}
            >
              <Palette size={18} />
            </button>
          </div>

          <div style={{ width: "100%", maxWidth: 460, margin: "16px 0" }}>
            {nowPlayingPanel === "art" && (
              <img
                src={currentTrack.artwork}
                alt={currentTrack.title}
                style={{
                  width: "100%",
                  aspectRatio: "1/1",
                  borderRadius: 28,
                  objectFit: "cover",
                  boxShadow: `0 24px 60px ${accentColor}55`
                }}
              />
            )}

            {nowPlayingPanel === "lyrics" && (
              <div style={{ ...glassStyle, borderRadius: 24, padding: 20, height: 340, overflowY: "auto" }}>
                {loadingLyrics ? (
                  <div style={{ color: secondaryText, textAlign: "center", paddingTop: 120 }}>Fetching synced lyrics...</div>
                ) : lyrics.length === 0 ? (
                  <div style={{ color: secondaryText, textAlign: "center", paddingTop: 120 }}>No synced lyrics found for this track.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {lyrics.map((l, i) => (
                      <div
                        key={`${l.timestamp}-${i}`}
                        onClick={() => {
                          if (audioRef.current) audioRef.current.currentTime = l.timestamp;
                        }}
                        style={{
                          fontSize: i === activeLyricIndex ? 21 : 16,
                          fontWeight: i === activeLyricIndex ? 700 : 500,
                          color: i === activeLyricIndex ? primaryText : secondaryText,
                          cursor: "pointer"
                        }}
                      >
                        {l.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {nowPlayingPanel === "queue" && (
              <div style={{ ...glassStyle, borderRadius: 24, padding: 14, height: 340, overflowY: "auto" }}>
                {queue.map((t, i) => (
                  <TrackRow
                    key={`${t.id}-${i}`}
                    track={t}
                    active={i === currentIndex}
                    liked={isLiked(t)}
                    accent={accentColor}
                    primaryText={primaryText}
                    secondaryText={secondaryText}
                    onPlay={() => playTrack(t, queue)}
                    onToggleLike={() => toggleLike(t)}
                  />
                ))}
              </div>
            )}

            {nowPlayingPanel === "eq" && (
              <div style={{ ...glassStyle, borderRadius: 24, padding: 16, height: 340, overflowY: "auto" }}>
                <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14 }}>
                  {Object.keys(EQ_PRESETS).map((name) => (
                    <button
                      key={name}
                      onClick={() => {
                        setEqPreset(name);
                        setEqGains(EQ_PRESETS[name]);
                      }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 999,
                        border: "none",
                        background: eqPreset === name ? accentColor : "rgba(255,255,255,0.1)",
                        color: eqPreset === name ? (getLuminance(accentColor) > 0.65 ? "#000" : "#FFF") : primaryText,
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        cursor: "pointer"
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
                  {EQ_BANDS.map((freq, idx) => (
                    <div key={freq} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <span style={{ fontSize: 11, color: secondaryText }}>{eqGains[idx]}dB</span>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={eqGains[idx]}
                        onChange={(e) => {
                          const next = [...eqGains];
                          next[idx] = Number(e.target.value);
                          setEqGains(next);
                        }}
                        style={{ width: "100%" }}
                      />
                      <span style={{ fontSize: 11, fontWeight: 600 }}>{freq}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {currentTrack.title}
                </div>
                <div style={{ fontSize: 14, color: secondaryText }}>{currentTrack.artist}</div>
              </div>
              <button
                onClick={() => toggleLike(currentTrack)}
                style={{ background: "transparent", border: "none", color: isLiked(currentTrack) ? accentColor : primaryText, cursor: "pointer" }}
              >
                <Heart size={24} fill={isLiked(currentTrack) ? accentColor : "none"} />
              </button>
            </div>

            <div>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                value={currentTime}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                style={{ width: "100%" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: secondaryText }}>
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <button
                onClick={playPrev}
                style={{
                  ...glassStyle,
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  color: primaryText,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <SkipBack size={22} />
              </button>
              <button
                onClick={togglePlayPause}
                style={{
                  flex: 1,
                  height: 60,
                  borderRadius: 999,
                  border: "none",
                  background: "rgba(255,255,255,0.16)",
                  color: primaryText,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  fontSize: 17,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: `0 10px 30px ${accentColor}44`
                }}
              >
                {isPlaying ? <Pause size={22} /> : <Play size={22} />}
                <span>{isPlaying ? "Pause" : "Play"}</span>
              </button>
              <button
                onClick={playNext}
                style={{
                  ...glassStyle,
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  color: primaryText,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <SkipForward size={22} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr 1fr", gap: 10, alignItems: "center" }}>
              <button
                onClick={() => setIsShuffle(!isShuffle)}
                style={{
                  ...glassStyle,
                  height: 44,
                  borderRadius: 999,
                  color: isShuffle ? accentColor : primaryText,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <Shuffle size={18} />
              </button>
              <button
                onClick={() => setQualitySheetOpen(true)}
                style={{
                  ...glassStyle,
                  height: 44,
                  borderRadius: 999,
                  color: primaryText,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    padding: "2px 5px",
                    borderRadius: 4,
                    background: primaryText,
                    color: bgColor
                  }}
                >
                  HQ
                </span>
                <span>{activeQualityLabel}</span>
              </button>
              <button
                onClick={() => setRepeatMode(repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off")}
                style={{
                  ...glassStyle,
                  height: 44,
                  borderRadius: 999,
                  color: repeatMode === "off" ? primaryText : accentColor,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                {repeatMode === "one" ? <Repeat1 size={18} /> : <Repeat size={18} />}
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {(
                [
                  { id: "art", label: "Cover", Icon: Music2 },
                  { id: "lyrics", label: "Lyrics", Icon: Sparkles },
                  { id: "eq", label: "15-EQ", Icon: Sliders },
                  { id: "queue", label: "Queue", Icon: ListMusic }
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setNowPlayingPanel(id)}
                  style={{
                    ...glassStyle,
                    borderRadius: 14,
                    padding: "10px 6px",
                    color: nowPlayingPanel === id ? accentColor : primaryText,
                    fontSize: 12,
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    cursor: "pointer"
                  }}
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LastWave-style Streaming Quality Sheet */}
      {qualitySheetOpen && (
        <div
          onClick={() => setQualitySheetOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            background: "rgba(0,0,0,0.68)",
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            padding: 12
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              ...glassStyle,
              background: isLight ? "#F5F5F7" : "#151418",
              borderRadius: 28,
              width: "100%",
              maxWidth: 460,
              maxHeight: "88vh",
              overflowY: "auto",
              padding: "18px 18px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 12
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: `${accentColor}26`,
                  color: accentColor,
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 800,
                  fontSize: 13
                }}
              >
                HQ
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>Streaming Quality</div>
                <div style={{ fontSize: 12, color: secondaryText }}>
                  Select preferred audio resolution &amp; bit depth
                </div>
              </div>
              <button
                onClick={() => setQualitySheetOpen(false)}
                style={{ background: "transparent", border: "none", color: secondaryText, cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: secondaryText }}>
              Lossless streams provide bit-exact studio quality (FLAC/MP3). If your chosen quality is unavailable,
              nikAA automatically streams the highest available tier above/below it.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {QUALITY_TIERS.map((tier) => {
                const selected = streamingQuality === tier.id;
                return (
                  <button
                    key={tier.id}
                    onClick={() => {
                      setStreamingQuality(tier.id);
                      try {
                        localStorage.setItem("nikaa.quality", tier.id);
                      } catch {}
                      setQualitySheetOpen(false);
                      if (currentTrack) {
                        playTrack(currentTrack, queue, tier.id);
                      }
                    }}
                    style={{
                      textAlign: "left",
                      padding: "14px 16px",
                      borderRadius: 18,
                      border: selected ? `1.5px solid ${accentColor}` : "1px solid rgba(255,255,255,0.08)",
                      background: selected ? `${accentColor}24` : "rgba(255,255,255,0.05)",
                      color: primaryText,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      cursor: "pointer"
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 16 }}>{tier.title}</span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 6,
                            background: "rgba(255,255,255,0.12)",
                            color: primaryText
                          }}
                        >
                          {tier.badge}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: secondaryText, marginTop: 4 }}>
                        {tier.subtitle}
                      </div>
                    </div>
                    {selected && (
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          background: accentColor,
                          color: getLuminance(accentColor) > 0.65 ? "#000" : "#FFF",
                          display: "grid",
                          placeItems: "center",
                          fontWeight: 800,
                          fontSize: 13,
                          flexShrink: 0
                        }}
                      >
                        ✓
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrackRow({
  track,
  active,
  liked,
  accent,
  primaryText,
  secondaryText,
  onPlay,
  onToggleLike
}: {
  track: Track;
  active: boolean;
  liked: boolean;
  accent: string;
  primaryText: string;
  secondaryText: string;
  onPlay: () => void;
  onToggleLike: () => void;
}) {
  return (
    <div
      onClick={onPlay}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "8px 6px",
        borderRadius: 14,
        cursor: "pointer"
      }}
    >
      <img
        src={track.artwork}
        alt={track.title}
        style={{
          width: 48,
          height: 48,
          borderRadius: 10,
          objectFit: "cover",
          background: "rgba(255,255,255,0.08)"
        }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: 14,
            color: active ? accent : primaryText,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis"
          }}
        >
          {track.title}
        </div>
        <div
          style={{
            fontSize: 12,
            color: secondaryText,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis"
          }}
        >
          {track.artist} • {formatTime(track.duration)} • {track.source === "monochrome" ? "HiFi" : "320k"}
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleLike();
        }}
        style={{
          background: "transparent",
          border: "none",
          color: liked ? accent : secondaryText,
          cursor: "pointer",
          padding: 6
        }}
      >
        <Heart size={18} fill={liked ? accent : "none"} />
      </button>
    </div>
  );
}
