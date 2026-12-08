"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  FileText,
  Heart,
  Home,
  ListMusic,
  MessageSquareText,
  MoreVertical,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  User,
  X
} from "lucide-react";

interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  artwork: string;
}

interface LyricLine {
  timestamp: number;
  text: string;
}

type AudioQualityTier =
  | "flac24"
  | "flac16"
  | "obsidian_atmos"
  | "true_atmos"
  | "opus160"
  | "opus96"
  | "opus48";

const OBSIDIAN_QUALITIES: { id: AudioQualityTier; title: string; shortLabel: string }[] = [
  { id: "flac24", title: "Lossless FLAC 24 Bits", shortLabel: "FLAC 24 Bits" },
  { id: "flac16", title: "Lossless FLAC 16 Bits", shortLabel: "FLAC 16 Bits" },
  { id: "obsidian_atmos", title: "Obsidian Dolby Atmos", shortLabel: "Obsidian Atmos" },
  { id: "true_atmos", title: "True Dolby Atmos", shortLabel: "True Atmos" },
  { id: "opus160", title: "OPUS 160 kbps", shortLabel: "OPUS 160 kbps" },
  { id: "opus96", title: "OPUS 96 kbps", shortLabel: "OPUS 96 kbps" },
  { id: "opus48", title: "OPUS 48 kbps", shortLabel: "OPUS 48 kbps" }
];

const MOOD_PRESETS = [
  { id: "obsidian", name: "Obsidian", emoji: "🖤", bg: "#0B0B0E", accent: "#FFFFFF" },
  { id: "midnight", name: "Midnight", emoji: "🌑", bg: "#09090D", accent: "#7C5CFF" },
  { id: "ocean", name: "Calm Ocean", emoji: "🌊", bg: "#071E2E", accent: "#38BDF8" },
  { id: "sunset", name: "Warm Sunset", emoji: "🌅", bg: "#2A0F14", accent: "#FB7185" },
  { id: "forest", name: "Forest Zen", emoji: "🌿", bg: "#0A1F16", accent: "#34D399" },
  { id: "lavender", name: "Lavender Haze", emoji: "💜", bg: "#1B112B", accent: "#C084FC" },
  { id: "cyber", name: "Neon Cyber", emoji: "⚡", bg: "#0D0B26", accent: "#22D3EE" },
  { id: "velvet", name: "Rose Velvet", emoji: "🌹", bg: "#280B1C", accent: "#F472B6" }
];

const MOOD_CHIPS = ["Tollywood", "Telugu Hits", "Mass Beats", "Melody", "Chill", "Workout"];
const TOLLYWOOD_PLAYLISTS = [
  { title: "Tollywood Top 50", subtitle: "Trending Telugu Hits", query: "Tollywood Telugu hit songs 2026" },
  { title: "Telugu Mass Beats", subtitle: "High Energy & Folk", query: "Telugu mass folk songs" },
  { title: "Telugu Love & Melody", subtitle: "Romantic & Chill", query: "Telugu romantic melody songs" },
  { title: "Thaman & DSP Hits", subtitle: "Blockbuster Soundtracks", query: "Thaman Devi Sri Prasad Telugu hits" }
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
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function NikLosslessObsidianPage() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [tab, setTab] = useState<"home" | "explore" | "library" | "settings">("home");
  const [selectedMoodChip, setSelectedMoodChip] = useState("Tollywood");
  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [trending, setTrending] = useState<Track[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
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
  const [qualityModalOpen, setQualityModalOpen] = useState(false);
  const [streamingQuality, setStreamingQuality] = useState<AudioQualityTier>("flac24");
  const [activeQualityLabel, setActiveQualityLabel] = useState("FLAC 24 Bits");

  // Obsidian Settings
  const [obsidianLyricsGlow, setObsidianLyricsGlow] = useState(true);
  const [overlapDuration, setOverlapDuration] = useState(5);
  const [visualTransitions, setVisualTransitions] = useState(true);
  const [losslessAddonUrl, setLosslessAddonUrl] = useState("");
  const [addonSavedMsg, setAddonSavedMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [eqPreset, setEqPreset] = useState("Flat");
  const [eqGains, setEqGains] = useState<number[]>(EQ_PRESETS.Flat);

  // Mood Studio Theme State
  const [bgColor, setBgColor] = useState("#0B0B0E");
  const [accentColor, setAccentColor] = useState("#FFFFFF");
  const [glowIntensity, setGlowIntensity] = useState(0.35);
  const [glassOpacity, setGlassOpacity] = useState(0.14);
  const [hexInput, setHexInput] = useState("#0B0B0E");

  useEffect(() => {
    try {
      const savedBg = localStorage.getItem("nikaa.bg");
      const savedAccent = localStorage.getItem("nikaa.accent");
      const savedGlow = localStorage.getItem("nikaa.glow");
      const savedGlass = localStorage.getItem("nikaa.glass");
      const savedLiked = localStorage.getItem("nikaa.liked");
      const savedRecent = localStorage.getItem("nikaa.recent");
      const savedQuality = localStorage.getItem("nikaa.obsidianQuality") as AudioQualityTier | null;
      const savedOverlap = localStorage.getItem("nikaa.overlap");
      const savedAddon = localStorage.getItem("nikaa.losslessAddonUrl");
      if (savedAddon) setLosslessAddonUrl(savedAddon);
      if (savedBg) {
        setBgColor(savedBg);
        setHexInput(savedBg);
      }
      if (savedAccent) setAccentColor(savedAccent);
      if (savedGlow) setGlowIntensity(Number(savedGlow));
      if (savedGlass) setGlassOpacity(Number(savedGlass));
      if (savedLiked) setLikedTracks(JSON.parse(savedLiked));
      if (savedRecent) setRecentTracks(JSON.parse(savedRecent));
      if (savedQuality && OBSIDIAN_QUALITIES.some((q) => q.id === savedQuality)) {
        setStreamingQuality(savedQuality);
        setActiveQualityLabel(OBSIDIAN_QUALITIES.find((q) => q.id === savedQuality)!.shortLabel);
      }
      if (savedOverlap) setOverlapDuration(Number(savedOverlap));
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
      localStorage.setItem("nikaa.overlap", String(overlapDuration));
    } catch {
      // ignore
    }
  }, [bgColor, accentColor, glowIntensity, glassOpacity, overlapDuration]);

  const isLight = useMemo(() => getLuminance(bgColor) > 0.58, [bgColor]);
  const primaryText = isLight ? "rgba(12,12,18,0.92)" : "#FFFFFF";
  const secondaryText = isLight ? "rgba(12,12,18,0.62)" : "rgba(255,255,255,0.62)";
  const glassStyle: React.CSSProperties = {
    background: isLight
      ? `rgba(255, 255, 255, ${Math.max(0.45, glassOpacity + 0.25)})`
      : `rgba(34, 34, 40, ${Math.min(0.85, glassOpacity + 0.45)})`,
    backdropFilter: "blur(28px) saturate(160%)",
    WebkitBackdropFilter: "blur(28px) saturate(160%)",
    border: isLight ? "1px solid rgba(0,0,0,0.1)" : "1px solid rgba(255,255,255,0.12)",
    boxShadow: "0 16px 40px rgba(0,0,0,0.38)"
  };

  useEffect(() => {
    loadMoodFeed(selectedMoodChip);
  }, [selectedMoodChip]);

  async function loadMoodFeed(mood: string) {
    setLoadingFeed(true);
    try {
      const q1 = mood === "Tollywood" ? "Tollywood Telugu latest hit songs" : `Telugu ${mood} songs`;
      const q2 = mood === "Tollywood" ? "Telugu trending mass melody songs 2026" : `Tollywood ${mood} hits`;
      const [picksRes, trendRes] = await Promise.all([
        fetch(`/api/search?q=${encodeURIComponent(q1)}`),
        fetch(`/api/search?q=${encodeURIComponent(q2)}`)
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
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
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
    const tierObj = OBSIDIAN_QUALITIES.find((t) => t.id === qTier);
    setActiveQualityLabel(tierObj?.shortLabel || "FLAC 24 Bits");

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

    if (track.id.startsWith("local:")) {
      const localUrl = (track as Track & { localUrl?: string }).localUrl;
      if (localUrl && audioRef.current) {
        setActiveQualityLabel("Local Lossless");
        audioRef.current.src = localUrl;
        audioRef.current.load();
        await audioRef.current.play();
        setIsPlaying(true);
        setIsBuffering(false);
        return;
      }
    }

    try {
      const addonParam = losslessAddonUrl.trim()
        ? `&addonUrl=${encodeURIComponent(losslessAddonUrl.trim())}`
        : "";
      const res = await fetch(
        `/api/stream?id=${encodeURIComponent(track.id)}&title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}&quality=${qTier}${addonParam}`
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

  const remainingTime = Math.max(0, duration - currentTime);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: bgColor,
        color: primaryText,
        position: "relative",
        overflowX: "hidden",
        transition: visualTransitions ? "background-color 0.35s ease, color 0.25s ease" : "none",
        ["--accent" as string]: accentColor
      }}
    >
      {/* Ambient Obsidian / Mood Glow */}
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
            width: 460,
            height: 460,
            borderRadius: "50%",
            background: accentColor,
            opacity: glowIntensity * 0.28,
            filter: "blur(130px)",
            top: -120,
            left: -100
          }}
        />
      </div>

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

      <main
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 880,
          margin: "0 auto",
          padding: "20px 18px 140px"
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: secondaryText, fontWeight: 600, letterSpacing: 1 }}>
              NIK-LOSSLESS • OBSIDIAN ENGINE
            </div>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>
              nikAA
            </h1>
          </div>

          <button
            onClick={() => setQualityModalOpen(true)}
            style={{
              ...glassStyle,
              color: primaryText,
              borderRadius: 999,
              padding: "8px 14px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 13
            }}
          >
            <Sparkles size={14} />
            <span>{OBSIDIAN_QUALITIES.find((q) => q.id === streamingQuality)?.shortLabel}</span>
          </button>
        </header>

        {/* HOME TAB */}
        {tab === "home" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
              {MOOD_CHIPS.map((chip) => {
                const active = chip === selectedMoodChip;
                return (
                  <button
                    key={chip}
                    onClick={() => setSelectedMoodChip(chip)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 999,
                      border: active ? "none" : glassStyle.border,
                      background: active ? accentColor : glassStyle.background,
                      color: active ? (getLuminance(accentColor) > 0.65 ? "#000" : "#FFF") : primaryText,
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            <section>
              <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 12 }}>Tollywood Playlists</h2>
              <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 6 }}>
                {TOLLYWOOD_PLAYLISTS.map((pl) => (
                  <button
                    key={pl.title}
                    onClick={async () => {
                      setLoadingFeed(true);
                      try {
                        const res = await fetch(`/api/search?q=${encodeURIComponent(pl.query)}`);
                        const data = await res.json();
                        const list: Track[] = data.tracks || [];
                        setQuickPicks(list);
                        if (list[0]) playTrack(list[0], list);
                      } finally {
                        setLoadingFeed(false);
                      }
                    }}
                    style={{
                      ...glassStyle,
                      borderRadius: 20,
                      padding: 12,
                      width: 162,
                      flexShrink: 0,
                      textAlign: "left",
                      color: primaryText,
                      cursor: "pointer"
                    }}
                  >
                    <div
                      style={{
                        height: 82,
                        borderRadius: 14,
                        background: `linear-gradient(135deg, ${accentColor}88, rgba(255,255,255,0.08))`,
                        display: "grid",
                        placeItems: "center",
                        marginBottom: 8
                      }}
                    >
                      <ListMusic size={24} />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {pl.title}
                    </div>
                    <div style={{ fontSize: 11, color: secondaryText, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {pl.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {recentTracks.length > 0 && (
              <section>
                <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 12 }}>Recently Played</h2>
                <div style={{ display: "flex", gap: 14, overflowX: "auto", paddingBottom: 6 }}>
                  {recentTracks.slice(0, 10).map((track) => (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, recentTracks)}
                      style={{ width: 132, flexShrink: 0, cursor: "pointer" }}
                    >
                      <img
                        src={track.artwork}
                        alt={track.title}
                        style={{
                          width: 132,
                          height: 132,
                          borderRadius: 16,
                          objectFit: "cover",
                          background: "rgba(255,255,255,0.08)"
                        }}
                      />
                      <div style={{ marginTop: 8, fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {track.title}
                      </div>
                      <div style={{ fontSize: 12, color: secondaryText, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {track.artist}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <h2 style={{ fontSize: 19, fontWeight: 700, margin: 0 }}>Quick Picks</h2>
                {loadingFeed && <span style={{ fontSize: 12, color: secondaryText }}>Loading...</span>}
              </div>
              <div style={{ ...glassStyle, borderRadius: 22, padding: 10, display: "flex", flexDirection: "column", gap: 4 }}>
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
              <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 12 }}>Trending</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(156px, 1fr))", gap: 14 }}>
                {trending.slice(0, 8).map((track) => (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, trending)}
                    style={{ ...glassStyle, borderRadius: 20, padding: 10, cursor: "pointer" }}
                  >
                    <img
                      src={track.artwork}
                      alt={track.title}
                      style={{ width: "100%", aspectRatio: "1/1", borderRadius: 14, objectFit: "cover" }}
                    />
                    <div style={{ marginTop: 8, fontWeight: 600, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {track.title}
                    </div>
                    <div style={{ fontSize: 12, color: secondaryText, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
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
              style={{ ...glassStyle, borderRadius: 18, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10 }}
            >
              <Search size={18} color={secondaryText} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, artists, albums..."
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: primaryText, fontSize: 15 }}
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

            {searching ? (
              <div style={{ padding: 40, textAlign: "center", color: secondaryText }}>Searching...</div>
            ) : searchResults.length > 0 ? (
              <div style={{ ...glassStyle, borderRadius: 22, padding: 10, display: "flex", flexDirection: "column", gap: 4 }}>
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
              <div style={{ ...glassStyle, borderRadius: 22, padding: 30, textAlign: "center", color: secondaryText }}>
                Search any track to play on nik-lossless.
              </div>
            )}
          </div>
        )}

        {/* LIBRARY TAB */}
        {tab === "library" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Liked Songs ({likedTracks.length})</h2>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  ...glassStyle,
                  borderRadius: 999,
                  padding: "8px 14px",
                  color: primaryText,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                + Play Local FLAC
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.flac,.wav,.m4a,.mp3,.ogg"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const objectUrl = URL.createObjectURL(file);
                  const localTrack = {
                    id: `local:${Date.now()}`,
                    title: file.name.replace(/\.[^/.]+$/, ""),
                    artist: "Local Device File",
                    duration: 210,
                    artwork: "",
                    localUrl: objectUrl
                  } as Track & { localUrl: string };
                  playTrack(localTrack, [localTrack, ...likedTracks]);
                }}
              />
            </div>
            <div style={{ ...glassStyle, borderRadius: 22, padding: 10 }}>
              {likedTracks.length === 0 ? (
                <div style={{ padding: 24, textAlign: "center", color: secondaryText }}>
                  Tap + or Heart on any song to save it here.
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

        {/* SETTINGS & MOOD TAB (Obsidian Style) */}
        {tab === "settings" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, color: secondaryText }}>
              APP SETTINGS
            </div>

            <div style={{ ...glassStyle, borderRadius: 24, padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Audio Quality Row */}
              <button
                onClick={() => setQualityModalOpen(true)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: primaryText,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  padding: 0,
                  textAlign: "left"
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>Audio Quality</div>
                  <div style={{ fontSize: 12, color: secondaryText }}>
                    {OBSIDIAN_QUALITIES.find((q) => q.id === streamingQuality)?.title}
                  </div>
                </div>
                <span style={{ fontSize: 12, padding: "5px 10px", borderRadius: 999, background: "rgba(255,255,255,0.1)" }}>
                  Change
                </span>
              </button>

              {/* Obsidian Lyrics Toggle */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>Obsidian Lyrics</div>
                  <div style={{ fontSize: 12, color: secondaryText }}>Premium rain and glow effects</div>
                </div>
                <input
                  type="checkbox"
                  checked={obsidianLyricsGlow}
                  onChange={(e) => setObsidianLyricsGlow(e.target.checked)}
                  style={{ width: 20, height: 20 }}
                />
              </div>

              {/* Overlap Duration */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>Overlap Duration</span>
                  <span style={{ fontSize: 12, padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,0.1)" }}>
                    {overlapDuration}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={overlapDuration}
                  onChange={(e) => setOverlapDuration(Number(e.target.value))}
                />
              </div>

              {/* Visual Transitions */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>Visual Transitions</div>
                  <div style={{ fontSize: 12, color: secondaryText }}>Animated cover flow, lyrics glide</div>
                </div>
                <input
                  type="checkbox"
                  checked={visualTransitions}
                  onChange={(e) => setVisualTransitions(e.target.checked)}
                  style={{ width: 20, height: 20 }}
                />
              </div>

              {/* LastWave Lossless Addon URL */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 6, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>LastWave Lossless Addon URL</div>
                  <div style={{ fontSize: 12, color: secondaryText }}>
                    Paste your personal Lossless Addon / ClashFLAC URL for 24-bit FLAC streaming.
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={losslessAddonUrl}
                    onChange={(e) => setLosslessAddonUrl(e.target.value)}
                    placeholder="https://your-lossless-addon.example.com"
                    style={{
                      flex: 1,
                      padding: "9px 12px",
                      borderRadius: 12,
                      border: glassStyle.border,
                      background: "rgba(255,255,255,0.06)",
                      color: primaryText,
                      fontSize: 13
                    }}
                  />
                  <button
                    onClick={() => {
                      try {
                        localStorage.setItem("nikaa.losslessAddonUrl", losslessAddonUrl.trim());
                        setAddonSavedMsg("Saved!");
                        setTimeout(() => setAddonSavedMsg(null), 2500);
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
                    Save
                  </button>
                </div>
                {addonSavedMsg && <span style={{ fontSize: 12, color: accentColor }}>{addonSavedMsg}</span>}
              </div>
            </div>

            {/* Mood Studio */}
            <div style={{ ...glassStyle, borderRadius: 24, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Mood Background Color</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 14 }}>Custom Background</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => {
                    setBgColor(e.target.value);
                    setHexInput(e.target.value.toUpperCase());
                  }}
                  style={{ width: 46, height: 32, border: "none", background: "transparent", cursor: "pointer" }}
                />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={hexInput}
                  onChange={(e) => setHexInput(e.target.value)}
                  placeholder="#0B0B0E"
                  style={{
                    flex: 1,
                    padding: "8px 12px",
                    borderRadius: 12,
                    border: glassStyle.border,
                    background: "rgba(255,255,255,0.06)",
                    color: primaryText,
                    fontFamily: "monospace"
                  }}
                />
                <button
                  onClick={() => {
                    if (/^#[0-9A-Fa-f]{6}$/.test(hexInput.trim())) setBgColor(hexInput.trim());
                  }}
                  style={{
                    padding: "8px 16px",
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
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                {MOOD_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setBgColor(p.bg);
                      setAccentColor(p.accent);
                      setHexInput(p.bg);
                    }}
                    style={{
                      padding: 10,
                      borderRadius: 14,
                      border: glassStyle.border,
                      background: "rgba(255,255,255,0.05)",
                      color: primaryText,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    <span style={{ width: 18, height: 18, borderRadius: "50%", background: p.bg, border: `2px solid ${p.accent}` }} />
                    <span>{p.emoji} {p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Error Toast */}
      {errorMsg && (
        <div
          style={{
            position: "fixed",
            bottom: 92,
            left: "50%",
            transform: "translateX(-50%)",
            width: "calc(100% - 28px)",
            maxWidth: 520,
            zIndex: 30,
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
          <button onClick={() => setErrorMsg(null)} style={{ background: "transparent", border: "none", color: primaryText, cursor: "pointer" }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Obsidian Floating Pill Nav + Circular Album Art Bubble */}
      <div
        style={{
          position: "fixed",
          bottom: 16,
          left: "50%",
          transform: "translateX(-50%)",
          width: "calc(100% - 28px)",
          maxWidth: 460,
          zIndex: 25,
          display: "flex",
          alignItems: "center",
          gap: 12
        }}
      >
        <nav
          style={{
            ...glassStyle,
            flex: 1,
            borderRadius: 999,
            padding: "6px 8px",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 4
          }}
        >
          {(
            [
              { id: "home", Icon: Home },
              { id: "explore", Icon: Search },
              { id: "library", Icon: FileText },
              { id: "settings", Icon: User }
            ] as const
          ).map(({ id, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                style={{
                  height: 46,
                  borderRadius: 999,
                  border: "none",
                  background: active ? "rgba(255,255,255,0.14)" : "transparent",
                  color: active ? primaryText : secondaryText,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <Icon size={20} />
              </button>
            );
          })}
        </nav>

        <button
          onClick={() => {
            if (currentTrack) setNowPlayingOpen(true);
            else if (quickPicks[0]) playTrack(quickPicks[0], quickPicks);
          }}
          style={{
            ...glassStyle,
            width: 58,
            height: 58,
            borderRadius: "50%",
            padding: 3,
            cursor: "pointer",
            flexShrink: 0,
            overflow: "hidden",
            display: "grid",
            placeItems: "center"
          }}
          title={currentTrack ? `Now Playing: ${currentTrack.title}` : "Open Player"}
        >
          {currentTrack?.artwork ? (
            <img
              src={currentTrack.artwork}
              alt={currentTrack.title}
              style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
            />
          ) : (
            <Palette size={22} color={primaryText} />
          )}
        </button>
      </div>

      {/* Obsidian Full-Bleed Now Playing Screen */}
      {nowPlayingOpen && currentTrack && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            backgroundColor: bgColor,
            display: "flex",
            flexDirection: "column",
            overflowY: "auto"
          }}
        >
          {/* Full-bleed Top Artwork with Bottom Fade */}
          <div style={{ position: "relative", width: "100%", maxWidth: 480, margin: "0 auto", flexShrink: 0 }}>
            {nowPlayingPanel === "art" ? (
              <div style={{ position: "relative", width: "100%", aspectRatio: "1/1" }}>
                <img
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: `linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, transparent 35%, ${bgColor} 100%)`
                  }}
                />
              </div>
            ) : (
              <div style={{ padding: "64px 20px 16px" }}>
                {nowPlayingPanel === "lyrics" && (
                  <div
                    style={{
                      ...glassStyle,
                      borderRadius: 24,
                      padding: 20,
                      height: 330,
                      overflowY: "auto",
                      boxShadow: obsidianLyricsGlow ? `0 0 40px ${accentColor}33` : undefined
                    }}
                  >
                    {loadingLyrics ? (
                      <div style={{ color: secondaryText, textAlign: "center", paddingTop: 120 }}>Fetching lyrics...</div>
                    ) : lyrics.length === 0 ? (
                      <div style={{ color: secondaryText, textAlign: "center", paddingTop: 120 }}>No synced lyrics found.</div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        {lyrics.map((l, i) => (
                          <div
                            key={`${l.timestamp}-${i}`}
                            onClick={() => {
                              if (audioRef.current) audioRef.current.currentTime = l.timestamp;
                            }}
                            style={{
                              fontSize: i === activeLyricIndex ? 22 : 16,
                              fontWeight: i === activeLyricIndex ? 800 : 500,
                              color: i === activeLyricIndex ? primaryText : secondaryText,
                              textShadow: obsidianLyricsGlow && i === activeLyricIndex ? `0 0 18px ${accentColor}` : "none",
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
                  <div style={{ ...glassStyle, borderRadius: 24, padding: 14, height: 330, overflowY: "auto" }}>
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
                  <div style={{ ...glassStyle, borderRadius: 24, padding: 16, height: 330, overflowY: "auto" }}>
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
            )}

            {/* Floating Close Button */}
            <button
              onClick={() => setNowPlayingOpen(false)}
              style={{
                position: "absolute",
                top: 16,
                left: 16,
                ...glassStyle,
                width: 38,
                height: 38,
                borderRadius: "50%",
                color: primaryText,
                display: "grid",
                placeItems: "center",
                cursor: "pointer"
              }}
            >
              <ChevronDown size={20} />
            </button>
          </div>

          {/* Bottom Controls */}
          <div style={{ width: "100%", maxWidth: 480, margin: "0 auto", padding: "8px 24px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 24, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {currentTrack.title}
                </div>
                <div style={{ fontSize: 15, color: secondaryText, marginTop: 2 }}>{currentTrack.artist}</div>
              </div>
              <button
                onClick={() => setQualityModalOpen(true)}
                style={{
                  ...glassStyle,
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  color: primaryText,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0
                }}
              >
                <MoreVertical size={18} />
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: secondaryText, marginTop: 4 }}>
                <span>{formatTime(currentTime)}</span>
                <button
                  onClick={() => setQualityModalOpen(true)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: primaryText,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  {activeQualityLabel}
                </button>
                <span>-{formatTime(remainingTime)}</span>
              </div>
            </div>

            {/* Play / Pause Circular White Button + Prev / Next */}
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 36 }}>
              <button onClick={playPrev} style={{ background: "transparent", border: "none", color: primaryText, cursor: "pointer" }}>
                <SkipBack size={30} fill={primaryText} />
              </button>
              <button
                onClick={togglePlayPause}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  border: "none",
                  background: "#FFFFFF",
                  color: "#0B0B0E",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  boxShadow: "0 12px 32px rgba(0,0,0,0.45)"
                }}
              >
                {isPlaying ? <Pause size={30} fill="#0B0B0E" /> : <Play size={30} fill="#0B0B0E" />}
              </button>
              <button onClick={playNext} style={{ background: "transparent", border: "none", color: primaryText, cursor: "pointer" }}>
                <SkipForward size={30} fill={primaryText} />
              </button>
            </div>

            {/* Bottom 4 Icons: Lyrics, +, Queue, EQ */}
            <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center", paddingTop: 6 }}>
              <button
                onClick={() => setNowPlayingPanel(nowPlayingPanel === "lyrics" ? "art" : "lyrics")}
                style={{ background: "transparent", border: "none", color: nowPlayingPanel === "lyrics" ? accentColor : secondaryText, cursor: "pointer" }}
              >
                <MessageSquareText size={20} />
              </button>
              <button
                onClick={() => toggleLike(currentTrack)}
                style={{ background: "transparent", border: "none", color: isLiked(currentTrack) ? accentColor : secondaryText, cursor: "pointer" }}
              >
                {isLiked(currentTrack) ? <Heart size={20} fill={accentColor} /> : <Plus size={22} />}
              </button>
              <button
                onClick={() => setNowPlayingPanel(nowPlayingPanel === "queue" ? "art" : "queue")}
                style={{ background: "transparent", border: "none", color: nowPlayingPanel === "queue" ? accentColor : secondaryText, cursor: "pointer" }}
              >
                <ListMusic size={20} />
              </button>
              <button
                onClick={() => setNowPlayingPanel(nowPlayingPanel === "eq" ? "art" : "eq")}
                style={{ background: "transparent", border: "none", color: nowPlayingPanel === "eq" ? accentColor : secondaryText, cursor: "pointer" }}
              >
                <Sliders size={20} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Obsidian Audio Quality Dialog */}
      {qualityModalOpen && (
        <div
          onClick={() => setQualityModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            background: "rgba(0,0,0,0.72)",
            backdropFilter: "blur(12px)",
            display: "grid",
            placeItems: "center",
            padding: 18
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#26262A",
              color: "#FFFFFF",
              borderRadius: 28,
              width: "100%",
              maxWidth: 360,
              padding: "22px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 24px 64px rgba(0,0,0,0.6)"
            }}
          >
            <div style={{ fontSize: 19, fontWeight: 800, textAlign: "center", marginBottom: 10 }}>
              Audio Quality
            </div>

            {OBSIDIAN_QUALITIES.map((q) => {
              const selected = streamingQuality === q.id;
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setStreamingQuality(q.id);
                    setActiveQualityLabel(q.shortLabel);
                    try {
                      localStorage.setItem("nikaa.obsidianQuality", q.id);
                    } catch {}
                    setQualityModalOpen(false);
                    if (currentTrack) {
                      playTrack(currentTrack, queue, q.id);
                    }
                  }}
                  style={{
                    background: selected ? "rgba(255,255,255,0.14)" : "transparent",
                    border: "none",
                    borderRadius: 14,
                    padding: "13px 14px",
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    cursor: "pointer",
                    fontSize: 15,
                    fontWeight: selected ? 700 : 500,
                    textAlign: "left"
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      border: selected ? "2px solid #D0C9C0" : "2px solid rgba(255,255,255,0.45)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0
                    }}
                  >
                    {selected && (
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#D0C9C0" }} />
                    )}
                  </span>
                  <span>{q.title}</span>
                </button>
              );
            })}

            <div style={{ display: "flex", justifyContent: "space-around", paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: 6 }}>
              <button
                onClick={() => setIsShuffle(!isShuffle)}
                style={{ background: "transparent", border: "none", color: isShuffle ? "#D0C9C0" : "rgba(255,255,255,0.6)", display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}
              >
                <Shuffle size={15} /> Shuffle
              </button>
              <button
                onClick={() => setRepeatMode(repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off")}
                style={{ background: "transparent", border: "none", color: repeatMode === "off" ? "rgba(255,255,255,0.6)" : "#D0C9C0", display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}
              >
                {repeatMode === "one" ? <Repeat1 size={15} /> : <Repeat size={15} />} Repeat ({repeatMode})
              </button>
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
      style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 6px", borderRadius: 14, cursor: "pointer" }}
    >
      <img
        src={track.artwork}
        alt={track.title}
        style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover", background: "rgba(255,255,255,0.08)" }}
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
        <div style={{ fontSize: 12, color: secondaryText, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {track.artist} • {formatTime(track.duration)}
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleLike();
        }}
        style={{ background: "transparent", border: "none", color: liked ? accent : secondaryText, cursor: "pointer", padding: 6 }}
      >
        <Heart size={18} fill={liked ? accent : "none"} />
      </button>
    </div>
  );
}
