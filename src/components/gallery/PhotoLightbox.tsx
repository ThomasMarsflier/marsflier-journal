"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  X,
} from "lucide-react";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useRef } from "react";
import { EASE, formatDate } from "@/lib/motion";
import type { PhotoEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PhotoLightboxProps {
  photos: PhotoEntry[];
  activeIndex: number | null;
  onChangeIndex: (next: number | null) => void;
  onOpenStory: (photo: PhotoEntry) => void;
}

/**
 * 纯黑极简摄影暗房灯箱（Darkroom Lightbox）
 * - 支持键盘 ← / → 翻片、ESC 退出
 * - 顶部 EXIF 胶片铭牌 + 底部 35mm 齿孔胶片缩略图预览条
 */
export function PhotoLightbox({
  photos,
  activeIndex,
  onChangeIndex,
  onOpenStory,
}: PhotoLightboxProps) {
  const lenis = useLenis();
  const touchStart = useRef<{x:number;y:number}|null>(null);
  const isOpen = activeIndex !== null && photos.length > 0;
  const safeIndex =
    isOpen && activeIndex !== null
      ? ((activeIndex % photos.length) + photos.length) % photos.length
      : 0;
  const activePhoto = isOpen ? photos[safeIndex] : null;

  const step = useCallback(
    (delta: number) => {
      if (photos.length <= 1) return;
      onChangeIndex((safeIndex + delta + photos.length) % photos.length);
    },
    [photos.length, safeIndex, onChangeIndex],
  );

  useEffect(() => {
    if (!isOpen) return;
    lenis?.stop();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onChangeIndex(null);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      lenis?.start();
    };
  }, [isOpen, lenis, onChangeIndex, step]);

  return (
    <AnimatePresence>
      {isOpen && activePhoto && (
        <motion.div
          key="photo-darkroom-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`摄影暗房灯箱 · ${activePhoto.title}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
          className="fixed inset-0 z-[10010] flex flex-col justify-between bg-[#050507]/96 text-[#F7F5F0] backdrop-blur-2xl"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={activePhoto.id} alt="" aria-hidden src={activePhoto.cover_url} className="pointer-events-none absolute inset-0 -z-10 size-full object-cover opacity-30 blur-[85px]"/>
          {/* 顶栏：胶片帧号 + EXIF 铭牌 + 操作 */}
          <header className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#D8C5A8]">
                Darkroom · {String(safeIndex + 1).padStart(2, "0")} /{" "}
                {String(photos.length).padStart(2, "0")}
              </span>
              <span className="hidden text-white/25 sm:inline">|</span>
              <h2 className="hidden truncate font-serif text-[16px] font-bold sm:block">
                {activePhoto.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onChangeIndex(null);
                  onOpenStory(activePhoto);
                }}
                className="liquid-glass-surface--dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] text-white/85 hover:text-white"
              >
                <BookOpen className="size-3.5 text-[#D8C5A8]" />
                <span>查看图文随笔</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeIndex(null)}
                aria-label="退出暗房灯箱"
                className="liquid-glass-surface--dark grid size-9 place-items-center rounded-full text-white/80 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>

          {/* 主画幅区 */}
          <div onTouchStart={e=>{touchStart.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}}
            onTouchEnd={e=>{const p=touchStart.current;if(p){const dx=e.changedTouches[0].clientX-p.x,dy=e.changedTouches[0].clientY-p.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3)step(dx<0?1:-1)}touchStart.current=null}}
            className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-4 sm:px-14">
            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="上一张"
                className="liquid-glass-surface--dark absolute left-4 z-10 grid size-10 place-items-center rounded-full text-white/85 hover:scale-105 hover:text-white sm:left-6"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}

            <AnimatePresence mode="wait">
              <motion.figure
                key={activePhoto.id}
                initial={{ opacity: 0, scale: 0.97, filter:"brightness(1.6) saturate(0)" }}
                animate={{ opacity: 1, scale: 1, filter:"brightness(1) saturate(1)" }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.32, ease: EASE }}
                className="flex max-h-full max-w-full flex-col items-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePhoto.original_url || activePhoto.cover_url}
                  alt={activePhoto.title}
                  className="max-h-[62dvh] max-w-[88vw] rounded-[12px] object-contain shadow-[0_28px_90px_rgba(0,0,0,0.85)] ring-1 ring-white/10"
                />
                <figcaption className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-center font-mono text-[11px] text-white/70">
                  <span className="font-serif text-[14px] font-bold text-white">
                    {activePhoto.title}
                  </span>
                  {activePhoto.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3 text-[#D8C5A8]" />
                      {activePhoto.location}
                    </span>
                  )}
                  {activePhoto.camera && (
                    <span className="inline-flex items-center gap-1">
                      <Camera className="size-3 text-[#D8C5A8]" />
                      {activePhoto.camera}
                    </span>
                  )}
                  <span>{formatDate(activePhoto.created_at)}</span>
                </figcaption>
              </motion.figure>
            </AnimatePresence>

            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="下一张"
                className="liquid-glass-surface--dark absolute right-4 z-10 grid size-10 place-items-center rounded-full text-white/85 hover:scale-105 hover:text-white sm:right-6"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>

          {/* 底部 35mm 齿孔胶片缩略图条 */}
          <footer className="border-t border-white/10 bg-black/50 px-6 py-3.5">
            <div className="mx-auto flex max-w-4xl items-center justify-center gap-2 overflow-x-auto py-1">
              {photos.map((p, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeIndex(idx)}
                    aria-label={p.title}
                    className={cn(
                      "relative h-12 w-16 shrink-0 overflow-hidden rounded-[6px] border transition-all duration-300",
                      isActive
                        ? "scale-105 border-[#D8C5A8] opacity-100 ring-1 ring-[#D8C5A8]/60"
                        : "border-white/15 opacity-45 hover:opacity-80",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.cover_url} alt={p.title} className="size-full object-cover" />
                  </button>
                );
              })}
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
