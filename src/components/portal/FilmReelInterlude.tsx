"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { Film } from "lucide-react";
import { useMemo, useRef } from "react";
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

/**
 * 第 2 屏（门厅）→ 第 3 屏（画廊）之间的 35mm 胶片跑马灯旋转过渡带：
 * - 上下双排 35mm 胶片齿孔 + 暗房编号印记
 * - 既在静止时像电影放映机胶卷一样缓缓流动，又随页面滚动产生明显的加速横移与 3D 弧面透视旋转
 * - 自动读取画廊已压缩的轻量封面缩略图（~120KB），零卡顿；点击任意胶片帧可直接打开对应作品
 */
export function FilmReelInterlude({
  entries,
  profile,
  onSelectEntry,
}: FilmReelInterludeProps) {
  const bandRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: bandRef,
    offset: ["start end", "end start"],
  });

  // 随滚动产生胶片卷轴横向推进 + 轻微 3D 旋转透视感
  const reelShift = useTransform(scrollYProgress, [0, 1], [90, -240]);
  const reelTilt = useTransform(scrollYProgress, [0, 0.5, 1], [3.2, 0, -2.6]);
  const reelScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.96, 1.01, 0.98]);

  const frames = useMemo<FilmFrame[]>(() => {
    const withCover: FilmFrame[] = [];
    // 优先挑选摄影 FRAMES 与带封面的作品（使用的是画廊轻量缩略图，秒加载）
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

  // 双份拼接实现丝滑无缝循环跑马灯
  const marqueeLoop = useMemo(() => [...frames, ...frames], [frames]);

  return (
    <section
      ref={bandRef}
      aria-label="胶片暗房过渡跑马灯"
      className="relative z-20 overflow-hidden border-y border-white/10 bg-[#09090D] py-9 text-[#F4EFE6] select-none sm:py-12"
    >
      {/* 暗房微弱胶片光晕 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          background:
            "radial-gradient(50% 90% at 15% 50%, var(--accent) 0%, transparent 65%), radial-gradient(50% 90% at 85% 50%, var(--accent-2) 0%, transparent 65%)",
          opacity: 0.14,
        }}
      />

      {/* 顶部胶片暗房标记 */}
      <div className="relative z-10 mx-auto mb-5 flex max-w-[1320px] items-center justify-between px-6 font-mono text-[10px] uppercase tracking-[0.28em] text-white/55 sm:px-12">
        <span className="inline-flex items-center gap-2 text-accent">
          <Film className="size-3.5" strokeWidth={1.7} />
          <span>MARSFLIER · 35MM CONTACT REEL</span>
        </span>
        <span className="hidden sm:inline">KODAK PORTRA 400 · ISO 400 · ARCHIVE ROLL</span>
        <span>▲ {String(frames.length).padStart(2, "0")} FRAMES</span>
      </div>

      {/* 35mm 旋转弧面胶片轨道 */}
      <div className="[perspective:1400px]">
        <motion.div
          style={{ x: reelShift, rotateZ: reelTilt, scale: reelScale }}
          className="relative will-change-transform"
        >
          {/* 顶部胶片齿孔带 */}
          <div aria-hidden className="mb-3 flex gap-4 overflow-hidden px-2 opacity-65">
            {Array.from({ length: 48 }).map((_, idx) => (
              <span
                key={`sprocket-t-${idx}`}
                className="h-2.5 w-4 shrink-0 rounded-[2px] border border-white/15 bg-[#1B1B22] shadow-inner"
              />
            ))}
          </div>

          {/* 连续自动流动 + 滚轮加速的胶片帧列 */}
          <div className="relative overflow-hidden">
            {/* 左右暗角渐隐 */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#09090D] to-transparent sm:w-28"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#09090D] to-transparent sm:w-28"
            />

            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ duration: 36, ease: "linear", repeat: Infinity }}
              className="flex w-max items-center gap-4 px-2 py-2 will-change-transform sm:gap-5"
            >
              {marqueeLoop.map((frame, i) => {
                // 微微交替的弧面倾角，呈现胶片卷轴旋转的立体质感
                const angle = ((i % 5) - 2) * 1.15;
                return (
                  <button
                    key={`${frame.id}-${i}`}
                    type="button"
                    onClick={() => {
                      if (frame.entry) onSelectEntry(frame.entry);
                    }}
                    style={{ transform: `rotate(${angle}deg)` }}
                    className="group relative w-[200px] shrink-0 overflow-hidden rounded-[12px] border border-white/12 bg-[#14141A] p-2 text-left shadow-[0_14px_34px_rgba(0,0,0,0.55)] transition-all duration-300 hover:z-20 hover:-translate-y-1.5 hover:scale-[1.04] hover:border-accent/70 sm:w-[250px]"
                  >
                    <div className="mb-1.5 flex items-center justify-between px-0.5 font-mono text-[9px] tracking-[0.2em] text-amber-300/75">
                      <span>▲ {frame.code}</span>
                      <span className="opacity-65">35MM</span>
                    </div>

                    <div className="relative aspect-[4/3] overflow-hidden rounded-[7px] bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={frame.src}
                        alt={frame.title}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-700 [filter:contrast(1.04)_saturate(0.95)] group-hover:scale-105 group-hover:[filter:contrast(1.06)_saturate(1.05)]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-75 transition-opacity group-hover:opacity-95" />
                      <p className="absolute inset-x-2.5 bottom-2 truncate font-serif text-[12.5px] font-medium tracking-wide text-white/95">
                        {frame.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </motion.div>
          </div>

          {/* 底部胶片齿孔带 */}
          <div aria-hidden className="mt-3 flex gap-4 overflow-hidden px-2 opacity-65">
            {Array.from({ length: 48 }).map((_, idx) => (
              <span
                key={`sprocket-b-${idx}`}
                className="h-2.5 w-4 shrink-0 rounded-[2px] border border-white/15 bg-[#1B1B22] shadow-inner"
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
