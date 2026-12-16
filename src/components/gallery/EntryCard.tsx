"use client";
import { coverPosition } from "@/lib/entry-access";

import { motion } from "framer-motion";
import { BookOpen, Disc3, Film, MapPin, Star } from "lucide-react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { AutoEditorialCover } from "@/components/gallery/AutoEditorialCover";
import { getAspectClass } from "@/lib/aspect";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { EASE, formatDate } from "@/lib/motion";
import type { Entry, EssayEntry, MediaEntry, MediaKind, PhotoEntry, ThoughtEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface EntryCardProps {
  entry: Entry;
  issueNumber?: number;
  onSelect: (entry: Entry) => void;
}

export function EntryCard({ entry, issueNumber, onSelect }: EntryCardProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(entry);
    }
  };

  return (
    <motion.article
      role="button"
      tabIndex={0}
      aria-label={`阅读：${entry.title}`}
      onClick={() => onSelect(entry)}
      onKeyDown={handleKeyDown}
      onPointerMove={handleGlowPointerMove}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.42, ease: EASE }}
      className={cn(
        "glow-card group relative cursor-pointer overflow-hidden rounded-[6px] border border-subtle bg-card shadow-card outline-none",
        "focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]",
      )}
    >
      <GlowBorder />
      {entry.type === "essay" && <EssayCardBody entry={entry} issueNumber={issueNumber} />}
      {entry.type === "thought" && <ThoughtCardBody entry={entry} />}
      {entry.type === "photo" && <PhotoCardBody entry={entry} />}
      {entry.type === "media" && <MediaCardBody entry={entry} />}
    </motion.article>
  );
}

/* ---------------- 1. 随笔长文卡（完全还原原图比例与纯净封面，点击卡片即读全文，绝不印“阅读全文”） ---------------- */
function EssayCardBody({ entry, issueNumber }: { entry: EssayEntry; issueNumber?: number }) {
  const aspectCls = getAspectClass(entry.aspect_ratio, "3:4");

  if (!entry.cover_url) {
    return (
      <div className={cn("w-full overflow-hidden", aspectCls)}>
        <div className="size-full transition-transform duration-700 ease-out group-hover:scale-[1.02]">
          <AutoEditorialCover
            template={entry.cover_template}
            title={entry.title}
            excerpt={entry.excerpt}
            date={entry.created_at}
            tags={entry.tags}
            issue={issueNumber}
            readingMinutes={entry.reading_minutes}
          />
        </div>
      </div>
    );
  }

  const isCompact =
    entry.aspect_ratio === "16:9" || entry.aspect_ratio === "3:2" || entry.aspect_ratio === "4:3";

  return (
    <div className={cn("relative w-full overflow-hidden", aspectCls)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        style={coverPosition(entry.meta)}
        src={entry.cover_url}
        alt={entry.title}
        className={cn(
          "print-reveal-img size-full object-cover group-hover:scale-[1.035]",
          entry.collection === "figures" ? "object-top" : "object-center",
        )}
      />
      <div aria-hidden className="print-reveal-halftone pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(18,16,14,0.34)_100%)]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141210]/90 via-[#141210]/42 to-transparent" />

      <div
        className={cn(
          "absolute inset-0 flex flex-col justify-between text-[#F6F4EF]",
          isCompact ? "p-3.5" : "p-4 sm:p-5",
        )}
      >
        <div>
          <span
            className="inline-block rounded-[2px] border bg-black/55 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] backdrop-blur-sm"
            style={{
              borderColor:
                entry.collection === "tech" || entry.collection === "study"
                  ? "color-mix(in srgb, var(--accent-3) 50%, transparent)"
                  : entry.collection === "figures" || entry.collection === "politics"
                    ? "color-mix(in srgb, var(--accent-2) 50%, transparent)"
                    : "color-mix(in srgb, var(--accent) 45%, transparent)",
              color:
                entry.collection === "tech" || entry.collection === "study"
                  ? "var(--accent-3)"
                  : entry.collection === "figures" || entry.collection === "politics"
                    ? "var(--accent-2)"
                    : "var(--accent)",
            }}
          >
            {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          </span>
        </div>

        <div className="min-w-0">
          <h3
            className={cn(
              "font-serif font-bold leading-snug tracking-wide",
              isCompact ? "line-clamp-1 text-[16px]" : "line-clamp-2 text-[19px]",
            )}
          >
            {entry.title}
          </h3>
          {entry.excerpt && (
            <p
              className={cn(
                "text-[#F6F4EF]/78",
                isCompact ? "mt-1 line-clamp-1 text-[12px] leading-5" : "mt-1.5 line-clamp-2 text-[12.5px] leading-5",
              )}
            >
              {entry.excerpt}
            </p>
          )}
          <div
            className={cn(
              "flex items-center justify-between border-t border-white/15 font-mono text-[10px] tracking-wider text-[#F6F4EF]/65",
              isCompact ? "mt-2 pt-1.5" : "mt-3 pt-2",
            )}
          >
            <span>{formatDate(entry.created_at)}</span>
            <span>{entry.reading_minutes} min</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 2. 闪念金句卡（支持任意比例 + 可选封面图） ---------------- */
function ThoughtCardBody({ entry }: { entry: ThoughtEntry }) {
  const aspectCls = getAspectClass(entry.aspect_ratio, "1:1");
  const displayBody =
    entry.excerpt?.trim() ||
    entry.content?.trim() ||
    entry.title?.trim() ||
    "";
  const showTitle =
    Boolean(entry.title?.trim()) &&
    entry.title.trim() !== "无题" &&
    !displayBody.startsWith(entry.title.trim());

  if (entry.cover_url) {
    return (
      <div className={cn("relative flex w-full flex-col justify-between overflow-hidden p-6 text-[#F6F4EF] sm:p-7", aspectCls)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          style={coverPosition(entry.meta)}
            src={entry.cover_url}
          alt={entry.title}
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/88 via-[#12100E]/50 to-[#12100E]/35" />

        <div className="relative flex items-start justify-between">
          <span
            aria-hidden
            className="select-none font-serif text-[48px] leading-[0.8]"
            style={{ color: "var(--accent-2)" }}
          >
            “
          </span>
          <span
            className="rounded-[2px] border bg-black/55 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] backdrop-blur-md"
            style={{
              borderColor: "color-mix(in srgb, var(--accent-2) 50%, transparent)",
              color: "var(--accent-2)",
            }}
          >
            {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          </span>
        </div>

        <div className="relative my-auto py-3">
          {showTitle && (
            <h3 className="mb-1.5 font-serif text-[14px] font-semibold tracking-wide text-white/80">
              {entry.title}
            </h3>
          )}
          <p className="line-clamp-5 font-serif text-[18px] leading-[1.75] tracking-wide text-[#F6F4EF] sm:text-[19px]">
            {displayBody}
          </p>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/20 pt-3 font-mono text-[11px] text-white/70">
          <span className="truncate">{entry.tags[0] ? `#${entry.tags[0]}` : "随想"}</span>
          <span>{formatDate(entry.created_at)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex w-full flex-col justify-between p-6 sm:p-7", aspectCls)}>
      <div className="flex items-start justify-between">
        <span
          aria-hidden
          className="select-none font-serif text-[56px] leading-[0.8] opacity-75"
          style={{ color: "var(--accent-2)" }}
        >
          “
        </span>
        <span
          className="rounded-[2px] border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em]"
          style={{
            borderColor: "color-mix(in srgb, var(--accent-2) 45%, transparent)",
            color: "var(--accent-2)",
          }}
        >
          {COLLECTION_MAP[resolveEntryCollection(entry)].title}
        </span>
      </div>

      <div className="my-auto py-3">
        {showTitle && (
          <h3 className="mb-1.5 font-serif text-[14px] font-semibold tracking-wide text-muted">
            {entry.title}
          </h3>
        )}
        <p
          className="line-clamp-5 font-serif text-[18px] leading-[1.8] tracking-wide text-ink sm:text-[20px]"
          style={{ color: "var(--text-primary)" }}
        >
          {displayBody}
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-subtle pt-3.5 font-mono text-[11px] text-muted">
        <span className="truncate">{entry.tags[0] ? `#${entry.tags[0]}` : "随想"}</span>
        <span>{formatDate(entry.created_at)}</span>
      </div>
    </div>
  );
}

/* ---------------- 3. 影像卡（支持任意常见比例） ---------------- */
function PhotoCardBody({ entry }: { entry: PhotoEntry }) {
  const aspectCls = getAspectClass(entry.aspect_ratio ?? entry.aspect, "3:4");
  return (
    <div className={cn("relative w-full overflow-hidden", aspectCls)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        style={coverPosition(entry.meta)}
            src={entry.cover_url}
        alt={entry.title}
        className="print-reveal-img size-full object-cover group-hover:scale-[1.04]"
      />
      <div aria-hidden className="print-reveal-halftone pointer-events-none absolute inset-0" />

      {/* 默认极淡地标角标，触屏设备也可见 */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-[2px] border border-white/20 bg-black/45 px-2 py-0.5 text-[10.5px] text-white/90 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0">
        <MapPin className="size-3 text-accent" strokeWidth={1.8} />
        <span>{entry.location}</span>
      </div>

      {/* 悬停浮现暗色渐变与拍摄地 / 短句 */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#12100E]/90 via-[#12100E]/35 to-transparent p-5 text-[#F6F4EF] opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
        <div className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-white/80">
          <MapPin className="size-3.5 text-[#E07A5F]" strokeWidth={1.8} />
          <span>{entry.location}</span>
        </div>
        <p className="mt-2 font-serif text-[17px] leading-snug tracking-wide">{entry.excerpt}</p>
        <div className="mt-3 flex items-center justify-between font-mono text-[10.5px] tracking-wider text-white/60">
          <span className="truncate pr-2">{entry.camera ?? entry.title}</span>
          <span className="shrink-0">{formatDate(entry.created_at)}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4. 书影音卡（3:4） ---------------- */
const MEDIA_META: Record<MediaKind, { label: string; icon: typeof BookOpen }> = {
  book: { label: "书", icon: BookOpen },
  film: { label: "影", icon: Film },
  music: { label: "音", icon: Disc3 },
};

function MediaCardBody({ entry }: { entry: MediaEntry }) {
  const meta = MEDIA_META[entry.media_kind];
  const KindIcon = meta.icon;
  const aspectCls = getAspectClass(entry.aspect_ratio, "3:4");

  return (
    <div className="flex w-full flex-col overflow-hidden bg-card">
      {/* 上半区：完整无遮挡海报画面（绝不用文字遮盖人物与构图） */}
      <div className={cn("relative w-full overflow-hidden bg-canvas/40", aspectCls)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          style={coverPosition(entry.meta)}
            src={entry.cover_url}
          alt={entry.title}
          className="print-reveal-img size-full object-cover object-top group-hover:scale-[1.04]"
        />
        <div aria-hidden className="print-reveal-halftone pointer-events-none absolute inset-0" />

        {/* 顶部轻量类型角标 */}
        <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-[2px] border border-white/20 bg-black/55 px-2 py-0.5 text-[10px] text-white/95 backdrop-blur-md">
          <KindIcon className="size-3" strokeWidth={1.6} />
          <span className="font-serif tracking-widest">{meta.label}</span>
        </div>
      </div>

      {/* 下半区：独立杂志信息铭牌（不遮挡海报、完整显示片名与评分） */}
      <div className="border-t border-subtle bg-card p-3.5 text-ink sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <RatingStars rating={entry.rating} />
          <span className="font-mono text-[11px] font-medium tracking-wider text-muted">
            {entry.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 font-serif text-[15.5px] font-bold leading-snug tracking-wide text-ink sm:text-[16.5px]">
          {entry.title}
        </h3>

        {entry.creator && (
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{entry.creator}</p>
        )}

        {entry.verdict && (
          <p className="mt-2 line-clamp-2 text-[12px] leading-5 text-muted/90">
            {entry.verdict}
          </p>
        )}
      </div>
    </div>
  );
}

export function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`评分 ${rating} / 5`}>
      {[1, 2, 3, 4, 5].map((index) => {
        const fill = Math.max(0, Math.min(1, rating - (index - 1)));
        return (
          <span key={index} className="relative inline-block size-3.5">
            <Star className="size-3.5 text-muted/30" strokeWidth={1.5} />
            {fill > 0 && (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className="size-3.5 fill-accent text-accent" strokeWidth={1.5} />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
