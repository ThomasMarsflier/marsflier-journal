"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { EASE } from "@/lib/motion";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

interface GlobalMusicContextValue {
  playlist: FavoriteTrack[];
  activeTrack: FavoriteTrack | null;
  activeIndex: number;
  isPlaying: boolean;
  muted: boolean;
  currentTime: number;
  duration: number;
  setPlaylist: (tracks: FavoriteTrack[]) => void;
  playTrack: (track: FavoriteTrack, list?: FavoriteTrack[]) => void;
  togglePlay: () => void;
  stepTrack: (delta: number) => void;
  seekRatio: (ratio: number) => void;
  toggleMute: () => void;
  pauseAudio: () => void;
  dismissPlayer: () => void;
}

const GlobalMusicContext = createContext<GlobalMusicContextValue | null>(null);

export function useGlobalMusic() {
  const ctx = useContext(GlobalMusicContext);
  if (!ctx) {
    throw new Error("useGlobalMusic must be used inside GlobalMusicProvider");
  }
  return ctx;
}

export function GlobalMusicProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [playlist, setPlaylistState] = useState<FavoriteTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [miniVisible, setMiniVisible] = useState(false);
  const [miniExpanded, setMiniExpanded] = useState(true);

  const activeIndex = useMemo(() => {
    if (playlist.length === 0 || !activeTrackId) return -1;
    return playlist.findIndex((t) => t.id === activeTrackId);
  }, [playlist, activeTrackId]);

  const activeTrack = activeIndex >= 0 ? playlist[activeIndex] : null;

  const setPlaylist = useCallback((tracks: FavoriteTrack[]) => {
    setPlaylistState(tracks);
  }, []);

  const pauseAudio = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const playTrack = useCallback(
    (track: FavoriteTrack, list?: FavoriteTrack[]) => {
      if (list && list.length > 0) {
        setPlaylistState(list);
      } else {
        setPlaylistState((prev) =>
          prev.some((t) => t.id === track.id) ? prev : [track, ...prev],
        );
      }

      if (activeTrackId === track.id) {
        if (!track.audio_url) return;
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
          audio.pause();
          setIsPlaying(false);
        } else {
          setMiniVisible(true);
          audio.play().then(
            () => setIsPlaying(true),
            () => setIsPlaying(false),
          );
        }
        return;
      }

      setActiveTrackId(track.id);
      setCurrentTime(0);
      setDuration(0);
      setMiniVisible(true);
      setIsPlaying(Boolean(track.audio_url));
    },
    [activeTrackId, isPlaying],
  );

  const togglePlay = useCallback(() => {
    if (!activeTrack?.audio_url) return;
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      setMiniVisible(true);
      audio.play().then(
        () => setIsPlaying(true),
        () => setIsPlaying(false),
      );
    }
  }, [activeTrack?.audio_url, isPlaying]);

  const stepTrack = useCallback(
    (delta: number) => {
      if (playlist.length <= 1) return;
      const baseIdx = activeIndex >= 0 ? activeIndex : 0;
      const nextIdx = (baseIdx + delta + playlist.length) % playlist.length;
      const next = playlist[nextIdx];
      setActiveTrackId(next.id);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(Boolean(next.audio_url));
    },
    [playlist, activeIndex],
  );

  const seekRatio = useCallback(
    (ratio: number) => {
      const audio = audioRef.current;
      if (!audio || !duration) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      audio.currentTime = clamped * duration;
      setCurrentTime(audio.currentTime);
    },
    [duration],
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const dismissPlayer = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setMiniVisible(false);
  }, []);

  // 切歌时加载音频并在播放态自动续播
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!activeTrack?.audio_url) {
      audio.pause();
      return;
    }
    audio.load();
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [activeTrack?.audio_url, activeTrack?.id, isPlaying]);

  const value = useMemo<GlobalMusicContextValue>(
    () => ({
      playlist,
      activeTrack,
      activeIndex,
      isPlaying,
      muted,
      currentTime,
      duration,
      setPlaylist,
      playTrack,
      togglePlay,
      stepTrack,
      seekRatio,
      toggleMute,
      pauseAudio,
      dismissPlayer,
    }),
    [
      playlist,
      activeTrack,
      activeIndex,
      isPlaying,
      muted,
      currentTime,
      duration,
      setPlaylist,
      playTrack,
      togglePlay,
      stepTrack,
      seekRatio,
      toggleMute,
      pauseAudio,
      dismissPlayer,
    ],
  );

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <GlobalMusicContext.Provider value={value}>
      {children}

      {/* 全站持久化音频引擎（切换分区、阅读文章、甚至进入后台编辑器均不断音） */}
      <audio
        ref={audioRef}
        src={activeTrack?.audio_url || undefined}
        muted={muted}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => stepTrack(1)}
      />

      {/* 角落液态玻璃迷你黑胶胶囊 */}
      <AnimatePresence>
        {miniVisible && activeTrack && (
          <motion.aside
            key="global-mini-vinyl"
            aria-label="全局迷你黑胶播放器"
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.92 }}
            transition={{ duration: 0.38, ease: EASE }}
            className="fixed bottom-[76px] right-4 z-40 max-w-[calc(100vw-2rem)] md:bottom-12 md:right-5"
          >
            {miniExpanded ? (
              <div className="liquid-glass-surface flex items-center gap-3 rounded-full py-2 pl-2.5 pr-3.5 shadow-2xl">
                {/* 旋转迷你黑胶 */}
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "暂停播放" : "继续播放"}
                  className="relative grid size-10 shrink-0 place-items-center rounded-full bg-[#161412] ring-1 ring-accent/45"
                >
                  <motion.div
                    animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
                    transition={
                      isPlaying
                        ? { duration: 10, repeat: Infinity, ease: "linear" }
                        : { duration: 0.4 }
                    }
                    className="size-8 overflow-hidden rounded-full"
                  >
                    {activeTrack.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeTrack.cover_url}
                        alt={activeTrack.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="grid size-full place-items-center text-accent">
                        <Music2 className="size-4" />
                      </span>
                    )}
                  </motion.div>
                  <span className="pointer-events-none absolute size-2 rounded-full border border-white/30 bg-[#121110]" />
                </button>

                {/* 曲目名与微进度条 */}
                <div className="min-w-[112px] max-w-[165px]">
                  <p className="truncate font-serif text-[12.5px] font-bold leading-tight text-ink">
                    {activeTrack.title}
                  </p>
                  <p className="truncate text-[10.5px] text-muted">{activeTrack.artist}</p>
                  <div className="mt-1 h-[2px] w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-150"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* 播控按钮组 */}
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => stepTrack(-1)}
                    disabled={playlist.length <= 1}
                    aria-label="上一首"
                    className="grid size-7 place-items-center rounded-full text-muted hover:bg-card/70 hover:text-ink disabled:opacity-30"
                  >
                    <SkipBack className="size-3.5" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "暂停" : "播放"}
                    className="grid size-8 place-items-center rounded-full bg-accent text-[#171412] shadow-sm transition-transform hover:scale-105"
                  >
                    {isPlaying ? (
                      <Pause className="size-3.5" strokeWidth={2.2} />
                    ) : (
                      <Play className="size-3.5 translate-x-[1px]" strokeWidth={2.2} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepTrack(1)}
                    disabled={playlist.length <= 1}
                    aria-label="下一首"
                    className="grid size-7 place-items-center rounded-full text-muted hover:bg-card/70 hover:text-ink disabled:opacity-30"
                  >
                    <SkipForward className="size-3.5" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "取消静音" : "静音"}
                    className="hidden size-7 place-items-center rounded-full text-muted hover:bg-card/70 hover:text-ink sm:grid"
                  >
                    {muted ? (
                      <VolumeX className="size-3.5" strokeWidth={1.7} />
                    ) : (
                      <Volume2 className="size-3.5" strokeWidth={1.7} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMiniExpanded(false)}
                    title="收起为迷你黑胶"
                    aria-label="收起为迷你黑胶"
                    className="grid size-7 place-items-center rounded-full text-muted hover:bg-card/70 hover:text-ink"
                  >
                    <ChevronDown className="size-3.5" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={dismissPlayer}
                    title="关闭播放器"
                    aria-label="关闭播放器"
                    className="grid size-7 place-items-center rounded-full text-muted hover:bg-card/70 hover:text-ink"
                  >
                    <X className="size-3.5" strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ) : (
              /* 收起态：一枚极简旋转黑胶圆钮 */
              <button
                type="button"
                onClick={() => setMiniExpanded(true)}
                title={`展开播放器 · ${activeTrack.title}`}
                aria-label="展开迷你黑胶播放器"
                className="liquid-glass-surface group relative grid size-12 place-items-center rounded-full shadow-2xl"
              >
                <motion.span
                  animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
                  transition={
                    isPlaying
                      ? { duration: 10, repeat: Infinity, ease: "linear" }
                      : { duration: 0.4 }
                  }
                  className={cn(
                    "grid size-9 place-items-center overflow-hidden rounded-full bg-[#161412] ring-1 ring-accent/60",
                  )}
                >
                  {activeTrack.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeTrack.cover_url}
                      alt={activeTrack.title}
                      className="size-full object-cover"
                    />
                  ) : (
                    <Disc3 className="size-4 text-accent" />
                  )}
                </motion.span>
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-accent text-[#171412] shadow">
                  <ChevronUp className="size-2.5" strokeWidth={2.5} />
                </span>
              </button>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </GlobalMusicContext.Provider>
  );
}
