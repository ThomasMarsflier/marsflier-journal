"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { resolveEntryCollection } from "@/lib/collections";
import { EASE } from "@/lib/motion";
import type { Entry, FavoriteTrack, GalleryFilter, WeReadOverview } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PortalAccordionStripProps {
  sectionRef?: RefObject<HTMLElement | null>;
  entries: Entry[];
  tracks: FavoriteTrack[];
  weread: WeReadOverview;
  onEnterSection: (filter: GalleryFilter) => void;
}

interface AccordionBand {
  key: GalleryFilter;
  index: string;
  enTitle: string;
  zhTitle: string;
  tagline: string;
  countLabel: string;
  latestTitle: string;
}

/**
 * 纯净报刊版手风琴目录带（去彩色色块，统一温纸炭墨 1px 细线质感）：
 * 点击任意栏目后立刻锁死悬停响应，配合印刷机切页幕布，彻底杜绝滚动过程中被其它栏目「截胡」的问题。
 */
export function PortalAccordionStrip({
  sectionRef,
  entries,
  tracks,
  weread,
  onEnterSection,
}: PortalAccordionStripProps) {
  const { playSound } = useSensory();
  const [expandedKey, setExpandedKey] = useState<GalleryFilter>("essay");
  const [isLocked, setIsLocked] = useState(false);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
      }
    };
  }, []);

  const handleSelectBand = (key: GalleryFilter) => {
    if (isLocked) return;
    setIsLocked(true);
    setExpandedKey(key);
    playSound("click");
    onEnterSection(key);
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
    }
    lockTimerRef.current = window.setTimeout(() => {
      setIsLocked(false);
      lockTimerRef.current = null;
    }, 900);
  };

  const bands = useMemo<AccordionBand[]>(() => {
    const essays = entries.filter((e) => resolveEntryCollection(e) === "essay");
    const photos = entries.filter((e) => resolveEntryCollection(e) === "photo");
    const thoughts = entries.filter((e) => resolveEntryCollection(e) === "thought");

    return [
      {
        key: "essay",
        index: "01",
        enTitle: "ESSAYS",
        zhTitle: "长文随笔",
        tagline: "把生活过成一篇不必迎合算法的慢随笔",
        countLabel: `${String(essays.length).padStart(2, "0")} 篇`,
        latestTitle: essays[0]?.title || "持续落笔中…",
      },
      {
        key: "photo",
        index: "02",
        enTitle: "FRAMES",
        zhTitle: "光影胶片",
        tagline: "把某个安静午后的光线与几何压进 35mm 底片",
        countLabel: `${String(photos.length).padStart(2, "0")} 帧`,
        latestTitle: photos[0]?.title || "暗房胶片收录中…",
      },
      {
        key: "bookshelf",
        index: "03",
        enTitle: "EX LIBRIS",
        zhTitle: "私家藏书",
        tagline: "同步微信读书书架与划线批注，一座随身避难所",
        countLabel: `${String(weread.shelf.totalPublic).padStart(2, "0")} 册`,
        latestTitle: weread.shelf.books[0]?.title || "书架同步中…",
      },
      {
        key: "music",
        index: "04",
        enTitle: "VINYL",
        zhTitle: "私藏黑胶",
        tagline: "留给雨夜与深夜写字时的私密循环歌单",
        countLabel: `${String(tracks.length).padStart(2, "0")} 首`,
        latestTitle: tracks[0]?.title || "黑胶唱片架整理中…",
      },
      {
        key: "thought",
        index: "05",
        enTitle: "FRAGMENTS",
        zhTitle: "闪念手记",
        tagline: "在灵感散去之前，先替它留下一张便签",
        countLabel: `${String(thoughts.length).padStart(2, "0")} 则`,
        latestTitle: thoughts[0]?.title || "随时记录当下闪念…",
      },
    ];
  }, [entries, tracks, weread]);

  return (
    <section
      ref={sectionRef}
      id="accordion-portal"
      aria-label="栏目手风琴索引"
      className="relative z-20 w-full border-t border-subtle bg-canvas text-ink"
    >
      {/* 顶部极简报刊栏眉 */}
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 font-mono text-[10.5px] uppercase tracking-[0.26em] text-muted sm:px-10">
        <span>INDEX · SECTION DIRECTORY</span>
        <span className="hidden sm:inline">HOVER TO PREVIEW · CLICK TO PRESS</span>
      </div>

      <div
        className={cn(
          "divide-y divide-[var(--border-subtle)] border-y border-subtle",
          isLocked && "pointer-events-none",
        )}
      >
        {bands.map((band) => {
          const isOpen = expandedKey === band.key;
          return (
            <div
              key={band.key}
              onMouseEnter={() => {
                if (isLocked) return;
                if (expandedKey !== band.key) {
                  setExpandedKey(band.key);
                  playSound("hover");
                }
              }}
              onClick={() => handleSelectBand(band.key)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectBand(band.key);
                }
              }}
              className={cn(
                "group relative cursor-pointer overflow-hidden transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
                isOpen ? "bg-card/80" : "bg-canvas hover:bg-card/45",
              )}
            >
              <div className="mx-auto max-w-[1440px] px-5 sm:px-10">
                <div
                  className={cn(
                    "flex flex-col justify-between gap-3 transition-[padding] duration-400 ease-out sm:flex-row sm:items-center",
                    isOpen ? "py-4 sm:py-6" : "py-2.5 sm:py-3.5",
                  )}
                >
                  {/* 左侧：编号 + 滑动箭头 + 极简报刊标题 */}
                  <div className="flex min-w-0 items-center gap-3 sm:gap-5">
                    <span className="font-mono text-[11px] font-semibold tracking-[0.2em] text-[var(--ink-kicker)]">
                      {band.index}
                    </span>

                    <motion.span
                      animate={{
                        x: isOpen ? 0 : -8,
                        opacity: isOpen ? 1 : 0.22,
                      }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className="hidden text-ink sm:inline-flex"
                    >
                      <ArrowRight className="size-6" strokeWidth={1.5} />
                    </motion.span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <h3
                          className={cn(
                            "font-display font-bold uppercase tracking-[0.04em] transition-[font-size,color] duration-400 ease-out",
                            isOpen
                              ? "text-3xl text-ink sm:text-5xl"
                              : "text-xl text-ink/70 sm:text-2xl",
                          )}
                        >
                          {band.enTitle}
                        </h3>
                        <span className="font-serif text-[15px] font-medium tracking-wider text-muted transition-colors group-hover:text-ink sm:text-base">
                          {band.zhTitle}
                        </span>
                      </div>

                      <motion.div
                        initial={false}
                        animate={{
                          height: isOpen ? "auto" : 0,
                          opacity: isOpen ? 1 : 0,
                        }}
                        transition={{ duration: 0.32, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                          <span>{band.tagline}</span>
                          <span className="hidden opacity-35 sm:inline">·</span>
                          <span className="font-serif text-ink/85">
                            最新：《{band.latestTitle}》
                          </span>
                        </div>
                      </motion.div>
                    </div>
                  </div>

                  {/* 右侧：作品数量 + 克制进入胶囊 */}
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <span className="font-mono text-[11px] tracking-[0.18em] text-muted">
                      {band.countLabel}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-all duration-300",
                        isOpen
                          ? "border-ink bg-ink text-canvas"
                          : "border-subtle bg-transparent text-muted group-hover:border-ink/40 group-hover:text-ink",
                      )}
                    >
                      <span>ENTER</span>
                      <ArrowRight
                        className={cn(
                          "size-3 transition-transform duration-300",
                          isOpen && "translate-x-0.5",
                        )}
                      />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
