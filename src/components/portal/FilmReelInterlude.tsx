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
  animation: film-reel-marquee var(--reel-duration, 38s) linear infinite;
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
 * - 等高自适应画幅（h-full w-auto）：竖图自动按竖幅完整展示，横图按横幅完整展示，永不强行裁切任何照片。
 * - 纯 GPU 合成器 CSS translate3d(-50%) 无缝循环，手机端与桌面端均 100% 完整滚动不消失。
 * - 宽裕的帧间距与上下齿孔带，呈现胶片暗房印样美学。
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

  const marqueeLoop = useMemo(() => [...frames, ...frames], [frames]);
  const durationSec = Math.max(28, frames.length * 3.8);

  return (
    <section
      aria-label="胶片暗房过渡跑马灯"
      className="film-reel-band relative z-20 w-full overflow-hidden border-y border-white/10 bg-[#09090D] py-10 text-[#F4EFE6] select-none sm:py-14"
    >
      <style>{FILM_REEL_CSS}</style>

      {/* 暗房微弱胶片光晕 */}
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
      <div className="relative z-10 mx-auto mb-5 flex max-w-[1320px] items-center justify-between px-5 font-mono text-[10px] uppercase tracking-[0.24em] text-white/55 sm:mb-6 sm:px-12 sm:tracking-[0.28em]">
        <span className="inline-flex items-center gap-2 text-accent">
          <Film className="size-3.5" strokeWidth={1.7} />
          <span>MARSFLIER · 35MM REEL</span>
        </span>
        <span className="hidden sm:inline">KODAK PORTRA 400 · ORIGINAL ASPECT · ARCHIVE ROLL</span>
        <span>▲ {String(frames.length).padStart(2, "0")} FRAMES</span>
      </div>

      {/* 顶部胶片齿孔带 */}
      <div aria-hidden className="film-sprockets mb-4" />

      {/* 完整视口宽度的无缝胶片跑马灯（加大帧间距 + 等高不裁切原图比例） */}
      <div className="relative w-full overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#09090D] to-transparent sm:w-24"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#09090D] to-transparent sm:w-24"
        />

        <div
          className="film-reel-track items-center gap-6 py-3 sm:gap-9"
          style={{ ["--reel-duration" as string]: `${durationSec}s` }}
        >
          {marqueeLoop.map((frame, i) => {
            const angle = ((i % 5) - 2) * 0.9;
            return (
              <button
                key={`${frame.id}-${i}`}
                type="button"
                onClick={() => {
                  if (frame.entry) onSelectEntry(frame.entry);
                }}
                style={{ transform: `rotate(${angle}deg)` }}
                className="group relative inline-flex w-fit shrink-0 flex-col overflow-hidden rounded-[12px] border border-white/12 bg-[#14141A] p-2 text-left shadow-[0_14px_34px_rgba(0,0,0,0.52)] transition-transform duration-300 active:scale-[0.98] sm:rounded-[14px] sm:p-2.5 sm:hover:z-20 sm:hover:-translate-y-1.5 sm:hover:scale-[1.03] sm:hover:border-accent/70"
              >
                <div className="mb-1.5 flex w-full items-center justify-between gap-4 px-0.5 font-mono text-[8.5px] tracking-[0.18em] text-amber-300/75 sm:text-[9px]">
                  <span>▲ {frame.code}</span>
                  <span className="opacity-65">35MM</span>
                </div>

                {/* 固定画框高度、宽度随照片真实比例自然伸展：竖图完整竖排，横图完整横排，永不截断 */}
                <div className="relative h-[220px] w-fit overflow-hidden rounded-[7px] bg-black sm:h-[268px] sm:rounded-[8px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={frame.src}
                    alt={frame.title}
                    loading="lazy"
                    decoding="async"
                    className="print-reveal-img block h-full w-auto max-w-[78vw] object-contain sm:max-w-[440px] sm:group-hover:scale-[1.03]"
                  />
                  <div aria-hidden className="print-reveal-halftone pointer-events-none absolute inset-0" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <p className="absolute inset-x-2.5 bottom-2 truncate font-serif text-[12px] font-medium tracking-wide text-white/95 sm:text-[13px]">
                    {frame.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 底部胶片齿孔带 */}
      <div aria-hidden className="film-sprockets mt-4" />
    </section>
  );
}
