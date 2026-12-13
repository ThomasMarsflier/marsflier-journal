"use client";

import { Film } from "lucide-react";
import { useMemo } from "react";
import type { Entry, Profile } from "@/lib/types";

interface FilmReelInterludeProps {
  entries: Entry[];
  profile: Profile;
  onSelectEntry: (entry: Entry) => void;
}

interface FilmFrame {
  id: string;
  src: string;
  title: string;
  code: string;
  entry?: Entry;
}

const FILM_REEL_CSS = `
@keyframes film-reel-marquee {
  0% {
    transform: translate3d(0, 0, 0);
  }
  100% {
    transform: translate3d(-50%, 0, 0);
  }
}
.film-reel-track {
  display: flex;
  width: max-content;
  will-change: transform;
  animation: film-reel-marquee var(--reel-duration, 32s) linear infinite;
}
.film-reel-band:hover .film-reel-track {
  animation-play-state: paused;
}
.film-sprockets {
  height: 10px;
  width: 100%;
  opacity: 0.62;
  background-image: repeating-linear-gradient(
    to right,
    rgba(255, 255, 255, 0.14) 0px,
    rgba(255, 255, 255, 0.14) 14px,
    transparent 14px,
    transparent 28px
  );
  background-size: 28px 10px;
}
@media (prefers-reduced-motion: reduce) {
  .film-reel-track {
    animation: none;
  }
}
`;

/**
 * 第 2 屏（门厅）→ 第 3 屏（画廊）之间的 35mm 胶片跑马灯过渡带：
 * - 纯 GPU 合成器 CSS translate3d(-50%) 无缝循环，手机端与桌面端均 100% 铺满视口宽度，
 *   彻底消除纵向滚动时跑马灯后半段移出视口消失的问题。
 * - 上下胶片齿孔改用纯 CSS 渐变平铺，减少近百个 DOM 节点，滑动更轻快。
 * - 自动读取画廊已压缩轻量封面图，点击任意胶片帧即可直接打开对应作品。
 */
export function FilmReelInterlude({
  entries,
  profile,
  onSelectEntry,
}: FilmReelInterludeProps) {
  const frames = useMemo<FilmFrame[]>(() => {
    const withCover: FilmFrame[] = [];
    const sorted = [...entries].sort((a, b) => {
      if (a.type === "photo" && b.type !== "photo") return -1;
      if (a.type !== "photo" && b.type === "photo") return 1;
      return 0;
    });

    for (const item of sorted) {
      const cover = "cover_url" in item ? item.cover_url : null;
      if (!cover) continue;
      withCover.push({
        id: item.id,
        src: cover,
        title: item.title,
        code: `${String(withCover.length + 1).padStart(2, "0")}A`,
        entry: item,
      });
      if (withCover.length >= 12) break;
    }

    if (withCover.length < 4) {
      const fallbacks = [
        { src: profile.portrait_url, title: profile.name },
        { src: profile.gallery_banner_url, title: "Digital Garden" },
        { src: profile.hero_backdrop_url, title: "Nocturne Study" },
      ].filter((f) => Boolean(f.src));

      fallbacks.forEach((fb, idx) => {
        withCover.push({
          id: `fallback-${idx}`,
          src: fb.src,
          title: fb.title,
          code: `${String(withCover.length + 1).padStart(2, "0")}A`,
        });
      });
    }

    // 至少凑够 8 帧形成饱满的无缝跑马灯
    const filled: FilmFrame[] = [];
    while (filled.length < Math.max(8, withCover.length)) {
      const srcItem = withCover[filled.length % withCover.length];
      filled.push({
        ...srcItem,
        id: `${srcItem.id}-${filled.length}`,
        code: `${String(filled.length + 1).padStart(2, "0")}A`,
      });
    }
    return filled;
  }, [entries, profile]);

  // 双份完整拼接，配合 translate3d(0 -> -50%) 实现零断层、永不消失的完整循环滚动
  const marqueeLoop = useMemo(() => [...frames, ...frames], [frames]);
  const durationSec = Math.max(24, frames.length * 3.2);

  return (
    <section
      aria-label="胶片暗房过渡跑马灯"
      className="film-reel-band relative z-20 w-full overflow-hidden border-y border-white/10 bg-[#09090D] py-8 text-[#F4EFE6] select-none sm:py-11"
    >
      <style>{FILM_REEL_CSS}</style>

      {/* 暗房微弱胶片光晕（纯渐变无重度 blur） */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(48% 90% at 15% 50%, var(--accent) 0%, transparent 65%), radial-gradient(48% 90% at 85% 50%, var(--accent-2) 0%, transparent 65%)",
          opacity: 0.14,
        }}
      />

      {/* 顶部胶片暗房标记 */}
      <div className="relative z-10 mx-auto mb-4 flex max-w-[1320px] items-center justify-between px-5 font-mono text-[10px] uppercase tracking-[0.24em] text-white/55 sm:mb-5 sm:px-12 sm:tracking-[0.28em]">
        <span className="inline-flex items-center gap-2 text-accent">
          <Film className="size-3.5" strokeWidth={1.7} />
          <span>MARSFLIER · 35MM REEL</span>
        </span>
        <span className="hidden sm:inline">KODAK PORTRA 400 · ISO 400 · ARCHIVE ROLL</span>
        <span>▲ {String(frames.length).padStart(2, "0")} FRAMES</span>
      </div>

      {/* 顶部胶片齿孔带（100% 宽度平铺） */}
      <div aria-hidden className="film-sprockets mb-3" />

      {/* 完整视口宽度的无缝胶片跑马灯 */}
      <div className="relative w-full overflow-hidden">
        {/* 左右轻柔暗角渐隐 */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#09090D] to-transparent sm:w-24"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#09090D] to-transparent sm:w-24"
        />

        <div
          className="film-reel-track items-center gap-3.5 py-2 sm:gap-5"
          style={{ ["--reel-duration" as string]: `${durationSec}s` }}
        >
          {marqueeLoop.map((frame, i) => {
            const angle = ((i % 5) - 2) * 1.1;
            return (
              <button
                key={`${frame.id}-${i}`}
                type="button"
                onClick={() => {
                  if (frame.entry) onSelectEntry(frame.entry);
                }}
                style={{ transform: `rotate(${angle}deg)` }}
                className="group relative w-[168px] shrink-0 overflow-hidden rounded-[11px] border border-white/12 bg-[#14141A] p-1.5 text-left shadow-[0_12px_28px_rgba(0,0,0,0.48)] transition-transform duration-300 active:scale-[0.98] sm:w-[244px] sm:rounded-[12px] sm:p-2 sm:hover:z-20 sm:hover:-translate-y-1.5 sm:hover:scale-[1.03] sm:hover:border-accent/70"
              >
                <div className="mb-1 flex items-center justify-between px-0.5 font-mono text-[8.5px] tracking-[0.18em] text-amber-300/75 sm:mb-1.5 sm:text-[9px]">
                  <span>▲ {frame.code}</span>
                  <span className="opacity-65">35MM</span>
                </div>

                <div className="relative aspect-[4/3] overflow-hidden rounded-[6px] bg-black sm:rounded-[7px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={frame.src}
                    alt={frame.title}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-500 sm:group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <p className="absolute inset-x-2 bottom-1.5 truncate font-serif text-[11.5px] font-medium tracking-wide text-white/95 sm:inset-x-2.5 sm:bottom-2 sm:text-[12.5px]">
                    {frame.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 底部胶片齿孔带（100% 宽度平铺） */}
      <div aria-hidden className="film-sprockets mt-3" />
    </section>
  );
}
