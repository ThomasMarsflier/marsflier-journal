"use client";

import { motion } from "framer-motion";
import { BookOpen, ExternalLink, Headphones, Pin } from "lucide-react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { EASE } from "@/lib/motion";
import type { WeReadShelfAlbum, WeReadShelfBook } from "@/lib/types";
import { cn } from "@/lib/utils";

export function formatWeReadDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours}小时${mins}分钟`;
  if (hours > 0) return `${hours}小时`;
  return `${mins}分钟`;
}

export function formatWeReadDate(ts: number): string {
  if (!ts || ts <= 0) return "";
  const d = new Date(ts * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

interface BookCardProps {
  book: WeReadShelfBook;
  /** 可选：该书在当前周期的阅读时长（秒） */
  readTimeSeconds?: number;
  /** 可选：显示「微信读书」角标（在全部画廊混排时展示） */
  showSourceBadge?: boolean;
  /** 可选：点击书封打开站内划线与书摘浮层 */
  onOpenNotes?: (book: WeReadShelfBook) => void;
}

/**
 * 杂志级精装书籍卡片（3:4）
 * 统一用于「全部画廊」混排与「书架」专属分面板。
 */
export function BookCard({
  book,
  readTimeSeconds,
  showSourceBadge = false,
  onOpenNotes,
}: BookCardProps) {
  const link = book.readerLink || book.deepLink;
  const dateText = formatWeReadDate(book.readUpdateTime);

  const cardInner = (
    <motion.article
      layout="position"
      onPointerMove={handleGlowPointerMove}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.45, ease: EASE }}
      onClick={onOpenNotes ? () => onOpenNotes(book) : undefined}
      className={cn(
        "glow-card group relative aspect-[3/4] w-full overflow-hidden rounded-[20px] bg-card shadow-card",
        (link || onOpenNotes) && "cursor-pointer",
      )}
    >
      <GlowBorder />
      {/* 全幅书封 */}
      {book.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={book.cover}
          alt={book.title}
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center bg-[#EEE7DB] p-6 text-center text-[#1C1917] dark:bg-[#24201C] dark:text-[#EDE6DA]">
          <BookOpen className="mb-3 size-6 text-accent/70" strokeWidth={1.4} />
          <p className="font-serif text-lg font-bold leading-snug">{book.title}</p>
          <p className="mt-1.5 text-xs opacity-65">{book.author}</p>
        </div>
      )}

      {/* 精装书脊光影 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0) 4.5%, rgba(255,255,255,0.16) 6.5%, rgba(255,255,255,0) 10.5%)",
        }}
      />

      {/* 顶部角标：微信读书 / 置顶 / 状态 */}
      <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {showSourceBadge && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10.5px] tracking-wider text-white/90 backdrop-blur-md">
              <BookOpen className="size-3" strokeWidth={1.6} />
              <span className="font-serif">书架</span>
            </span>
          )}
          {book.isTop === 1 && (
            <span className="grid size-6 place-items-center rounded-full bg-accent text-[#FBF3EA] shadow">
              <Pin className="size-3" strokeWidth={2} />
            </span>
          )}
        </div>

        <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-white/90 backdrop-blur-md">
          {book.finishReading === 1 ? "已读完" : "在读"}
        </span>
      </div>

      {/* 底部磨砂书签铭牌 */}
      <div className="absolute inset-x-0 bottom-0 border-t border-white/12 bg-[#161412]/68 p-4 text-[#F6F4EF] backdrop-blur-xl">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate font-serif text-[16.5px] font-semibold tracking-wide">
            {book.title}
          </h3>
          {link &&
            (onOpenNotes ? (
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                title="在微信读书打开阅读"
                aria-label={`在微信读书打开 ${book.title}`}
                className="shrink-0 opacity-60 transition-opacity duration-300 hover:text-accent hover:opacity-100"
              >
                <ExternalLink className="size-3.5" strokeWidth={1.6} />
              </a>
            ) : (
              <span
                aria-hidden
                className="shrink-0 opacity-60 transition-opacity duration-300 group-hover:text-accent group-hover:opacity-100"
              >
                <ExternalLink className="size-3.5" strokeWidth={1.6} />
              </span>
            ))}
        </div>

        <p className="mt-1 truncate text-[12px] text-white/70">
          {book.author || "微信读书"}
          {book.category ? ` · ${book.category}` : ""}
        </p>

        <div className="mt-2.5 flex items-center justify-between border-t border-white/12 pt-2 font-mono text-[10.5px] text-white/65">
          <span>
            {readTimeSeconds && readTimeSeconds >= 60
              ? `已读 ${formatWeReadDuration(readTimeSeconds)}`
              : dateText
                ? `最近 ${dateText}`
                : "在读中"}
          </span>
          {readTimeSeconds && readTimeSeconds >= 60 && dateText ? (
            <span>{dateText}</span>
          ) : null}
        </div>
      </div>
    </motion.article>
  );

  if (onOpenNotes) {
    return cardInner;
  }

  if (link) {
    return (
      <a href={link} target="_blank" rel="noreferrer" className="block">
        {cardInner}
      </a>
    );
  }
  return cardInner;
}

/** 有声书专辑卡片（1:1 唱片感） */
export function AlbumCard({ album }: { album: WeReadShelfAlbum }) {
  const dateText = formatWeReadDate(album.readUpdateTime);
  return (
    <motion.article
      layout="position"
      onPointerMove={handleGlowPointerMove}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="glow-card group relative aspect-square w-full overflow-hidden rounded-[20px] bg-card shadow-card"
    >
      <GlowBorder />
      {album.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={album.cover}
          alt={album.name}
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="grid size-full place-items-center bg-canvas text-muted">
          <Headphones className="size-8" strokeWidth={1.4} />
        </div>
      )}

      <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10.5px] text-white/90 backdrop-blur-md">
        <Headphones className="size-3" strokeWidth={1.6} />
        <span>有声书</span>
      </span>

      <div className="absolute inset-x-0 bottom-0 border-t border-white/12 bg-[#161412]/68 p-4 text-[#F6F4EF] backdrop-blur-xl">
        <h3 className="truncate font-serif text-[16px] font-semibold tracking-wide">
          {album.name}
        </h3>
        <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-white/70">
          <span className="truncate">{album.authorName}</span>
          {dateText && <span className="shrink-0 font-mono text-[10.5px]">{dateText}</span>}
        </div>
      </div>
    </motion.article>
  );
}
