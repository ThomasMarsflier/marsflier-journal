"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Disc3,
  ExternalLink,
  FolderPlus,
  Headphones,
  Heart,
  ListMusic,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { GuestTrackRow } from "@/app/api/community/tracks/route";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
import { AppleMusicSearchBox } from "@/components/music/AppleMusicSearchBox";
import { GuestMusicSubpanel } from "@/components/music/GuestMusicSubpanel";
import { MusicTrackCard, toAppleMusicEmbedUrl } from "@/components/music/MusicTrackCard";
import { useGlobalMusic } from "@/components/providers/GlobalMusicProvider";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useColumnCount } from "@/lib/hooks";
import { EASE } from "@/lib/motion";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

type MusicFilter = "all" | "pinned" | "playable";

type MusicGridItem =
  | { kind: "turntable"; key: string }
  | { kind: "track"; key: string; track: FavoriteTrack; trackIndex: number };

function formatClock(sec: number) {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MusicPanel({
  tracks: initialTracks,
  onOpenReaderPass,
}: {
  tracks: FavoriteTrack[];
  onOpenReaderPass?: () => void;
}) {
  const colCount = useColumnCount();
  const { theme } = useTheme();
  const { user, isAdmin } = useReaderAuth();
  const globalMusic = useGlobalMusic();

  const [musicSpace, setMusicSpace] = useState<"curator" | "guest">("curator");
  const [guestTracks, setGuestTracks] = useState<GuestTrackRow[]>([]);
  const [guestMissingTable, setGuestMissingTable] = useState(false);
  const [collectingCuratorTrack, setCollectingCuratorTrack] = useState(false);
  const [collectNotice, setCollectNotice] = useState<string | null>(null);

  // 馆主自定义多歌单
  const [curatorPlaylist, setCuratorPlaylist] = useState<string>("__all__");
  const [customCuratorPlaylists, setCustomCuratorPlaylists] = useState<string[]>([]);
  const [creatingCuratorPl, setCreatingCuratorPl] = useState(false);
  const [newCuratorPlName, setNewCuratorPlName] = useState("");
  const [renamingCuratorPl, setRenamingCuratorPl] = useState(false);
  const [renameCuratorDraft, setRenameCuratorDraft] = useState("");

  const [tracks, setTracks] = useState<FavoriteTrack[]>(initialTracks);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(
    globalMusic.activeTrack?.id ?? initialTracks[0]?.id ?? null,
  );

  const [filter, setFilter] = useState<MusicFilter>("all");
  const [hoveredFilter, setHoveredFilter] = useState<MusicFilter | null>(null);
  const [localQuery, setLocalQuery] = useState("");
  const [showAppleSearch, setShowAppleSearch] = useState(false);
  const [showFullPlayer, setShowFullPlayer] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/community/tracks")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.tracks)) setGuestTracks(data.tracks);
        setGuestMissingTable(Boolean(data.missingTable));
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, []);

  const curatorPlaylists = useMemo(() => {
    const set = new Set<string>();
    for (const t of tracks) {
      set.add(t.playlist_name?.trim() || "默认歌单");
    }
    if (set.size === 0) set.add("默认歌单");
    for (const name of customCuratorPlaylists) set.add(name);
    return Array.from(set);
  }, [tracks, customCuratorPlaylists]);

  const handleCreateCuratorPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCuratorPlName.trim().slice(0, 32);
    if (!cleaned) return;
    setCustomCuratorPlaylists((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setCuratorPlaylist(cleaned);
    setNewCuratorPlName("");
    setCreatingCuratorPl(false);
  };

  const handleRenameCuratorPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextName = renameCuratorDraft.trim().slice(0, 32);
    if (!nextName || curatorPlaylist === "__all__" || nextName === curatorPlaylist) {
      setRenamingCuratorPl(false);
      return;
    }
    const oldName = curatorPlaylist;
    const res = await fetch("/api/admin/music/playlist", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename", oldName, newName: nextName }),
    });
    if (res.ok) {
      setCustomCuratorPlaylists((prev) => prev.map((p) => (p === oldName ? nextName : p)));
      setTracks((prev) =>
        prev.map((t) =>
          (t.playlist_name?.trim() || "默认歌单") === oldName ? { ...t, playlist_name: nextName } : t,
        ),
      );
      setCuratorPlaylist(nextName);
    }
    setRenamingCuratorPl(false);
  };

  const handleMoveTrackToPlaylist = async (trackId: string, targetPlaylist: string) => {
    const res = await fetch("/api/admin/music/playlist", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "move", trackId, newName: targetPlaylist }),
    });
    if (res.ok) {
      setTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, playlist_name: targetPlaylist } : t)),
      );
      setCollectNotice(`已移入馆主歌单「${targetPlaylist}」`);
      window.setTimeout(() => setCollectNotice(null), 2200);
    }
  };

  const handleCollectActiveToGuest = async () => {
    if (!activeTrack) return;
    if (!user) {
      onOpenReaderPass?.();
      return;
    }
    setCollectingCuratorTrack(true);
    try {
      const res = await fetch("/api/community/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeTrack.title,
          artist: activeTrack.artist,
          album: activeTrack.album,
          cover_url: activeTrack.cover_url,
          audio_url: activeTrack.audio_url,
          external_url: activeTrack.external_url,
          note: "收藏自馆主私藏黑胶",
        }),
      });
      const data = await res.json();
      if (res.ok && data.track) {
        setGuestTracks((prev) => [data.track as GuestTrackRow, ...prev]);
        setCollectNotice(`已收藏《${activeTrack.title}》到访客黑胶`);
        window.setTimeout(() => setCollectNotice(null), 2600);
      }
    } finally {
      setCollectingCuratorTrack(false);
    }
  };

  // 将当前曲库同步到全局播放器队列
  useEffect(() => {
    if (tracks.length > 0) {
      globalMusic.setPlaylist(tracks);
    }
  }, [tracks, globalMusic]);

  const activeIndex = useMemo(() => {
    if (tracks.length === 0) return 0;
    const currentId = globalMusic.activeTrack?.id ?? selectedTrackId;
    const idx = tracks.findIndex((t) => t.id === currentId);
    return idx >= 0 ? idx : 0;
  }, [tracks, globalMusic.activeTrack?.id, selectedTrackId]);

  const activeTrack = tracks[activeIndex] ?? null;
  const isPlaying =
    Boolean(activeTrack && globalMusic.activeTrack?.id === activeTrack.id) &&
    globalMusic.isPlaying;
  const muted = globalMusic.muted;
  const currentTime =
    activeTrack && globalMusic.activeTrack?.id === activeTrack.id ? globalMusic.currentTime : 0;
  const duration =
    activeTrack && globalMusic.activeTrack?.id === activeTrack.id ? globalMusic.duration : 0;

  const appleEmbedUrl = useMemo(
    () => toAppleMusicEmbedUrl(activeTrack?.external_url, theme),
    [activeTrack?.external_url, theme],
  );

  const handleCollected = (saved: FavoriteTrack) => {
    setTracks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
    setSelectedTrackId(saved.id);
  };

  const togglePlayActive = () => {
    if (!activeTrack?.audio_url) return;
    if (globalMusic.activeTrack?.id === activeTrack.id) {
      globalMusic.togglePlay();
    } else {
      globalMusic.playTrack(activeTrack, tracks);
    }
  };

  const handleCardSelect = (track: FavoriteTrack) => {
    setSelectedTrackId(track.id);
    if (showFullPlayer) {
      globalMusic.pauseAudio();
      return;
    }
    if (track.audio_url) {
      globalMusic.playTrack(track, tracks);
    }
  };

  const stepTrack = (delta: number) => {
    if (tracks.length <= 1) return;
    const nextIdx = (activeIndex + delta + tracks.length) % tracks.length;
    const nextTrack = tracks[nextIdx];
    setSelectedTrackId(nextTrack.id);
    if (isPlaying && nextTrack.audio_url) {
      globalMusic.playTrack(nextTrack, tracks);
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    globalMusic.seekRatio(ratio);
  };

  const pinnedCount = useMemo(() => tracks.filter((t) => t.is_pinned).length, [tracks]);
  const playableCount = useMemo(() => tracks.filter((t) => Boolean(t.audio_url)).length, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      if (curatorPlaylist !== "__all__" && (t.playlist_name?.trim() || "默认歌单") !== curatorPlaylist) {
        return false;
      }
      if (filter === "pinned" && !t.is_pinned) return false;
      if (filter === "playable" && !t.audio_url) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album?.toLowerCase().includes(q) ?? false) ||
        (t.mood?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tracks, curatorPlaylist, filter, localQuery]);

  // 分配到 4 列错位画廊：首卡固定为反色旋转黑胶唱机卡
  const columns = useMemo(() => {
    const items: MusicGridItem[] = [];
    if (tracks.length > 0) {
      items.push({ kind: "turntable", key: "turntable-card" });
    }
    filteredTracks.forEach((track, idx) => {
      items.push({ kind: "track", key: track.id, track, trackIndex: idx });
    });

    const cols: MusicGridItem[][] = Array.from({ length: colCount }, () => []);
    items.forEach((item, index) => {
      cols[index % colCount].push(item);
    });
    return cols;
  }, [tracks.length, filteredTracks, colCount]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-6"
    >
      {/* 双子界面切换：馆主私藏（CURATOR'S VINYL） vs 访客黑胶（GUEST VINYL） */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
        <div className="inline-flex rounded-full border border-subtle bg-card p-1">
          <button
            type="button"
            onClick={() => setMusicSpace("curator")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all",
              musicSpace === "curator"
                ? "bg-ink text-canvas shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <Disc3 className="size-3.5" />
            <span>馆主私藏</span>
            <span className="font-mono text-[10px] opacity-75">CURATOR ({tracks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMusicSpace("guest")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all",
              musicSpace === "guest"
                ? "bg-ink text-canvas shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <Heart className="size-3.5" />
            <span>访客黑胶</span>
            <span className="font-mono text-[10px] opacity-75">GUEST ({guestTracks.length})</span>
          </button>
        </div>

        {musicSpace === "curator" && activeTrack && (
          <button
            type="button"
            disabled={collectingCuratorTrack}
            onClick={() => {
              void handleCollectActiveToGuest();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-[12px] font-medium text-accent transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
          >
            <Heart className="size-3.5" />
            <span>{collectNotice || `收藏《${activeTrack.title}》到访客黑胶`}</span>
          </button>
        )}
      </div>

      {musicSpace === "guest" ? (
        <GuestMusicSubpanel
          guestTracks={guestTracks}
          missingTable={guestMissingTable}
          onAdded={(t) => setGuestTracks((prev) => [t, ...prev])}
          onRemoved={(id) => setGuestTracks((prev) => prev.filter((x) => x.id !== id))}
          onTracksUpdated={setGuestTracks}
          onOpenReaderPass={onOpenReaderPass}
        />
      ) : (
        <>
          {/* 馆主自定义多歌单切换栏 */}
          <div className="flex flex-wrap items-center gap-2 rounded-[18px] border border-subtle bg-card/75 px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              <ListMusic className="size-3.5 text-accent" />
              <span>馆主歌单：</span>
            </span>

            <button
              type="button"
              onClick={() => setCuratorPlaylist("__all__")}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] transition-colors",
                curatorPlaylist === "__all__"
                  ? "bg-ink font-medium text-canvas"
                  : "bg-canvas text-muted hover:text-ink",
              )}
            >
              全部 ({tracks.length})
            </button>

            {curatorPlaylists.map((pl) => {
              const cnt = tracks.filter((t) => (t.playlist_name?.trim() || "默认歌单") === pl).length;
              return (
                <button
                  key={pl}
                  type="button"
                  onClick={() => setCuratorPlaylist(pl)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[12px] transition-colors",
                    curatorPlaylist === pl
                      ? "bg-ink font-medium text-canvas"
                      : "bg-canvas text-muted hover:text-ink",
                  )}
                >
                  {pl} ({cnt})
                </button>
              );
            })}

            {isAdmin && (
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                {activeTrack && curatorPlaylists.length > 0 && (
                  <select
                    aria-label="归入歌单"
                    value={activeTrack.playlist_name?.trim() || "默认歌单"}
                    onChange={(e) => {
                      void handleMoveTrackToPlaylist(activeTrack.id, e.target.value);
                    }}
                    className="rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11.5px] text-ink focus:border-accent focus:outline-none"
                  >
                    {curatorPlaylists.map((pl) => (
                      <option key={pl} value={pl}>
                        当前曲目归入：{pl}
                      </option>
                    ))}
                  </select>
                )}

                {curatorPlaylist !== "__all__" && !renamingCuratorPl && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenameCuratorDraft(curatorPlaylist);
                      setRenamingCuratorPl(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11.5px] text-muted hover:text-ink"
                  >
                    <Pencil className="size-3" />
                    <span>重命名</span>
                  </button>
                )}

                {!creatingCuratorPl ? (
                  <button
                    type="button"
                    onClick={() => setCreatingCuratorPl(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11.5px] font-medium text-accent hover:bg-accent hover:text-[#171412]"
                  >
                    <FolderPlus className="size-3" />
                    <span>新建歌单</span>
                  </button>
                ) : (
                  <form onSubmit={handleCreateCuratorPlaylist} className="flex items-center gap-1">
                    <input
                      type="text"
                      autoFocus
                      maxLength={32}
                      value={newCuratorPlName}
                      onChange={(e) => setNewCuratorPlName(e.target.value)}
                      placeholder="新歌单名称…"
                      className="w-28 rounded-full border border-accent bg-canvas px-2.5 py-1 text-[11.5px] text-ink focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="grid size-6 place-items-center rounded-full bg-ink text-canvas hover:bg-accent hover:text-[#171412]"
                    >
                      <Check className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatingCuratorPl(false)}
                      className="grid size-6 place-items-center rounded-full border border-subtle text-muted"
                    >
                      <X className="size-3" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {renamingCuratorPl && isAdmin && (
            <form
              onSubmit={handleRenameCuratorPlaylist}
              className="flex flex-wrap items-center gap-2 rounded-[16px] border border-accent/35 bg-accent/[0.06] px-4 py-2 text-[12px]"
            >
              <span className="text-muted">重命名馆主歌单「{curatorPlaylist}」为：</span>
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={renameCuratorDraft}
                onChange={(e) => setRenameCuratorDraft(e.target.value)}
                className="rounded-full border border-subtle bg-canvas px-3 py-1 text-[12px] text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-full bg-ink px-3 py-1 text-canvas hover:bg-accent hover:text-[#171412]"
              >
                保存
              </button>
              <button
                type="button"
                onClick={() => setRenamingCuratorPl(false)}
                className="rounded-full border border-subtle px-3 py-1 text-muted"
              >
                取消
              </button>
            </form>
          )}

          {/* 极简工具栏：液态玻璃筛选胶囊 + Apple Music 搜歌展开按钮 + 站内歌单检索 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            onMouseLeave={() => setHoveredFilter(null)}
            className="liquid-glass-surface flex flex-wrap items-center gap-1 rounded-full p-1 text-[12px]"
          >
            {(
              [
                ["all", `全部 (${tracks.length})`],
                ...(pinnedCount > 0 ? ([["pinned", `精选 (${pinnedCount})`]] as const) : []),
                ...(playableCount > 0 ? ([["playable", `可试听 (${playableCount})`]] as const) : []),
              ] as const
            ).map(([k, label]) => {
              const lensOn = (hoveredFilter ?? filter) === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  onMouseEnter={() => setHoveredFilter(k)}
                  onFocus={() => setHoveredFilter(k)}
                  className={cn(
                    "font-display relative rounded-full px-3 py-1 font-bold tracking-[0.05em] transition-colors",
                    lensOn ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {lensOn && (
                    <motion.span
                      layoutId="music-filter-liquid"
                      transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.65 }}
                      className="liquid-glass-lens pointer-events-none absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative">{label}</span>
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAppleSearch((prev) => !prev)}
              className={cn(
                "liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] transition-colors",
                showAppleSearch
                  ? "border-accent/55 text-accent"
                  : "text-ink hover:border-accent/45 hover:text-accent",
              )}
            >
              {showAppleSearch ? (
                <X className="size-3.5" strokeWidth={1.8} />
              ) : (
                <Plus className="size-3.5 text-accent" strokeWidth={2} />
              )}
              <span>Apple Music 搜歌收藏</span>
            </button>
          )}

          {appleEmbedUrl && (
            <button
              type="button"
              onClick={() => {
                if (!showFullPlayer) {
                  globalMusic.pauseAudio();
                }
                setShowFullPlayer((prev) => !prev);
              }}
              className={cn(
                "liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] transition-colors",
                showFullPlayer
                  ? "border-accent/55 text-accent"
                  : "text-ink hover:border-accent/45 hover:text-accent",
              )}
            >
              <Headphones className="size-3.5 text-accent" strokeWidth={1.8} />
              <span>{showFullPlayer ? "收起完整版播放器" : "Apple Music 账号听完整版"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {tracks.length > 0 && (
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 size-3.5 text-muted"
                strokeWidth={1.6}
              />
              <input
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="搜已藏歌名或歌手…"
                className="w-36 rounded-full border border-subtle bg-card py-1.5 pl-8 pr-3 text-[12px] text-ink placeholder:text-muted/65 focus:border-accent/50 focus:outline-none sm:w-44"
              />
            </div>
          )}

          {isAdmin && (
            <Link
              href="/admin/music"
              title="管理私藏歌单"
              className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] text-muted hover:text-ink"
            >
              <Music2 className="size-3.5" strokeWidth={1.6} />
              <span className="hidden sm:inline">管理</span>
            </Link>
          )}
        </div>
      </div>

      {/* 可折叠的 Apple Music 搜歌收藏抽屉 */}
      <AnimatePresence initial={false}>
        {showAppleSearch && (
          <motion.div
            key="apple-music-drawer"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            <AppleMusicSearchBox
              existingTracks={tracks}
              onCollected={handleCollected}
              compact
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Apple Music 官方嵌入式完整版播放器（登录 Apple Music 账号即可站内播完整版） */}
      <AnimatePresence initial={false}>
        {showFullPlayer && appleEmbedUrl && activeTrack && (
          <motion.div
            key="apple-full-embed"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="rounded-[22px] border border-subtle bg-card p-3.5 shadow-card">
              <div className="mb-2.5 flex items-center justify-between px-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  Apple Music Official Web Player · 在浏览器登录 Apple Music 账号即可畅听完整版
                </span>
                <button
                  type="button"
                  onClick={() => setShowFullPlayer(false)}
                  className="text-muted hover:text-ink"
                  aria-label="收起播放器"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <iframe
                key={appleEmbedUrl}
                title={`Apple Music - ${activeTrack.title}`}
                allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                height="175"
                sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                src={appleEmbedUrl}
                className="w-full overflow-hidden rounded-[14px] border-0 bg-transparent"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 空状态 */}
      {tracks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[26px] border border-subtle bg-card px-6 py-20 text-center shadow-card">
          <div className="relative grid size-20 place-items-center rounded-full border border-subtle bg-canvas">
            <Disc3 className="size-9 text-accent/80" strokeWidth={1.3} />
          </div>
          <p className="mt-5 font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
            Vinyl & Soundtrack · Private Listening Room
          </p>
          <h3 className="mt-2 font-serif text-2xl font-bold tracking-wide">
            私藏唱片架还是空的
          </h3>
          <p className="mt-2 max-w-md text-[13.5px] leading-7 text-muted">
            直接在上方搜索 Apple Music 曲目一键收藏，收藏的每一首歌都会以黑胶封面卡片的形式陈列于此。
          </p>
        </div>
      ) : (
        /* 4 列错位黑胶唱片卡片画廊 */
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {columns.map((colItems, colIndex) => {
            const isEvenCol = colIndex % 2 === 1 && colCount >= 2;
            return (
              <div
                key={`music-col-${colCount}-${colIndex}`}
                className={cn("flex flex-col gap-3.5", isEvenCol && "sm:mt-5")}
              >
                {colItems.map((item, rowIndex) => {
                  let cardNode: React.ReactNode;

                  if (item.kind === "turntable" && activeTrack) {
                    /* 首卡：反色精装黑胶唱机卡片（与 StartHere / Ex Libris 呼应） */
                    cardNode = (
                      <motion.article
                        onPointerMove={handleGlowPointerMove}
                        whileHover={{ y: -4 }}
                        transition={{ duration: 0.45, ease: EASE }}
                        className="glow-card relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-[#1C1917] p-6 text-[#F6F4EF] shadow-card dark:bg-[#F2EFE9] dark:text-[#121110] sm:p-6"
                      >
                        <GlowBorder variant="inverted" />
                        <div
                          aria-hidden
                          className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-accent/25 blur-2xl"
                        />

                        <div className="relative flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] opacity-75">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={cn(
                                "size-2 rounded-full",
                                isPlaying ? "animate-pulse bg-accent" : "bg-current opacity-40",
                              )}
                            />
                            {isPlaying ? "Now Spinning" : "Listening Room"}
                          </span>
                          <span>
                            {String(activeIndex + 1).padStart(2, "0")} /{" "}
                            {String(tracks.length).padStart(2, "0")}
                          </span>
                        </div>

                        {/* 旋转迷你黑胶盘 */}
                        <div className="deck relative mx-auto my-5 flex size-36 items-center justify-center" data-playing={isPlaying}
>
                          <i className="stylus" aria-hidden/>
                          <motion.div key={activeTrack.id}
                            animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
                            transition={
                              isPlaying
                                ? { duration: 14, repeat: Infinity, ease: "linear" }
                                : { duration: 0.6, ease: EASE }
                            }
                            className="relative grid size-full place-items-center rounded-full bg-[#141312] shadow-[0_14px_34px_rgba(0,0,0,0.35)] ring-1 ring-white/15"
                            style={{
                              backgroundImage:
                                "repeating-radial-gradient(circle at center, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 5px)",
                            }}
                          >
                            <div className="relative size-16 overflow-hidden rounded-full border-2 border-accent/70 bg-black">
                              {activeTrack.cover_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={activeTrack.cover_url}
                                  alt={activeTrack.title}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <span className="grid size-full place-items-center text-accent">
                                  <Music2 className="size-5" />
                                </span>
                              )}
                              <span className="absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-[#121110]" />
                            </div>
                          </motion.div>
                        </div>

                        {/* 当前播放曲目信息 */}
                        <div className="relative text-center">
                          <h3 className="truncate font-serif text-[19px] font-bold tracking-wide">
                            {activeTrack.title}
                          </h3>
                          <p className="mt-0.5 truncate text-[12px] opacity-70">
                            {activeTrack.artist}
                          </p>
                        </div>

                        {activeTrack.note&&<blockquote className="my-4 border-l border-current/25 pl-3 text-sm leading-6">{activeTrack.note}</blockquote>}
                        {/* 进度条 + 播控按钮 */}
                        <div className="relative mt-4 space-y-3 border-t border-current/12 pt-3.5">
                          <div className="space-y-1">
                            <div
                              role="slider"
                              tabIndex={0}
                              aria-label="播放进度"
                              aria-valuenow={Math.round(progressPct)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              onClick={seek}
                              className="h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-current/15"
                            >
                              <div
                                className="h-full rounded-full bg-accent transition-[width] duration-150"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <div className="flex justify-between font-mono text-[9.5px] opacity-55">
                              <span>{formatClock(currentTime)}</span>
                              <span>{formatClock(duration)}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={globalMusic.toggleMute}
                              aria-label={muted ? "取消静音" : "静音"}
                              className="grid size-8 place-items-center rounded-full opacity-70 hover:bg-current/10 hover:opacity-100"
                            >
                              {muted ? (
                                <VolumeX className="size-3.5" strokeWidth={1.7} />
                              ) : (
                                <Volume2 className="size-3.5" strokeWidth={1.7} />
                              )}
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => stepTrack(-1)}
                                disabled={tracks.length <= 1}
                                aria-label="上一首"
                                className="grid size-8 place-items-center rounded-full opacity-75 hover:bg-current/10 hover:opacity-100 disabled:opacity-30"
                              >
                                <SkipBack className="size-3.5" strokeWidth={1.8} />
                              </button>
                              <button
                                type="button"
                                onClick={togglePlayActive}
                                disabled={!activeTrack.audio_url}
                                aria-label={isPlaying ? "暂停" : "播放"}
                                className="grid size-9 place-items-center rounded-full bg-accent text-[#171412] shadow-sm transition-transform hover:scale-105 disabled:opacity-40"
                              >
                                {isPlaying ? (
                                  <Pause className="size-4" strokeWidth={2.2} />
                                ) : (
                                  <Play className="size-4 translate-x-[1px]" strokeWidth={2.2} />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => stepTrack(1)}
                                disabled={tracks.length <= 1}
                                aria-label="下一首"
                                className="grid size-8 place-items-center rounded-full opacity-75 hover:bg-current/10 hover:opacity-100 disabled:opacity-30"
                              >
                                <SkipForward className="size-3.5" strokeWidth={1.8} />
                              </button>
                            </div>

                            {activeTrack.external_url ? (
                              <a
                                href={activeTrack.external_url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="在 Apple Music 收听完整版"
                                title="在 Apple Music 打开"
                                className="grid size-8 place-items-center rounded-full opacity-70 hover:bg-current/10 hover:opacity-100"
                              >
                                <ExternalLink className="size-3.5" strokeWidth={1.7} />
                              </a>
                            ) : (
                              <span className="size-8" />
                            )}
                          </div>
                        </div>
                      </motion.article>
                    );
                  } else if (item.kind === "track") {
                    const { track } = item;
                    cardNode = (
                      <MusicTrackCard
                        track={track}
                        isCurrent={activeTrack?.id === track.id}
                        isPlaying={isPlaying}
                        onSelect={handleCardSelect}
                      />
                    );
                  }

                  if (!cardNode) return null;

                  return (
                    <CardFlyIn key={item.key} colIndex={colIndex} rowIndex={rowIndex} colCount={colCount}>
                      {cardNode}
                    </CardFlyIn>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </motion.div>
  );
}
