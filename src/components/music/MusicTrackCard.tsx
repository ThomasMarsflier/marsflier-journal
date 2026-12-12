"use client";

import { motion } from "framer-motion";
import { Disc3, ExternalLink, Pause, Pin, Play } from "lucide-react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { EASE } from "@/lib/motion";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

/** 将任意 Apple Music 歌曲链接转为官方嵌入式播放器地址（登录 Apple Music 账号即可站内播完整版） */
export function toAppleMusicEmbedUrl(
  rawUrl: string | null | undefined,
  theme: "light" | "dark",
): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (!u.hostname.endsWith("music.apple.com")) return null;
    u.hostname = "embed.music.apple.com";
    u.searchParams.delete("uo");
    u.searchParams.set("theme", theme === "dark" ? "dark" : "light");
    return u.toString();
  } catch {
    return null;
  }
}

interface MusicTrackCardProps {
  track: FavoriteTrack;
  isCurrent: boolean;
  isPlaying: boolean;
  onSelect: (track: FavoriteTrack) => void;
}

export function MusicTrackCard({
  track,
  isCurrent,
  isPlaying,
  onSelect,
}: MusicTrackCardProps) {
  const isThisPlaying = isCurrent && isPlaying;

  return (
    <motion.article
      onPointerMove={handleGlowPointerMove}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.45, ease: EASE }}
      onClick={() => onSelect(track)}
      className={cn(
        "glow-card group relative cursor-pointer overflow-hidden rounded-[20px] bg-card shadow-card transition-all",
        isCurrent && "ring-1 ring-accent/65",
      )}
    >
      <GlowBorder />

      {/* 1:1 精装专辑封套 */}
      <div className="relative aspect-square w-full overflow-hidden bg-canvas">
        {track.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={track.cover_url}
            alt={track.title}
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid size-full place-items-center bg-[#181614] text-accent/70">
            <Disc3 className="size-12" strokeWidth={1.2} />
          </div>
        )}

        {/* 顶部轻柔标签：风格 / 精选 */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {track.mood ? (
            <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 font-mono text-[10px] text-white/90 backdrop-blur-md">
              {track.mood}
            </span>
          ) : (
            <span />
          )}
          {track.is_pinned && (
            <span className="grid size-6 place-items-center rounded-full border border-white/15 bg-black/45 text-accent backdrop-blur-md">
              <Pin className="size-3" strokeWidth={1.8} />
            </span>
          )}
        </div>

        {/* 播放 / 暂停液态玻璃悬浮圆钮 */}
        {track.audio_url && (
          <div
            className={cn(
              "absolute inset-0 flex items-center justify-center bg-black/25 transition-opacity duration-300",
              isThisPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100",
            )}
          >
            <span className="liquid-glass-surface--dark grid size-12 place-items-center rounded-full text-white shadow-lg transition-transform duration-300 group-hover:scale-105">
              {isThisPlaying ? (
                <Pause className="size-5 text-accent" strokeWidth={2} />
              ) : (
                <Play className="size-5 translate-x-[1px] text-white" strokeWidth={2} />
              )}
            </span>
          </div>
        )}

        {/* 正在播放律动微标 */}
        {isThisPlaying && (
          <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.18em] text-accent backdrop-blur-md">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" />
            Playing
          </div>
        )}
      </div>

      {/* 封套下方：曲名 + 歌手 + 个人听感 + Apple Music 外链 */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-serif text-[16px] font-bold leading-snug text-ink">
              {track.title}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-muted">
              {track.artist}
              {track.album ? ` · ${track.album}` : ""}
            </p>
          </div>

          {track.external_url && (
            <a
              href={track.external_url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              title="在 Apple Music 收听完整版"
              aria-label={`在 Apple Music 打开 ${track.title}`}
              className="mt-0.5 shrink-0 text-muted transition-colors hover:text-accent"
            >
              <ExternalLink className="size-3.5" strokeWidth={1.6} />
            </a>
          )}
        </div>

        {track.note && (
          <p className="mt-2.5 line-clamp-2 border-l border-accent/40 pl-2.5 text-[12px] leading-relaxed text-muted">
            {track.note}
          </p>
        )}
      </div>
    </motion.article>
  );
}
