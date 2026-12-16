"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { resolveEntryCollection } from "@/lib/collections";
import { EASE } from "@/lib/motion";
import type { Entry, FavoriteTrack, GalleryFilter, WeReadOverview } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PortalAccordionStripProps {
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
  /** 温纸炭墨克制色调变量（不破坏全站低饱和高级感） */
  bandBgClass: string;
  accentDotClass: string;
}

/**
 * 参考 Monument TV 的手风琴式通栏导航带（温纸炭墨克制版）：
 * 悬停或点击任意栏目条时平滑纵向展开，显示最新一篇标题、篇数与滑动箭头，点击直达对应画廊分区。
 */
export function PortalAccordionStrip({
  entries,
  tracks,
  weread,
  onEnterSection,
}: PortalAccordionStripProps) {
  const { playSound } = useSensory();
  const [expandedKey, setExpandedKey] = useState<GalleryFilter>("essay");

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
        bandBgClass:
          "bg-[#EFECE4] hover:bg-[#EAE5DA] dark:bg-[#131217] dark:hover:bg-[#19171E]",
        accentDotClass: "bg-[var(--accent)]",
      },
      {
        key: "photo",
        index: "02",
        enTitle: "FRAMES",
        zhTitle: "光影胶片",
        tagline: "把某个安静午后的光线与几何压进 35mm 底片",
        countLabel: `${String(photos.length).padStart(2, "0")} 帧`,
        latestTitle: photos[0]?.title || "暗房胶片收录中…",
        bandBgClass:
          "bg-[#E8E4DA] hover:bg-[#E2DDD1] dark:bg-[#111319] dark:hover:bg-[#161922]",
        accentDotClass: "bg-[var(--accent-2)]",
      },
      {
        key: "bookshelf",
        index: "03",
        enTitle: "EX LIBRIS",
        zhTitle: "私家藏书",
        tagline: "同步微信读书书架与划线批注，一座可随身携带的避难所",
        countLabel: `${String(weread.shelf.totalPublic).padStart(2, "0")} 册`,
        latestTitle: weread.shelf.books[0]?.title || "书架同步中…",
        bandBgClass:
          "bg-[#E5E7E1] hover:bg-[#DDE0D8] dark:bg-[#101514] dark:hover:bg-[#151C1B]",
        accentDotClass: "bg-[var(--accent-3)]",
      },
      {
        key: "music",
        index: "04",
        enTitle: "VINYL",
        zhTitle: "私藏黑胶",
        tagline: "留给雨夜与深夜写字时的私密循环歌单",
        countLabel: `${String(tracks.length).padStart(2, "0")} 首`,
        latestTitle: tracks[0]?.title || "黑胶唱片架整理中…",
        bandBgClass:
          "bg-[#ECE6E2] hover:bg-[#E5DDD7] dark:bg-[#161113] dark:hover:bg-[#1E1619]",
        accentDotClass: "bg-[var(--accent-2)]",
      },
      {
        key: "thought",
        index: "05",
        enTitle: "FRAGMENTS",
        zhTitle: "闪念手记",
        tagline: "在灵感散去之前，先替它留下一张便签",
        countLabel: `${String(thoughts.length).padStart(2, "0")} 则`,
        latestTitle: thoughts[0]?.title || "随时记录当下闪念…",
        bandBgClass:
          "bg-[#F2EFE8] hover:bg-[#EBE7DD] dark:bg-[#141418] dark:hover:bg-[#1B1B21]",
        accentDotClass: "bg-[var(--accent)]",
      },
    ];
  }, [entries, tracks, weread]);

  return (
    <section
      id="accordion-portal"
      aria-label="栏目手风琴索引"
      className="relative z-20 w-full border-t border-subtle bg-canvas text-ink"
    >
      {/* 顶部极简报刊栏眉 */}
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 font-mono text-[10.5px] uppercase tracking-[0.26em] text-muted sm:px-10">
        <span>INDEX · SECTION DIRECTORY</span>
        <span className="hidden sm:inline">HOVER TO PREVIEW · CLICK TO ENTER</span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)] border-y border-subtle">
        {bands.map((band) => {
          const isOpen = expandedKey === band.key;
          return (
            <div
              key={band.key}
              onMouseEnter={() => {
                if (expandedKey !== band.key) {
                  setExpandedKey(band.key);
                  playSound("hover");
                }
              }}
              onClick={() => {
                playSound("click");
                onEnterSection(band.key);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  playSound("click");
                  onEnterSection(band.key);
                }
              }}
              className={cn(
                "group relative cursor-pointer overflow-hidden transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
                band.bandBgClass,
              )}
            >
              <div className="mx-auto max-w-[1440px] px-5 sm:px-10">
                <div
                  className={cn(
                    "flex flex-col justify-between gap-4 transition-[padding] duration-500 ease-out sm:flex-row sm:items-center",
                    isOpen ? "py-7 sm:py-10" : "py-4 sm:py-5",
                  )}
                >
                  {/* 左侧：编号 + 滑动箭头 + 超大英文/中文栏目标题 */}
                  <div className="flex min-w-0 items-center gap-4 sm:gap-7">
                    <span className="font-mono text-[11px] tracking-[0.2em] text-muted">
                      {band.index}
                    </span>

                    <motion.span
                      animate={{
                        x: isOpen ? 0 : -10,
                        opacity: isOpen ? 1 : 0.28,
                      }}
                      transition={{ duration: 0.4, ease: EASE }}
                      className="hidden text-accent sm:inline-flex"
                    >
                      <ArrowRight className="size-7" strokeWidth={1.6} />
                    </motion.span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <h3
                          className={cn(
                            "font-display font-bold uppercase tracking-[0.04em] transition-[font-size,color] duration-500 ease-out",
                            isOpen
                              ? "text-3xl text-ink sm:text-5xl md:text-[54px]"
                              : "text-xl text-ink/75 sm:text-3xl",
                          )}
                        >
                          {band.enTitle}
                        </h3>
                        <span className="font-serif text-[15px] font-semibold tracking-wider text-muted transition-colors group-hover:text-accent sm:text-lg">
                          {band.zhTitle}
                        </span>
                      </div>

                      {/* 展开态显示的诗意导语与最新作品名 */}
                      <motion.div
                        initial={false}
                        animate={{
                          height: isOpen ? "auto" : 0,
                          opacity: isOpen ? 1 : 0,
                        }}
                        transition={{ duration: 0.38, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                          <span>{band.tagline}</span>
                          <span className="hidden opacity-35 sm:inline">·</span>
                          <span className="inline-flex items-center gap-1.5 font-serif text-ink/90">
                            <span className={cn("size-1.5 rounded-full", band.accentDotClass)} />
                            最新：《{band.latestTitle}》
                          </span>
                        </div>
                      </motion.div>
                    </div>
                  </div>

                  {/* 右侧：作品数量 + 磁吸箭头按钮 */}
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <span className="font-mono text-[11.5px] tracking-[0.18em] text-muted">
                      {band.countLabel}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] transition-all duration-300",
                        isOpen
                          ? "border-ink bg-ink text-canvas"
                          : "border-subtle bg-card/70 text-muted group-hover:border-accent/50 group-hover:text-ink",
                      )}
                    >
                      <span>ENTER</span>
                      <ArrowRight
                        className={cn(
                          "size-3.5 transition-transform duration-300",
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
