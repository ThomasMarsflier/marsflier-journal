"use client";

import { motion } from "framer-motion";
import {
  Dices,
  Feather,
  Film,
  MessageSquareText,
  RotateCcw,
  Search,
  Shuffle,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { AnnualReportPanel } from "@/components/annual/AnnualReportPanel";
import { ArchivePanel } from "@/components/archive/ArchivePanel";
import { BookCard } from "@/components/bookshelf/BookCard";
import { BookNotesModal } from "@/components/bookshelf/BookNotesModal";
import { BookshelfPanel } from "@/components/bookshelf/BookshelfPanel";
import { CollectionIcon } from "@/components/common/CollectionIcon";
import { DiscourseVaultGate } from "@/components/common/DiscourseVaultGate";
import { KineticFooterWordmark } from "@/components/common/KineticFooterWordmark";
import { GuestCommunityPanel } from "@/components/community/GuestCommunityPanel";
import { EntryCard } from "@/components/gallery/EntryCard";
import { PhotoLightbox } from "@/components/gallery/PhotoLightbox";
import { StartHereCard } from "@/components/gallery/StartHereCard";
import { GraphPanel } from "@/components/graph/GraphPanel";
import { MusicPanel } from "@/components/music/MusicPanel";
import { MusicTrackCard } from "@/components/music/MusicTrackCard";
import { NowPanel } from "@/components/now/NowPanel";
import { useGlobalMusic } from "@/components/providers/GlobalMusicProvider";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { Edition } from "./Edition";
import { COLLECTION_MAP, COLLECTIONS, isContentCollection, resolveEntryCollection } from "@/lib/collections";
import { formatDate } from "@/lib/motion";
import type {
  Entry,
  FavoriteTrack,
  GalleryFilter,
  PhotoEntry,
  Profile,
  WeReadOverview,
  WeReadShelfBook,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface MasonryGalleryProps {
  galleryRef: RefObject<HTMLElement | null>;
  profile: Profile;
  entries: Entry[];
  allEntries: Entry[];
  tracks: FavoriteTrack[];
  weread: WeReadOverview;
  filter: GalleryFilter;
  onFilterChange?: (f: GalleryFilter) => void;
  onSelectEntry: (entry: Entry) => void;
  onOpenSearch: () => void;
  onOpenAskGarden?: () => void;
  onOpenReaderPass?: () => void;
  discourseUnlocked?: boolean;
  onDiscourseUnlocked?: () => void;
  onEntryDeleted?: (entryId: string) => void;
}

type SpreadVariant = "banner" | "float-left" | "float-right";

type BroadsheetBlock =
  | { kind: "start-here"; key: string }
  | { kind: "feature-spread"; key: string; entry: Entry; issueNumber?: number; variant: SpreadVariant }
  | { kind: "text-column"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "briefs-column"; key: string; items: Entry[] }
  | { kind: "plate-entry"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "weread-book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "music-track"; key: string; track: FavoriteTrack };

/** 参差游走的报刊横向大版带（每条版带采用不同栏宽切分，竖向分隔线像真报纸一样错位弯折，绝不死板切方块） */
type BroadsheetBand =
  | {
      kind: "split-7-5";
      key: string;
      primary: BroadsheetBlock;
      rail: BroadsheetBlock[];
    }
  | {
      kind: "split-4-8";
      key: string;
      rail: BroadsheetBlock[];
      primary: BroadsheetBlock;
    }
  | {
      kind: "split-5-7";
      key: string;
      rail: BroadsheetBlock[];
      primary: BroadsheetBlock;
    }
  | {
      kind: "trio-4-4-4";
      key: string;
      cols: BroadsheetBlock[];
    };

/** 提取可直接印在报面上的多段文章正文（去除 Markdown 标记，优先长正文） */
function extractBroadsheetParagraphs(entry: Entry, maxLen = 1050): string[] {
  const contentClean = (entry.content?.trim() || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[*_`~]/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
  const excerptClean = entry.excerpt?.trim() || "";
  const raw = contentClean.length >= excerptClean.length ? contentClean : excerptClean;
  if (!raw || raw === entry.title.trim()) return [];
  const truncated = raw.length <= maxLen ? raw : `${raw.slice(0, maxLen).trimEnd()}……`;
  return truncated
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * 参差多变的大图图文专题：
 * - banner: 超宽整栏原比例大图 + 下方双栏/三栏密集 The Fold 报刊正文，绝无图下黑洞！
 * - float-left / float-right: 放大原比例照片（占宽 58%）+ 正文沿图片侧边与底部弯折环绕流淌，自然贴合零留白！
 * 点击照片或文字直接进入全文阅读。
 */
function BroadsheetFeatureSpread({
  entry,
  issueNumber,
  variant,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  variant: SpreadVariant;
  onSelect: (entry: Entry) => void;
}) {
  const paragraphs = extractBroadsheetParagraphs(entry, 1080);

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`阅读：${entry.title}`}
      onClick={() => onSelect(entry)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(entry);
        }
      }}
      className="group cursor-pointer text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-1 font-mono text-[9px] uppercase tracking-[0.2em]">
        <span className="font-semibold text-[var(--ink-kicker)]">
          {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
        </span>
        <span className="text-[var(--ink-meta)]">
          {formatDate(entry.created_at)}
          {entry.type === "essay" ? ` · ${entry.reading_minutes} MIN` : ""}
        </span>
      </div>

      {/* The Fold 风格大字号衬线标题 */}
      <h3 className="font-serif text-[clamp(1.45rem,2.4vw,2.2rem)] font-bold leading-[1.15] tracking-[-0.015em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)] [text-wrap:balance]">
        {entry.title}
      </h3>

      {variant === "banner" ? (
        <div className="mt-3">
          {entry.cover_url && (
            <figure className="mb-3 overflow-hidden border border-[var(--ink-rule)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={entry.cover_url}
                alt={entry.title}
                loading="lazy"
                className="print-reveal-img block h-auto w-full"
              />
            </figure>
          )}
          {paragraphs.length > 0 && (
            <div className="space-y-1.5 text-justify font-serif text-[12px] leading-[1.68] text-[var(--ink-body)] sm:columns-2 sm:gap-5 sm:[column-rule:1px_solid_var(--ink-rule)]">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={cn(
                    "break-inside-avoid-column",
                    idx === 0 &&
                      "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[2.15rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
                  )}
                >
                  {p}
                </p>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* L 型弯折环绕排版：照片放大至 58% 原比例呈现，密集正文沿照片旁侧与下方自然流淌，零空白 */
        <div className="mt-3 flow-root">
          {entry.cover_url && (
            <figure
              className={cn(
                "mb-2.5 overflow-hidden border border-[var(--ink-rule)] sm:mb-2 sm:w-[58%]",
                variant === "float-left" ? "sm:float-left sm:mr-4" : "sm:float-right sm:ml-4",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={entry.cover_url}
                alt={entry.title}
                loading="lazy"
                className="print-reveal-img block h-auto w-full"
              />
            </figure>
          )}

          {paragraphs.length > 0 && (
            <div className="space-y-1.5 text-justify font-serif text-[12px] leading-[1.68] text-[var(--ink-body)]">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={cn(
                    idx === 0 &&
                      "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[2.15rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
                  )}
                >
                  {p}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {entry.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 border-t border-[var(--ink-rule)] pt-1.5 font-mono text-[9px] tracking-[0.12em] text-[var(--ink-meta)]">
          {entry.tags.slice(0, 3).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * 纯报刊单栏正文（直接印在报纸底面上，绝非卡片盒子）：
 * The Fold 精致小号衬线正文 + 大标题 + 首字下沉，点击直接阅读全文。
 */
function BroadsheetTextColumn({
  entry,
  issueNumber,
  wide = false,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  wide?: boolean;
  onSelect: (entry: Entry) => void;
}) {
  const paragraphs = extractBroadsheetParagraphs(entry, wide ? 1050 : 720);

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`阅读：${entry.title}`}
      onClick={() => onSelect(entry)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(entry);
        }
      }}
      className="group cursor-pointer text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
    >
      <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.18em]">
        <span className="font-semibold text-[var(--ink-kicker)]">
          {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
        </span>
        <span className="text-[var(--ink-meta)]">{formatDate(entry.created_at)}</span>
      </div>

      <h3
        className={cn(
          "mt-1 font-serif font-bold leading-[1.2] tracking-[-0.01em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]",
          wide ? "text-[clamp(1.35rem,2vw,1.85rem)]" : "text-[17px]",
        )}
      >
        {entry.title}
      </h3>

      {paragraphs.length > 0 && (
        <div
          className={cn(
            "mt-2 space-y-1.5 text-justify font-serif text-[12px] leading-[1.66] text-[var(--ink-body)]",
            wide && "sm:columns-2 sm:gap-5 sm:[column-rule:1px_solid_var(--ink-rule)]",
          )}
        >
          {paragraphs.map((p, idx) => (
            <p
              key={idx}
              className={cn(
                idx === 0 &&
                  "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[1.95rem] first-letter:font-bold first-letter:leading-[0.84] first-letter:text-[var(--ink-kicker)]",
              )}
            >
              {p}
            </p>
          ))}
        </div>
      )}

      {entry.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 font-mono text-[8.5px] tracking-[0.1em] text-[var(--ink-meta)]">
          {entry.tags.slice(0, 2).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * 报刊分类简讯栏（将多条闪念压缩进同一窄栏，细线分隔，复刻老报纸分类广告/电报质感）
 */
function BroadsheetBriefsColumn({
  items,
  onSelect,
}: {
  items: Entry[];
  onSelect: (entry: Entry) => void;
}) {
  return (
    <div className="text-left">
      <div className="flex items-center justify-between border-b border-[var(--ink-rule)] pb-1 font-mono text-[8.5px] uppercase tracking-[0.2em]">
        <span className="font-semibold text-[var(--ink-kicker)]">CLASSIFIED BRIEFS</span>
        <span className="text-[var(--ink-meta)]">闪念电报</span>
      </div>
      <div className="divide-y divide-[var(--ink-rule)]">
        {items.map((item) => {
          const text = extractBroadsheetParagraphs(item, 240).join(" ");
          const showBody = Boolean(text && text.trim() !== item.title.trim());
          return (
            <article
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(item)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(item);
                }
              }}
              className="group cursor-pointer py-2 outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
            >
              <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.15em] text-[var(--ink-meta)]">
                <span className="font-semibold text-[var(--ink-kicker)]">FRAGMENT</span>
                <span>{formatDate(item.created_at)}</span>
              </div>
              <h4 className="mt-0.5 font-serif text-[13.5px] font-bold leading-[1.3] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
                {item.title}
              </h4>
              {showBody && (
                <p className="mt-1 text-justify font-serif text-[11.5px] leading-[1.58] text-[var(--ink-body)]">
                  {text}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 将所有内容块编排成「参差游走」的报刊横向大版带：
 * 每一条版带在 12 栏网格里按 7/5 → 4/8 → 4/4/4 → 5/7 错位切分，
 * 竖线不断弯折游走，大图专题旁用 2 条竖排紧凑栏顶满，彻底消灭任何留白！
 */
function buildMeanderingBands(blocks: BroadsheetBlock[]): BroadsheetBand[] {
  const bands: BroadsheetBand[] = [];
  const queue = [...blocks];
  let bandIdx = 0;

  while (queue.length > 0) {
    const first = queue[0];
    const isMajor = first.kind === "feature-spread";
    const pattern = bandIdx % 4;

    if (isMajor && queue.length >= 2) {
      const primary = queue.shift()!;
      // 给大图专题旁边配 1~2 个窄栏块叠放，高度自然贴合，不留黑洞
      const rail: BroadsheetBlock[] = [];
      while (rail.length < 2 && queue.length > 0 && queue[0].kind !== "feature-spread") {
        rail.push(queue.shift()!);
      }
      if (rail.length === 0 && queue.length > 0) {
        rail.push(queue.shift()!);
      }

      if (pattern === 0) {
        bands.push({ kind: "split-7-5", key: `band-${bandIdx}-${primary.key}`, primary, rail });
      } else if (pattern === 1) {
        bands.push({ kind: "split-4-8", key: `band-${bandIdx}-${primary.key}`, rail, primary });
      } else {
        bands.push({ kind: "split-5-7", key: `band-${bandIdx}-${primary.key}`, rail, primary });
      }
      bandIdx += 1;
      continue;
    }

    // 如果队列里后面紧挨着一个大图专题，先凑 1~2 个作为侧栏与之拼成 4/8 或 5/7 参差版带
    const nextSpreadOffset = queue.findIndex((b) => b.kind === "feature-spread");
    if (nextSpreadOffset > 0 && nextSpreadOffset <= 2) {
      const rail = queue.splice(0, nextSpreadOffset);
      const primary = queue.shift()!;
      if (pattern % 2 === 0) {
        bands.push({ kind: "split-4-8", key: `band-${bandIdx}-${primary.key}`, rail, primary });
      } else {
        bands.push({ kind: "split-5-7", key: `band-${bandIdx}-${primary.key}`, rail, primary });
      }
      bandIdx += 1;
      continue;
    }

    // 否则取 3 个块组成 4-4-4 三栏版带（若剩余不足 3 个则自动均分铺满）
    const cols = queue.splice(0, Math.min(3, queue.length));
    bands.push({
      kind: "trio-4-4-4",
      key: `band-${bandIdx}-${cols.map((c) => c.key).join("_")}`,
      cols,
    });
    bandIdx += 1;
  }

  return bands;
}

export function MasonryGallery({
  galleryRef,
  profile,
  entries,
  allEntries,
  tracks,
  weread,
  filter,
  onFilterChange,
  onSelectEntry,
  onOpenSearch,
  onOpenAskGarden,
  onOpenReaderPass,
  discourseUnlocked = false,
  onDiscourseUnlocked,
}: MasonryGalleryProps) {
  const lenis = useLenis();
  const { isAdmin } = useReaderAuth();
  const gridRef = useRef<HTMLDivElement>(null);
  const [customOrders, setCustomOrders] = useState<Record<string, string[]>>({});
  const [currentYear, setCurrentYear] = useState("2026");

  // 读取持久化的访客洗牌排列顺序（Next.js 16 兼容：年份也在客户端计算）
  useEffect(() => {
    const id = window.setTimeout(() => {
      setCurrentYear(String(new Date().getFullYear()));
      try {
        const savedOrder = window.localStorage.getItem("marsflier:gallery-card-order");
        if (savedOrder) {
          const parsed = JSON.parse(savedOrder) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            setCustomOrders(parsed as Record<string, string[]>);
          }
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const persistOrderForFilter = useCallback((targetFilter: string, nextKeys: string[] | null) => {
    setCustomOrders((prev) => {
      const next = { ...prev };
      if (nextKeys) {
        next[targetFilter] = nextKeys;
      } else {
        delete next[targetFilter];
      }
      try {
        window.localStorage.setItem("marsflier:gallery-card-order", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // 为每篇随笔分配固定期号（跨筛选保持稳定）
  const issueMap = useMemo(() => {
    const map = new Map<string, number>();
    let n = 1;
    for (const item of allEntries) {
      if (item.type === "essay") {
        map.set(item.id, n++);
      }
    }
    return map;
  }, [allEntries]);

  // Start Here 精选文章列表
  const featuredEntries = useMemo(() => {
    return profile.start_here.featured_slugs
      .map((slug) => allEntries.find((e) => e.slug === slug))
      .filter((e): e is Entry => Boolean(e));
  }, [allEntries, profile.start_here.featured_slugs]);

  // 把微信读书书架里的书自然混排进「全部画廊」（阅读时长仅创作者本人可见）
  const wereadReadTimeMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!isAdmin) return map;
    for (const item of weread.stats.readLongest) {
      if (!item.isAlbum) map.set(item.id, item.readTimeSeconds);
    }
    return map;
  }, [weread.stats.readLongest, isAdmin]);

  const wereadBooksForAll = useMemo(
    () => (filter === "all" ? weread.shelf.books : []),
    [filter, weread.shelf.books],
  );

  const musicTracksForAll = useMemo(
    () => (filter === "all" ? tracks : []),
    [filter, tracks],
  );

  // 接入全站持久化全局黑胶播放器
  const globalMusic = useGlobalMusic();
  const playingTrackId = globalMusic.activeTrack?.id ?? null;
  const isTrackPlaying = globalMusic.isPlaying;
  const [activeWeReadBook, setActiveWeReadBook] = useState<WeReadShelfBook | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photoEntries = useMemo(
    () => allEntries.filter((e): e is PhotoEntry => e.type === "photo"),
    [allEntries],
  );

  const handleSelectInlineTrack = (track: FavoriteTrack) => {
    if (!track.audio_url) return;
    globalMusic.playTrack(track, tracks);
  };

  // 构建高密度参差报刊版面流：大图横幅/L型图文环绕专题 + 单栏纯正文 + 压缩简讯电报栏 + 书影音/胶片版画
  const { bands, orderedKeys } = useMemo(() => {
    const rawBlocks: BroadsheetBlock[] = [];
    if (filter === "all") {
      rawBlocks.push({ kind: "start-here", key: "start-here" });
    }

    const variants: SpreadVariant[] = ["float-left", "banner", "float-right"];
    let spreadCount = 0;

    const thoughtBucket: Entry[] = [];
    const contentStream: BroadsheetBlock[] = [];

    for (const entry of entries) {
      const issue = issueMap.get(entry.id);
      if (entry.type === "thought") {
        thoughtBucket.push(entry);
        if (thoughtBucket.length >= 3) {
          const chunk = thoughtBucket.splice(0, 3);
          contentStream.push({
            kind: "briefs-column",
            key: `briefs-${chunk.map((c) => c.id).join("-")}`,
            items: chunk,
          });
        }
        continue;
      }

      if (entry.type === "essay") {
        if (entry.cover_url) {
          const variant = variants[spreadCount % variants.length];
          spreadCount += 1;
          contentStream.push({
            kind: "feature-spread",
            key: `spread-${entry.id}`,
            entry,
            issueNumber: issue,
            variant,
          });
        } else {
          contentStream.push({
            kind: "text-column",
            key: `text-${entry.id}`,
            entry,
            issueNumber: issue,
          });
        }
        continue;
      }

      contentStream.push({
        kind: "plate-entry",
        key: `plate-${entry.id}`,
        entry,
        issueNumber: issue,
      });
    }

    if (thoughtBucket.length > 0) {
      const chunk = thoughtBucket.splice(0, thoughtBucket.length);
      contentStream.push({
        kind: "briefs-column",
        key: `briefs-${chunk.map((c) => c.id).join("-")}`,
        items: chunk,
      });
    }

    // 微信读书书封与黑胶唱片穿插进版面流
    const curatedExtras: BroadsheetBlock[] = [];
    const maxExtra = Math.max(wereadBooksForAll.length, musicTracksForAll.length);
    for (let i = 0; i < maxExtra; i++) {
      if (i < musicTracksForAll.length) {
        const track = musicTracksForAll[i];
        curatedExtras.push({ kind: "music-track", key: `music-${track.id}`, track });
      }
      if (i < wereadBooksForAll.length) {
        const book = wereadBooksForAll[i];
        curatedExtras.push({
          kind: "weread-book",
          key: `weread-${book.bookId}`,
          book,
          readTimeSeconds: wereadReadTimeMap.get(book.bookId),
        });
      }
    }

    let eIdx = 0;
    contentStream.forEach((blk, idx) => {
      rawBlocks.push(blk);
      if ((idx + 1) % 2 === 0 && eIdx < curatedExtras.length) {
        rawBlocks.push(curatedExtras[eIdx++]);
      }
    });
    while (eIdx < curatedExtras.length) {
      rawBlocks.push(curatedExtras[eIdx++]);
    }

    // 应用洗牌重排顺序（整张报纸所有大图专题、单栏正文、简讯栏与版画全部重新排版）
    const savedKeys = customOrders[filter];
    let ordered = rawBlocks;
    if (savedKeys && savedKeys.length > 0) {
      const byKey = new Map(rawBlocks.map((it) => [it.key, it]));
      const arranged: BroadsheetBlock[] = [];
      for (const k of savedKeys) {
        const found = byKey.get(k);
        if (found) {
          arranged.push(found);
          byKey.delete(k);
        }
      }
      for (const rest of byKey.values()) {
        arranged.push(rest);
      }
      ordered = arranged;
    }

    return {
      bands: buildMeanderingBands(ordered),
      orderedKeys: ordered.map((b) => b.key),
    };
  }, [
    customOrders,
    entries,
    filter,
    issueMap,
    musicTracksForAll,
    wereadBooksForAll,
    wereadReadTimeMap,
  ]);

  const hasCustomOrder = Boolean(customOrders[filter]?.length);

  const renderBlock = (block: BroadsheetBlock, isPrimarySlot = false) => {
    switch (block.kind) {
      case "start-here":
        return (
          <StartHereCard
            title={profile.start_here.title}
            intro={profile.start_here.intro}
            featuredEntries={featuredEntries}
            onSelectEntry={onSelectEntry}
          />
        );
      case "feature-spread":
        return (
          <BroadsheetFeatureSpread
            entry={block.entry}
            issueNumber={block.issueNumber}
            variant={block.variant}
            onSelect={onSelectEntry}
          />
        );
      case "text-column":
        return (
          <BroadsheetTextColumn
            entry={block.entry}
            issueNumber={block.issueNumber}
            wide={isPrimarySlot}
            onSelect={onSelectEntry}
          />
        );
      case "briefs-column":
        return (
          <BroadsheetBriefsColumn items={block.items} onSelect={onSelectEntry} />
        );
      case "weread-book":
        return (
          <BookCard
            book={block.book}
            readTimeSeconds={block.readTimeSeconds}
            showSourceBadge
            onOpenNotes={setActiveWeReadBook}
          />
        );
      case "music-track":
        return (
          <MusicTrackCard
            track={block.track}
            isCurrent={playingTrackId === block.track.id}
            isPlaying={isTrackPlaying}
            onSelect={handleSelectInlineTrack}
          />
        );
      case "plate-entry":
        return (
          <EntryCard
            entry={block.entry}
            issueNumber={block.issueNumber}
            onSelect={(selected) => {
              if (filter === "photo" && selected.type === "photo") {
                const idx = photoEntries.findIndex((p) => p.id === selected.id);
                if (idx >= 0) {
                  setLightboxIndex(idx);
                  return;
                }
              }
              onSelectEntry(selected);
            }}
          />
        );
    }
  };

  // 洗牌重排整张报纸：大图专题、单栏正文、简讯电报与版画全部重新排版
  const handleShuffleCards = () => {
    if (orderedKeys.length <= 1) return;
    const keys = [...orderedKeys];
    for (let i = keys.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    persistOrderForFilter(filter, keys);
  };

  const scrollToTop = () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section
      ref={galleryRef}
      id="gallery"
      aria-label="内容画廊"
      className="relative z-20 min-h-screen w-full max-w-[100dvw] overflow-x-clip border-t border-[var(--ink-rule)] bg-canvas"
    >
      <div className="mx-auto max-w-[1520px] px-3 pb-24 pt-6 sm:px-5 md:px-7 md:pb-20 md:pt-8">
        {/* 顶栏：报刊分版眉标 + 重新排版洗牌 + ⌘K 搜索 */}
        <header className="mb-5 flex flex-col gap-3 border-b-2 border-[var(--ink-headline)]/80 pb-3.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          {(() => {
            const custom = profile.section_banners?.[filter];
            const defaultHeading = isContentCollection(filter)
              ? COLLECTION_MAP[filter].title
              : filter === "all"
                ? "LIBRARY"
                : filter === "music"
                  ? "VINYL"
                  : filter === "bookshelf"
                    ? "EX LIBRIS"
                    : filter === "archive"
                      ? "CHRONICLE"
                      : filter === "now"
                        ? "NOW"
                        : filter === "graph"
                          ? "CONSTELLATION"
                          : filter === "community"
                            ? "VISITOR SPACE"
                            : "ANNUAL";
            const defaultEyebrow = isContentCollection(filter)
              ? `${COLLECTION_MAP[filter].eyebrow} · ${String(entries.length).padStart(2, "0")} Works`
              : filter === "music"
                ? `Vinyl & Soundtrack · ${String(tracks.length).padStart(2, "0")} Tracks`
                : filter === "bookshelf"
                  ? `Ex Libris · ${String(weread.shelf.totalPublic).padStart(2, "0")} Books`
                  : filter === "archive"
                    ? `Chronicle · ${String(allEntries.length).padStart(2, "0")} Entries`
                    : filter === "now"
                      ? `Now & Links · ${profile.status.label}`
                      : filter === "graph"
                        ? `The Universe Within`
                        : filter === "annual"
                          ? `Year in Review · ${currentYear} Special`
                          : filter === "community"
                            ? "Visitor Space · Independent Guest Square"
                            : `Broadsheet Edition · ${String(entries.length + wereadBooksForAll.length + musicTracksForAll.length).padStart(2, "0")} Items`;

            const displayEyebrow = custom?.eyebrow?.trim() || defaultEyebrow;
            const displayHeading = custom?.heading?.trim() || defaultHeading;

            return (
              <div className="min-w-0 max-w-full [overflow-wrap:anywhere]">
                <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.26em] text-[var(--ink-kicker)]">
                  {displayEyebrow}
                </p>
                <h2 className="mt-1 font-serif text-3xl font-bold tracking-wide text-[var(--ink-headline)] sm:text-4xl">
                  {displayHeading}
                  <span className="text-[var(--ink-kicker)]">.</span>
                </h2>
              </div>
            );
          })()}

          <div className="min-w-0 max-w-full flex flex-wrap items-center justify-end gap-2 sm:ml-auto">
            {(filter === "all" || isContentCollection(filter)) && orderedKeys.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handleShuffleCards}
                  title="将整张报纸的大图专题、单栏正文、简讯电报与版画全部随机重新排版"
                  className="group inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)]"
                >
                  <Dices className="size-3.5 text-[var(--ink-kicker)] transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                  <span>重新排版</span>
                </button>
                {hasCustomOrder && (
                  <button
                    type="button"
                    onClick={() => persistOrderForFilter(filter, null)}
                    title="恢复默认报刊排版顺序"
                    className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-kicker)]/50 px-3 py-1.5 text-[12px] text-[var(--ink-kicker)] transition-colors hover:bg-[var(--ink-kicker)] hover:text-canvas"
                  >
                    <RotateCcw className="size-3" strokeWidth={1.8} />
                    <span>恢复排列</span>
                  </button>
                )}
              </>
            )}

            {filter === "photo" && isAdmin && (
              <Link
                href="/admin?collection=photo"
                title="进入后台批量导入照片或批量编辑摄影属性"
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-kicker)]/50 px-3 py-1.5 text-[12px] text-[var(--ink-kicker)] hover:bg-[var(--ink-kicker)] hover:text-canvas"
              >
                <Feather className="size-3.5" strokeWidth={1.7} />
                <span>批量导入 / 编辑</span>
              </Link>
            )}

            {filter === "photo" && photoEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                title="开启全屏暗房灯箱与 35mm 胶片条浏览"
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-headline)] hover:border-[var(--ink-headline)]"
              >
                <Film className="size-3.5 text-[var(--ink-kicker)]" strokeWidth={1.7} />
                <span>暗房灯箱</span>
              </button>
            )}

            {onOpenAskGarden && (
              <button
                type="button"
                onClick={onOpenAskGarden}
                title="基于你写过的所有随笔与闪念，向过去的自己提问"
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
              >
                <MessageSquareText className="size-3.5 text-[var(--ink-kicker)]" strokeWidth={1.7} />
                <span className="hidden sm:inline">问问自己</span>
              </button>
            )}

            {allEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const pick = allEntries[Math.floor(Math.random() * allEntries.length)];
                  if (pick) onSelectEntry(pick);
                }}
                title="随机漫步：抽一篇旧作翻开阅读"
                className="group inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
              >
                <Shuffle className="size-3.5 text-[var(--ink-kicker)] transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                <span className="hidden sm:inline">随机漫步</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSearch}
              className="group flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Search className="size-3.5 transition-colors group-hover:text-[var(--ink-kicker)]" strokeWidth={1.6} />
              <span className="hidden sm:inline">搜索灵感与文章…</span>
              <span className="sm:hidden">搜索</span>
              <kbd className="hidden sm:inline-flex rounded-[2px] border border-[var(--ink-rule)] bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-meta)]">
                ⌘K
              </kbd>
            </button>
          </div>
        </header>

        {/* 纯净报刊式板块切换条 */}
        {onFilterChange && (
          <div className="mobile-scroll-x -mx-3 mb-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:mb-5 sm:flex-wrap sm:px-0 sm:pb-0">
            <button
              type="button"
              onClick={() => onFilterChange("all")}
              className={cn(
                "shrink-0 rounded-[2px] border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] transition-colors",
                filter === "all"
                  ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-semibold text-canvas"
                  : "border-[var(--ink-rule)] bg-transparent text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
              )}
            >
              ALL
            </button>
            {COLLECTIONS.map((col) => {
              const active = filter === col.key;
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => onFilterChange(col.key)}
                  title={col.zhHint}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.15em] transition-colors",
                    active
                      ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-semibold text-canvas"
                      : "border-[var(--ink-rule)] bg-transparent text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                  )}
                >
                  <CollectionIcon collection={col.key} className="size-3 opacity-80" strokeWidth={1.6} />
                  <span>{col.title}</span>
                </button>
              );
            })}
            {([
              { key: "bookshelf", label: "EX LIBRIS" },
              { key: "music", label: "VINYL" },
              { key: "archive", label: "CHRONICLE" },
              { key: "graph", label: "GRAPH" },
              { key: "community", label: "GUESTS" },
            ] as const).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onFilterChange(tab.key)}
                  className={cn(
                    "shrink-0 rounded-[2px] border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.15em] transition-colors",
                    active
                      ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-semibold text-canvas"
                      : "border-[var(--ink-rule)] bg-transparent text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        <nav aria-label="花园延伸" className="mb-4 flex flex-wrap gap-2 text-xs text-[var(--ink-meta)]">
          <a href="/photos" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3 py-1 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">光影摄影展 ↗</a>
          <a href="/journeys" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3 py-1 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">人生地图 ↗</a>
          <a href="/now" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3 py-1 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">此刻的我 ↗</a>
        </nav>

        {filter === "all" && (
          <Edition
            entries={entries}
            issueMap={issueMap}
            initialConfig={profile.edition_config}
            isAdmin={isAdmin}
            open={onSelectEntry}
          />
        )}

        {/* 音乐 / 藏书 / 参差游走的报刊大版带（7/5 → 4/8 → 4/4/4 → 5/7 错位分隔线，大图环绕零留白） */}
        <div ref={gridRef}>
          {filter === "music" ? (
            <MusicPanel tracks={tracks} onOpenReaderPass={onOpenReaderPass} />
          ) : filter === "bookshelf" ? (
            <BookshelfPanel initialData={weread} />
          ) : filter === "politics" && !isAdmin && !discourseUnlocked ? (
            <DiscourseVaultGate onUnlocked={onDiscourseUnlocked} />
          ) : filter === "archive" ? (
            <ArchivePanel entries={allEntries.filter(e => isAdmin || discourseUnlocked || resolveEntryCollection(e) !== "politics")} onSelectEntry={onSelectEntry} />
          ) : filter === "now" ? (
            <NowPanel
              profile={profile}
              entries={allEntries}
              recentBook={weread.shelf.books[0] ?? null}
              featuredTrack={tracks.find((t) => t.is_pinned) ?? tracks[0] ?? null}
              playingTrackId={playingTrackId}
              isTrackPlaying={isTrackPlaying}
              onSelectTrack={handleSelectInlineTrack}
            />
          ) : filter === "graph" ? (
            <GraphPanel tracks={tracks} books={weread.shelf.books} onTrack={handleSelectInlineTrack} entries={allEntries.filter(e => isAdmin || discourseUnlocked || resolveEntryCollection(e) !== "politics")} onSelectEntry={onSelectEntry} />
          ) : filter === "annual" ? (
            <AnnualReportPanel
              profile={profile}
              entries={allEntries}
              tracks={tracks}
              weread={weread}
            />
          ) : filter === "community" ? (
            <GuestCommunityPanel
              allEntries={allEntries}
              onSelectEntry={onSelectEntry}
              onOpenReaderPass={() => onOpenReaderPass?.()}
            />
          ) : entries.length === 0 &&
            wereadBooksForAll.length === 0 &&
            musicTracksForAll.length === 0 ? (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {filter === "all" && (
                <StartHereCard
                  title={profile.start_here.title}
                  intro={profile.start_here.intro}
                  featuredEntries={featuredEntries}
                  onSelectEntry={onSelectEntry}
                />
              )}
              <div
                className={cn(
                  "flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[var(--ink-rule)] bg-card/60 px-6 py-16 text-center",
                  filter === "all" ? "sm:col-span-1 lg:col-span-3" : "sm:col-span-2 lg:col-span-4",
                )}
              >
                <Feather className="size-7 text-accent/60" strokeWidth={1.4} />
                {isAdmin ? (
                  <>
                    <h3 className="mt-4 font-serif text-xl font-semibold tracking-wide">
                      数字花园正等待第一篇落笔
                    </h3>
                    <p className="mt-2 max-w-md text-[13.5px] leading-7 text-muted">
                      范例文章已清空。进入创作后台写下你的第一篇随笔、闪念、摄影或书影音记录，发布后会自动陈列在这里。
                    </p>
                    <Link
                      href="/admin/editor"
                      className="mt-6 inline-flex items-center gap-2 rounded-[3px] bg-ink px-5 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA]"
                    >
                      <Feather className="size-3.5" strokeWidth={1.7} />
                      <span>去写作台发布第一篇</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <h3 className="mt-4 font-serif text-xl font-semibold tracking-wide">
                      暂无内容
                    </h3>
                    <p className="mt-2 max-w-md text-[13.5px] leading-7 text-muted">
                      创作者暂未在此专栏发布作品，敬请期待。
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--ink-rule)] border-t-2 border-[var(--ink-headline)]/80 border-b border-[var(--ink-rule)]">
              {bands.map((band) => {
                if (band.kind === "split-7-5") {
                  return (
                    <motion.div
                      key={band.key}
                      layout="position"
                      transition={{ type: "spring", stiffness: 300, damping: 28 }}
                      className="grid grid-cols-1 gap-5 py-5 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]"
                    >
                      <div className="min-w-0 lg:col-span-7 lg:pr-5">
                        {renderBlock(band.primary, true)}
                      </div>
                      <div className="flex min-w-0 flex-col divide-y divide-[var(--ink-rule)] border-t border-[var(--ink-rule)] pt-4 lg:col-span-5 lg:border-t-0 lg:pl-5 lg:pt-0">
                        {band.rail.map((item, i) => (
                          <div key={item.key} className={cn(i === 0 ? "pb-4" : "pt-4")}>
                            {renderBlock(item)}
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  );
                }

                if (band.kind === "split-4-8") {
                  return (
                    <motion.div
                      key={band.key}
                      layout="position"
                      transition={{ type: "spring", stiffness: 300, damping: 28 }}
                      className="grid grid-cols-1 gap-5 py-5 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]"
                    >
                      <div className="flex min-w-0 flex-col divide-y divide-[var(--ink-rule)] lg:col-span-4 lg:pr-5">
                        {band.rail.map((item, i) => (
                          <div key={item.key} className={cn(i === 0 ? "pb-4" : "pt-4")}>
                            {renderBlock(item)}
                          </div>
                        ))}
                      </div>
                      <div className="min-w-0 border-t border-[var(--ink-rule)] pt-4 lg:col-span-8 lg:border-t-0 lg:pl-5 lg:pt-0">
                        {renderBlock(band.primary, true)}
                      </div>
                    </motion.div>
                  );
                }

                if (band.kind === "split-5-7") {
                  return (
                    <motion.div
                      key={band.key}
                      layout="position"
                      transition={{ type: "spring", stiffness: 300, damping: 28 }}
                      className="grid grid-cols-1 gap-5 py-5 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]"
                    >
                      <div className="flex min-w-0 flex-col divide-y divide-[var(--ink-rule)] lg:col-span-5 lg:pr-5">
                        {band.rail.map((item, i) => (
                          <div key={item.key} className={cn(i === 0 ? "pb-4" : "pt-4")}>
                            {renderBlock(item)}
                          </div>
                        ))}
                      </div>
                      <div className="min-w-0 border-t border-[var(--ink-rule)] pt-4 lg:col-span-7 lg:border-t-0 lg:pl-5 lg:pt-0">
                        {renderBlock(band.primary, true)}
                      </div>
                    </motion.div>
                  );
                }

                // trio-4-4-4（自动按 1 / 2 / 3 栏均分铺满，绝不留空列）
                const spanCls =
                  band.cols.length === 1
                    ? "lg:col-span-12"
                    : band.cols.length === 2
                      ? "lg:col-span-6"
                      : "lg:col-span-4";
                return (
                  <motion.div
                    key={band.key}
                    layout="position"
                    transition={{ type: "spring", stiffness: 300, damping: 28 }}
                    className="grid grid-cols-1 gap-5 py-5 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]"
                  >
                    {band.cols.map((col, idx) => (
                      <div
                        key={col.key}
                        className={cn(
                          "min-w-0",
                          spanCls,
                          idx > 0 && "border-t border-[var(--ink-rule)] pt-4 lg:border-t-0 lg:pt-0",
                          band.cols.length > 1 && idx === 0 && "lg:pr-5",
                          band.cols.length > 1 && idx > 0 && idx < band.cols.length - 1 && "lg:px-5",
                          band.cols.length > 1 && idx === band.cols.length - 1 && "lg:pl-5",
                        )}
                      >
                        {renderBlock(col, band.cols.length <= 2)}
                      </div>
                    ))}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* 互动巨型 MARSFLIER 页脚字标与报刊版权栏 */}
        <KineticFooterWordmark
          name={profile.name}
          onScrollToTop={scrollToTop}
          onJumpSection={onFilterChange}
        />
      </div>

      <BookNotesModal book={activeWeReadBook} onClose={() => setActiveWeReadBook(null)} />
      <PhotoLightbox
        photos={photoEntries}
        activeIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onOpenStory={(photo) => {
          setLightboxIndex(null);
          onSelectEntry(photo);
        }}
      />
    </section>
  );
}
