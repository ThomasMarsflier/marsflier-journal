"use client";

import { motion } from "framer-motion";
import {
  Columns2,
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
import { GalleryZoomDial, type GalleryDensity } from "@/components/gallery/GalleryZoomDial";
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
import { useColumnCount } from "@/lib/hooks";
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

type ArticleLayoutMode = "top-hero" | "float-left" | "float-right";

/** 报刊独立框选样式：打破一条竖线到底，每篇稿件与专栏拥有各自灵活的报刊框线语言 */
type BroadsheetFrameVariant =
  | "boxed-double"
  | "open-ruled"
  | "boxed-solid"
  | "corner-bracket"
  | "tinted-folio";

type BroadsheetBlock =
  | { kind: "start-here"; key: string }
  | { kind: "essay-article"; key: string; entry: Entry; issueNumber?: number; mode: ArticleLayoutMode }
  | { kind: "briefs-column"; key: string; items: Entry[] }
  | { kind: "plate-entry"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "weread-book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "music-track"; key: string; track: FavoriteTrack };

interface BroadsheetZone {
  zoneIdx: number;
  columns: { block: BroadsheetBlock; frame: BroadsheetFrameVariant }[][];
}

const DENSITY_OPTIONS: GalleryDensity[] = [2, 3, 4, 5, 6];

const ARTICLE_FRAME_CYCLE: BroadsheetFrameVariant[] = [
  "open-ruled",
  "boxed-double",
  "corner-bracket",
  "tinted-folio",
  "boxed-solid",
];

/**
 * 随分区交替游走的参差栏宽比例：
 * 每个版面分区拥有不同的栏宽节奏，竖向栏缝在分区交界处自然断开、错位，不再是一条竖线直通到底。
 */
function getNewspaperColumnTemplate(colCount: number, zoneIdx: number): string {
  const variant = zoneIdx % 3;
  switch (colCount) {
    case 1:
      return "minmax(0, 1fr)";
    case 2:
      return variant === 0
        ? "minmax(0, 1.18fr) minmax(0, 0.96fr)"
        : variant === 1
          ? "minmax(0, 0.96fr) minmax(0, 1.18fr)"
          : "minmax(0, 1.08fr) minmax(0, 1.04fr)";
    case 3:
      return variant === 0
        ? "minmax(0, 1.24fr) minmax(0, 0.94fr) minmax(0, 1.08fr)"
        : variant === 1
          ? "minmax(0, 0.96fr) minmax(0, 1.22fr) minmax(0, 1.02fr)"
          : "minmax(0, 1.06fr) minmax(0, 0.96fr) minmax(0, 1.22fr)";
    case 4:
      return variant === 0
        ? "minmax(0, 1.18fr) minmax(0, 1.02fr) minmax(0, 0.94fr) minmax(0, 1.12fr)"
        : variant === 1
          ? "minmax(0, 0.96fr) minmax(0, 1.22fr) minmax(0, 1.06fr) minmax(0, 0.96fr)"
          : "minmax(0, 1.06fr) minmax(0, 0.94fr) minmax(0, 1.2fr) minmax(0, 1.02fr)";
    case 5:
      return variant === 0
        ? "minmax(0, 1.14fr) minmax(0, 1.02fr) minmax(0, 0.92fr) minmax(0, 1.16fr) minmax(0, 0.96fr)"
        : variant === 1
          ? "minmax(0, 0.96fr) minmax(0, 1.18fr) minmax(0, 1.04fr) minmax(0, 0.94fr) minmax(0, 1.12fr)"
          : "minmax(0, 1.04fr) minmax(0, 0.94fr) minmax(0, 1.18fr) minmax(0, 1.02fr) minmax(0, 1.04fr)";
    default:
      return `repeat(${colCount}, minmax(0, 1fr))`;
  }
}

/** 提取可直接印在报面上的多段文章正文（去除 Markdown 标记，优先长正文） */
function extractBroadsheetParagraphs(entry: Entry, maxLen = 880): string[] {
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

/** 估算每个报刊块的渲染高度，用于分区内最短栏贪心装箱算法，保证所有栏底部自然齐平无空洞 */
function estimateBlockWeight(block: BroadsheetBlock, colCount: number): number {
  const widthFactor = colCount <= 2 ? 0.65 : colCount === 3 ? 0.85 : colCount === 4 ? 1 : 1.25;
  switch (block.kind) {
    case "start-here":
      return 290;
    case "essay-article": {
      const textLen = Math.min(880, (block.entry.content || block.entry.excerpt || "").length);
      const imgH = block.entry.cover_url ? (colCount <= 3 ? 260 : 210) : 0;
      const textH = (textLen / 18) * 18 * widthFactor;
      return 100 + imgH + textH;
    }
    case "briefs-column":
      return 90 + block.items.length * 115 * widthFactor;
    case "weread-book":
      return 320;
    case "music-track":
      return 270;
    case "plate-entry":
      return block.entry.cover_url ? 330 : 210;
  }
}

/** 报刊独立框选外壳：根据不同框线语言包裹单个稿件/专栏，实现灵活的分区框选质感 */
function EditorialFrameShell({
  variant,
  children,
}: {
  variant: BroadsheetFrameVariant;
  children: React.ReactNode;
}) {
  if (variant === "boxed-double") {
    return (
      <div className="border border-[var(--ink-headline)]/35 bg-card/30 p-3.5 shadow-[inset_0_0_0_3px_var(--bg-canvas),inset_0_0_0_4px_var(--ink-rule)]">
        {children}
      </div>
    );
  }
  if (variant === "boxed-solid") {
    return (
      <div className="border border-[var(--ink-rule)] border-t-2 border-t-[var(--ink-headline)]/75 bg-card/20 p-3.5">
        {children}
      </div>
    );
  }
  if (variant === "tinted-folio") {
    return (
      <div className="border-y-[3px] border-double border-[var(--ink-headline)]/40 bg-[var(--ink-headline)]/[0.035] px-3.5 py-3">
        {children}
      </div>
    );
  }
  if (variant === "corner-bracket") {
    return (
      <div className="relative border border-[var(--ink-rule)]/55 bg-card/15 p-3.5">
        <span aria-hidden className="pointer-events-none absolute -top-px -left-px h-2.5 w-2.5 border-t-2 border-l-2 border-[var(--ink-headline)]/75" />
        <span aria-hidden className="pointer-events-none absolute -top-px -right-px h-2.5 w-2.5 border-t-2 border-r-2 border-[var(--ink-headline)]/75" />
        <span aria-hidden className="pointer-events-none absolute -bottom-px -left-px h-2.5 w-2.5 border-b-2 border-l-2 border-[var(--ink-headline)]/75" />
        <span aria-hidden className="pointer-events-none absolute -bottom-px -right-px h-2.5 w-2.5 border-b-2 border-r-2 border-[var(--ink-headline)]/75" />
        {children}
      </div>
    );
  }
  // open-ruled：左右开敞无死板竖框，以天头粗线与地脚细线划定独立版位
  return (
    <div className="border-t-2 border-[var(--ink-headline)]/75 border-b border-[var(--ink-rule)] py-3">
      {children}
    </div>
  );
}

/**
 * 连续紧贴报刊文章块（零空洞、原图放大、支持 L 型文字环绕或通栏大图）：
 * - 在 2~3 栏宽栏模式下，支持 float-left / float-right 大图环绕或 top-hero 整栏大图 + 双栏正文；
 * - 在 4~6 栏高密度模式下，图片以 100% 整栏宽自然比例大图置于正文上方，绝不刻意缩小也不留图下空洞。
 */
function BroadsheetArticleBlock({
  entry,
  issueNumber,
  mode,
  colCount,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  mode: ArticleLayoutMode;
  colCount: number;
  onSelect: (entry: Entry) => void;
}) {
  const maxLen = colCount <= 2 ? 1050 : colCount === 3 ? 880 : colCount === 4 ? 720 : 560;
  const paragraphs = extractBroadsheetParagraphs(entry, maxLen);
  const canFloat = colCount <= 3 && Boolean(entry.cover_url) && mode !== "top-hero";
  const useTwoColBody = colCount === 2 && !canFloat && paragraphs.join("").length > 260;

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
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.18em]">
        <span className="font-semibold text-[var(--ink-kicker)]">
          {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
        </span>
        <span className="text-[var(--ink-meta)]">
          {formatDate(entry.created_at)}
          {entry.type === "essay" ? ` · ${entry.reading_minutes}M` : ""}
        </span>
      </div>

      {/* The Fold 风格大号高对比衬线标题 */}
      <h3
        className={cn(
          "font-serif font-bold leading-[1.18] tracking-[-0.015em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)] [text-wrap:balance]",
          colCount <= 2
            ? "text-[clamp(1.45rem,2.3vw,2.1rem)]"
            : colCount === 3
              ? "text-[clamp(1.25rem,1.8vw,1.7rem)]"
              : "text-[17px]",
        )}
      >
        {entry.title}
      </h3>

      {canFloat ? (
        <div className="mt-2.5 flow-root">
          {entry.cover_url && (
            <figure
              className={cn(
                "mb-2 overflow-hidden border border-[var(--ink-rule)] sm:w-[56%]",
                mode === "float-left" ? "sm:float-left sm:mr-3.5" : "sm:float-right sm:ml-3.5",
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
            <div className="space-y-1.5 text-justify font-serif text-[12px] leading-[1.66] text-[var(--ink-body)]">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={cn(
                    idx === 0 &&
                      "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[2rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
                  )}
                >
                  {p}
                </p>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2.5">
          {entry.cover_url && (
            <figure className="mb-2.5 overflow-hidden border border-[var(--ink-rule)]">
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
            <div
              className={cn(
                "space-y-1.5 text-justify font-serif text-[11.5px] leading-[1.65] text-[var(--ink-body)] sm:text-[12px]",
                useTwoColBody && "sm:columns-2 sm:gap-5 sm:[column-rule:1px_solid_var(--ink-rule)]",
              )}
            >
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={cn(
                    idx === 0 &&
                      "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[1.95rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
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
        <div className="mt-2 flex flex-wrap items-center gap-x-2 font-mono text-[8.5px] tracking-[0.1em] text-[var(--ink-meta)]">
          {entry.tags.slice(0, 3).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
      )}
    </article>
  );
}

/** 独立分类简讯电报框（复古报刊分栏框选） */
function BroadsheetBriefsColumn({
  items,
  onSelect,
}: {
  items: Entry[];
  onSelect: (entry: Entry) => void;
}) {
  return (
    <div className="border border-[var(--ink-headline)]/35 border-t-2 border-t-[var(--ink-headline)]/85 bg-card/25 p-3.5 text-left">
      <div className="flex items-center justify-between border-b border-[var(--ink-rule)] pb-1 font-mono text-[8.5px] uppercase tracking-[0.2em]">
        <span className="font-semibold text-[var(--ink-kicker)]">CLASSIFIED BRIEFS</span>
        <span className="text-[var(--ink-meta)]">闪念电报</span>
      </div>
      <div className="divide-y divide-[var(--ink-rule)]">
        {items.map((item) => {
          const text = extractBroadsheetParagraphs(item, 220).join(" ");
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
              className="group cursor-pointer py-2 last:pb-0.5 outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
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
  const baseColCount = useColumnCount();
  const gridRef = useRef<HTMLDivElement>(null);
  const [density, setDensity] = useState<GalleryDensity>(3);
  const [customOrders, setCustomOrders] = useState<Record<string, string[]>>({});
  const [currentYear, setCurrentYear] = useState("2026");

  // 读取持久化的列数选择与访客洗牌排列顺序（Next.js 16 兼容：年份也在客户端计算）
  useEffect(() => {
    const id = window.setTimeout(() => {
      setCurrentYear(String(new Date().getFullYear()));
      try {
        const raw = Number(window.localStorage.getItem("marsflier:gallery-density"));
        if (raw === 2 || raw === 3 || raw === 4 || raw === 5 || raw === 6) {
          setDensity(raw);
        }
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

  const handleDensityChange = useCallback((next: GalleryDensity) => {
    setDensity(next);
    try {
      window.localStorage.setItem("marsflier:gallery-density", String(next));
    } catch {
      /* ignore */
    }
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

  // 响应式生效列数（桌面端严格按用户选的 2~6 列，平板最多 3 列，手机 1~2 列）
  const colCount =
    baseColCount >= 4
      ? density
      : baseColCount >= 2
        ? Math.min(density, 3)
        : density >= 5
          ? 2
          : 1;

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

  // 构建「分区游走 + 独立框选 + 最短栏贪心装箱」的灵活报刊版面：
  // 每隔若干内容自然切分为独立 Folio 分区，各区栏宽错位、无一条竖线到底，且区内 0 空洞
  const { zones, orderedKeys } = useMemo(() => {
    const rawBlocks: BroadsheetBlock[] = [];
    if (filter === "all") {
      rawBlocks.push({ kind: "start-here", key: "start-here" });
    }

    const modes: ArticleLayoutMode[] = ["float-left", "top-hero", "float-right"];
    let articleIdx = 0;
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
        const mode = modes[articleIdx % modes.length];
        articleIdx += 1;
        contentStream.push({
          kind: "essay-article",
          key: `essay-${entry.id}`,
          entry,
          issueNumber: issue,
          mode,
        });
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

    // 应用洗牌重排顺序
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

    // 将整张报刊按自然节律切分为多个独立 Folio 分区（若尾区不足 colCount 则并入上一区，绝不留残缺稀疏行）
    const targetChunkSize = Math.max(colCount * 2 + 1, 6);
    const rawChunks: BroadsheetBlock[][] = [];
    for (let i = 0; i < ordered.length; i += targetChunkSize) {
      rawChunks.push(ordered.slice(i, i + targetChunkSize));
    }
    if (rawChunks.length > 1 && rawChunks[rawChunks.length - 1].length < Math.max(colCount, 3)) {
      const tail = rawChunks.pop()!;
      rawChunks[rawChunks.length - 1] = [...rawChunks[rawChunks.length - 1], ...tail];
    }

    // 每个分区独立进行最短栏贪心装箱，并分配错落的独立框选样式
    const builtZones: BroadsheetZone[] = rawChunks.map((chunk, zoneIdx) => {
      const cols: { block: BroadsheetBlock; frame: BroadsheetFrameVariant }[][] = Array.from(
        { length: colCount },
        () => [],
      );
      const heights: number[] = Array.from({ length: colCount }, () => 0);

      chunk.forEach((block, itemIdx) => {
        let shortestIdx = 0;
        for (let i = 1; i < colCount; i++) {
          if (heights[i] < heights[shortestIdx]) {
            shortestIdx = i;
          }
        }
        const frame =
          ARTICLE_FRAME_CYCLE[(zoneIdx * 2 + itemIdx + shortestIdx) % ARTICLE_FRAME_CYCLE.length];
        cols[shortestIdx].push({ block, frame });
        heights[shortestIdx] += estimateBlockWeight(block, colCount);
      });

      return { zoneIdx, columns: cols };
    });

    return {
      zones: builtZones,
      orderedKeys: ordered.map((b) => b.key),
    };
  }, [
    colCount,
    customOrders,
    entries,
    filter,
    issueMap,
    musicTracksForAll,
    wereadBooksForAll,
    wereadReadTimeMap,
  ]);

  const hasCustomOrder = Boolean(customOrders[filter]?.length);
  const isBroadsheetGridView = filter === "all" || isContentCollection(filter);

  const renderBlock = (block: BroadsheetBlock, frame: BroadsheetFrameVariant) => {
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
      case "essay-article":
        return (
          <EditorialFrameShell variant={frame}>
            <BroadsheetArticleBlock
              entry={block.entry}
              issueNumber={block.issueNumber}
              mode={block.mode}
              colCount={colCount}
              onSelect={onSelectEntry}
            />
          </EditorialFrameShell>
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

  // 洗牌重排整张报纸：所有图文文章、简讯电报与版画全部重新分区装箱排版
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
        {/* 顶栏：报刊分版眉标 + 列数调节（2~6列）+ 重新排版洗牌 + ⌘K 搜索 */}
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
            {/* 桌面端直接可见的一行栏数选择器（2~6 栏自由切换，同时联动右侧精密转盘） */}
            {isBroadsheetGridView && (
              <>
                <div
                  role="group"
                  aria-label="每栏列数选择"
                  className="hidden items-center overflow-hidden rounded-[3px] border border-[var(--ink-rule)] bg-card md:inline-flex"
                >
                  <span className="border-r border-[var(--ink-rule)] px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-meta)]">
                    COLS
                  </span>
                  {DENSITY_OPTIONS.map((n) => {
                    const active = density === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleDensityChange(n)}
                        aria-pressed={active}
                        title={`切换为每行 ${n} 栏报刊排布`}
                        className={cn(
                          "px-2 py-1 font-mono text-[11px] transition-colors",
                          active
                            ? "bg-[var(--ink-headline)] font-semibold text-canvas"
                            : "text-[var(--ink-meta)] hover:text-[var(--ink-headline)]",
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>

                {/* 移动端 1 列 / 2 列切换 */}
                <button
                  type="button"
                  onClick={() => handleDensityChange(colCount >= 2 ? 3 : 5)}
                  title={colCount >= 2 ? "切换为单栏阅读" : "切换为双栏密集排布"}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-rule)] bg-card px-2.5 py-1.5 text-[12px] text-[var(--ink-headline)] md:hidden"
                >
                  <Columns2 className="size-3.5 text-[var(--ink-kicker)]" strokeWidth={1.7} />
                  <span>{colCount >= 2 ? "2栏" : "1栏"}</span>
                </button>
              </>
            )}

            {isBroadsheetGridView && orderedKeys.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handleShuffleCards}
                  title="将整张报纸的文章、简讯电报与版画全部随机重新排版"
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

        {/* 灵活分区框选的报刊版面：每个 Folio 分区拥有独立错位的栏宽节奏与多样报刊框线，绝无一条竖线到底 */}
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
            <div className="space-y-6">
              {zones.map((zone) => (
                <section
                  key={`folio-zone-${colCount}-${zone.zoneIdx}`}
                  aria-label={`报刊分区 ${zone.zoneIdx + 1}`}
                >
                  {zone.zoneIdx > 0 && (
                    <div className="mb-4 flex items-center justify-between border-t-2 border-[var(--ink-headline)]/70 border-b border-[var(--ink-rule)] py-1 font-mono text-[8.5px] uppercase tracking-[0.24em] text-[var(--ink-meta)]">
                      <span className="font-semibold text-[var(--ink-kicker)]">
                        SECTION {String.fromCharCode(65 + Math.min(25, zone.zoneIdx))} · FOLIO {String(zone.zoneIdx + 1).padStart(2, "0")}
                      </span>
                      <span>{profile.name.toUpperCase()} BROADSHEET</span>
                    </div>
                  )}

                  <div
                    className="grid items-start gap-3.5 sm:gap-4"
                    style={{ gridTemplateColumns: getNewspaperColumnTemplate(colCount, zone.zoneIdx) }}
                  >
                    {zone.columns.map((colItems, colIdx) => (
                      <div
                        key={`np-z${zone.zoneIdx}-col-${colCount}-${colIdx}`}
                        className="flex min-w-0 flex-col gap-3.5 sm:gap-4"
                      >
                        {colItems.map(({ block, frame }) => (
                          <motion.div
                            key={block.key}
                            layout="position"
                            transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.78 }}
                            className="min-w-0"
                          >
                            {renderBlock(block, frame)}
                          </motion.div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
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

      {/* 恢复桌面端右侧精密列数缩放转盘（2×~6×） */}
      <GalleryZoomDial
        galleryRef={galleryRef}
        density={density}
        onChange={handleDensityChange}
        enabled={isBroadsheetGridView}
      />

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
