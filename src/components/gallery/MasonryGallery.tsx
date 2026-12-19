"use client";

import {
  ChevronDown,
  Columns2,
  Dices,
  Feather,
  Film,
  LayoutGrid,
  MessageSquareText,
  Newspaper,
  RotateCcw,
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
import { COLLECTION_MAP, COLLECTIONS, isContentCollection, resolveEntryCollection } from "@/lib/collections";
import { getCollectionInk } from "@/lib/editorial-ink";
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

type GalleryViewMode = "broadsheet" | "cards";

type BroadsheetBlock =
  | { kind: "start-here"; key: string }
  | { kind: "essay-article"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "briefs-column"; key: string; items: Entry[] }
  | { kind: "plate-entry"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "weread-book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "music-track"; key: string; track: FavoriteTrack };

const DENSITY_OPTIONS: GalleryDensity[] = [2, 3, 4, 5, 6];

/** 估算卡片模式下的视觉高度权重，用于最短列贪心均衡瀑布流 */
function estimateCardWeight(block: BroadsheetBlock): number {
  switch (block.kind) {
    case "start-here":
      return 320;
    case "weread-book":
      return 360;
    case "music-track":
      return 290;
    case "plate-entry": {
      const { entry } = block;
      if (entry.type === "thought" && !entry.cover_url) {
        return 190 + Math.min(140, (entry.excerpt?.length ?? 0) * 0.6);
      }
      const ratio = entry.aspect_ratio ?? (entry.type === "photo" ? entry.aspect : undefined);
      const mediaH =
        ratio === "16:9"
          ? 200
          : ratio === "4:3"
            ? 240
            : ratio === "1:1"
              ? 290
              : ratio === "9:16"
                ? 420
                : 350;
      const textH = entry.type === "photo" ? 55 : entry.type === "media" ? 120 : 105;
      return mediaH + textH;
    }
    default:
      return 300;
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

/**
 * 计算当前版面内容量在“绝无大面积空白残留”前提下，允许切换的每行栏数集合（2~6 栏）。
 * 规则：
 * 1. 每栏平均内容高度必须大于最长不可拆分卡片高度的 1.15 倍（且 >= 340px），避免单张卡片撑高整页导致邻栏大面积黑空；
 * 2. 若版面包含充足可跨栏流动的报刊正文/简讯，CSS column-fill: balance 会按行精确找平所有栏底；
 *    若版面以不可拆分卡片（如纯摄影/纯书架）为主，则要求卡片数能均匀填满该栏数，否则锁定该栏数不可选。
 */
function computeAllowedDensities(blocks: BroadsheetBlock[]): GalleryDensity[] {
  if (blocks.length <= 1) return [2];

  let totalWeight = 0;
  let flowableTextWeight = 0;
  let maxAtomicHeight = 240;
  let atomicCount = 0;

  for (const b of blocks) {
    if (b.kind === "essay-article") {
      const textLen = Math.min(880, (b.entry.content || b.entry.excerpt || "").length);
      const textH = (textLen / 17) * 20;
      const imgH = b.entry.cover_url ? 230 : 0;
      totalWeight += 85 + imgH + textH;
      flowableTextWeight += textH;
      if (imgH > 0) maxAtomicHeight = Math.max(maxAtomicHeight, imgH + 75);
    } else if (b.kind === "briefs-column") {
      const h = b.items.length * 120;
      totalWeight += 40 + h;
      flowableTextWeight += h;
    } else if (b.kind === "start-here") {
      totalWeight += 280;
      maxAtomicHeight = Math.max(maxAtomicHeight, 280);
      atomicCount += 1;
    } else if (b.kind === "weread-book") {
      totalWeight += 320;
      maxAtomicHeight = Math.max(maxAtomicHeight, 320);
      atomicCount += 1;
    } else if (b.kind === "music-track") {
      totalWeight += 270;
      maxAtomicHeight = Math.max(maxAtomicHeight, 270);
      atomicCount += 1;
    } else {
      const h = b.entry.cover_url ? 330 : 210;
      totalWeight += h;
      maxAtomicHeight = Math.max(maxAtomicHeight, h);
      atomicCount += 1;
    }
  }

  const allowed: GalleryDensity[] = [];
  for (const cols of DENSITY_OPTIONS) {
    // 当内容包含可跨栏流动的正文时，宽窄变化会影响正文换行行数
    const narrowBoost = cols <= 2 ? 0.78 : cols === 3 ? 0.96 : cols === 4 ? 1.15 : cols === 5 ? 1.35 : 1.55;
    const effectiveTotal = totalWeight - flowableTextWeight + flowableTextWeight * narrowBoost;
    const avgColHeight = effectiveTotal / cols;

    // 1. 平均栏高必须足以吞掉最大单块，避免某一栏独自撑高留出黑洞
    const heightSafe = avgColHeight >= Math.max(maxAtomicHeight * 1.15, 340);

    // 2. 是否具备跨栏流动文字来精确找平，或者不可拆分卡片本身足以均匀填满
    const hasEnoughLiquidText = flowableTextWeight * narrowBoost >= cols * 220;
    const pureCardsBalanced =
      atomicCount >= cols &&
      (atomicCount >= cols * 2 || atomicCount % cols === 0 || atomicCount % cols >= cols - 1);

    if (heightSafe && (hasEnoughLiquidText || pureCardsBalanced)) {
      allowed.push(cols);
    }
  }

  return allowed.length > 0 ? allowed : [2];
}

/**
 * 真正跨栏流动的报刊正文组件（像真实报纸一样，长文段落自动从当前栏底流向下一栏顶）：
 * - 绝不对整篇文章设置 break-inside: avoid！仅保护「标题+配图」不被腰斩，正文段落自由跨栏续接；
 * - 因此无论 2、3、4、5、6 栏，浏览器 column-fill: balance 都会把每一栏底部精确找平，彻底消灭大面积空白。
 */
function FlowingBroadsheetArticle({
  entry,
  issueNumber,
  colCount,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  colCount: number;
  onSelect: (entry: Entry) => void;
}) {
  const colKey = resolveEntryCollection(entry);
  const ink = getCollectionInk(colKey);
  const maxLen = colCount <= 2 ? 1050 : colCount === 3 ? 920 : colCount === 4 ? 780 : 620;
  const paragraphs = extractBroadsheetParagraphs(entry, maxLen);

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
      style={
        {
          borderTopColor: ink.rule,
          "--article-ink": ink.kicker,
        } as React.CSSProperties
      }
      className="group mb-5 cursor-pointer border-t-2 border-b border-b-[var(--ink-rule)] pt-2.5 pb-3.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
    >
      {/* 标题区与眉标绑定在一起，绝不会孤零零悬在栏底 */}
      <div className="[break-inside:avoid] [break-after:avoid]">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.18em]">
          <span className="font-semibold" style={{ color: ink.kicker }}>
            {COLLECTION_MAP[colKey].title}
            {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
          </span>
          <span className="text-[var(--ink-meta)]">
            {formatDate(entry.created_at)}
            {entry.type === "essay" ? ` · ${entry.reading_minutes}M` : ""}
          </span>
        </div>

        <h3
          style={{ color: ink.headline }}
          className={cn(
            "font-serif font-bold leading-[1.18] tracking-[-0.015em] transition-opacity group-hover:opacity-75 [text-wrap:balance]",
            colCount <= 2
              ? "text-[clamp(1.45rem,2.2vw,2.05rem)]"
              : colCount === 3
                ? "text-[clamp(1.25rem,1.7vw,1.65rem)]"
                : "text-[17px]",
          )}
        >
          {entry.title}
        </h3>
      </div>

      {/* 完整自然比例大图（保护照片本身不被跨栏切断，文字紧接其下并自由流向下一栏） */}
      {entry.cover_url && (
        <figure className="mt-2.5 mb-2.5 overflow-hidden border border-[var(--ink-rule)] [break-inside:avoid]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.cover_url}
            alt={entry.title}
            loading="lazy"
            className="print-reveal-img block h-auto w-full"
          />
        </figure>
      )}

      {/* 流动正文：不锁死整块高度，自然跨栏续读 */}
      {paragraphs.length > 0 && (
        <div
          style={{ color: ink.body }}
          className="mt-2 space-y-1.5 text-justify font-serif text-[12px] leading-[1.66] [orphans:2] [widows:2]"
        >
          {paragraphs.map((p, idx) => (
            <p
              key={idx}
              className={cn(idx === 0 && "font-medium text-[var(--ink-headline)]/90")}
            >
              {p}
            </p>
          ))}
        </div>
      )}

      {entry.tags.length > 0 && (
        <div
          style={{ color: ink.kicker }}
          className="mt-2 flex flex-wrap items-center gap-x-2 font-mono text-[8.5px] tracking-[0.1em] opacity-80 [break-inside:avoid]"
        >
          {entry.tags.slice(0, 3).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * 横向通栏特稿（column-span: all）：
 * 在长报刊流中段横向打断竖向分栏，既打破“一条竖线直通到底”的单调感，
 * 又让上下两段多栏报刊流各自独立找平，绝不产生空洞。
 */
function BroadsheetSpanFeature({
  entry,
  issueNumber,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  onSelect: (entry: Entry) => void;
}) {
  const colKey = resolveEntryCollection(entry);
  const ink = getCollectionInk(colKey);
  const paragraphs = extractBroadsheetParagraphs(entry, 1100);

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`特稿阅读：${entry.title}`}
      onClick={() => onSelect(entry)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(entry);
        }
      }}
      style={
        {
          columnSpan: "all",
          borderColor: "var(--ink-plum)",
        } as React.CSSProperties
      }
      className="group my-6 cursor-pointer border-y-2 bg-card/25 px-4 py-4 text-left shadow-[inset_0_0_0_3px_var(--bg-canvas),inset_0_0_0_4px_var(--ink-rule)] outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-plum)]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-1 font-mono text-[9px] uppercase tracking-[0.22em]">
        <span className="font-semibold text-[var(--ink-plum)]">
          FEATURE SPREAD · {COLLECTION_MAP[colKey].title}
          {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
        </span>
        <span className="text-[var(--ink-ochre)]">
          {formatDate(entry.created_at)}
          {entry.type === "essay" ? ` · ${entry.reading_minutes} MIN` : ""}
        </span>
      </div>

      <h3 className="font-serif text-[clamp(1.6rem,2.8vw,2.45rem)] font-bold leading-[1.12] tracking-[-0.015em] text-[var(--ink-headline-plum)] transition-opacity group-hover:opacity-80 [text-wrap:balance]">
        {entry.title}
      </h3>

      <div className="mt-3 flow-root">
        {entry.cover_url && (
          <figure className="mb-3 overflow-hidden border border-[var(--ink-rule)] md:float-left md:mb-1 md:mr-5 md:w-[38%]">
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
            style={{ color: ink.body }}
            className="space-y-1.5 text-justify font-serif text-[12.5px] leading-[1.68] md:columns-2 md:gap-6"
          >
            {paragraphs.map((p, idx) => (
              <p
                key={idx}
                className={cn(idx === 0 && "font-medium text-[var(--ink-headline)]/90")}
              >
                {p}
              </p>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

/** 灵活流动的闪念电报栏（每条简讯可独立跨栏，整块不再撑出高度差） */
function FlowingBriefsColumn({
  items,
  onSelect,
}: {
  items: Entry[];
  onSelect: (entry: Entry) => void;
}) {
  return (
    <div className="mb-5 border-t-2 border-t-[var(--ink-ochre)] bg-[var(--ink-headline)]/[0.03] px-3 py-2.5 text-left">
      <div className="mb-1 flex items-center justify-between border-b border-[var(--ink-rule)] pb-1 font-mono text-[8.5px] uppercase tracking-[0.2em] [break-after:avoid]">
        <span className="font-semibold text-[var(--ink-ochre)]">CLASSIFIED BRIEFS</span>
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
              className="group cursor-pointer py-2 last:pb-0.5 outline-none [break-inside:avoid] focus-visible:ring-1 focus-visible:ring-[var(--ink-ochre)]"
            >
              <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.15em] text-[var(--ink-meta)]">
                <span className="font-semibold text-[var(--ink-ochre)]">FRAGMENT</span>
                <span>{formatDate(item.created_at)}</span>
              </div>
              <h4 className="mt-0.5 font-serif text-[13.5px] font-bold leading-[1.3] text-[var(--ink-headline-ochre)] transition-opacity group-hover:opacity-75">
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
  onOpenAskGarden,
  onOpenReaderPass,
  discourseUnlocked = false,
  onDiscourseUnlocked,
}: MasonryGalleryProps) {
  const lenis = useLenis();
  const { isAdmin } = useReaderAuth();
  const baseColCount = useColumnCount();
  const gridRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<GalleryViewMode>("cards");
  const [density, setDensity] = useState<GalleryDensity>(3);
  const [customOrders, setCustomOrders] = useState<Record<string, string[]>>({});
  const [currentYear, setCurrentYear] = useState("2026");
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [visibleLimits, setVisibleLimits] = useState<Record<string, number>>({});
  const visibleLimit = visibleLimits[filter] ?? (filter === "all" ? 12 : 24);

  // 读取持久化的视图模式、列数选择与访客洗牌排列顺序（Next.js 16 兼容：年份也在客户端计算）
  useEffect(() => {
    const id = window.setTimeout(() => {
      setCurrentYear(String(new Date().getFullYear()));
      try {
        const savedMode = window.localStorage.getItem("marsflier:gallery-view-mode");
        if (savedMode === "broadsheet" || savedMode === "cards") {
          setViewMode(savedMode);
        }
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

  const handleViewModeChange = useCallback((next: GalleryViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem("marsflier:gallery-view-mode", next);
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

  // 去重后的条目列表与微信读书去重（避免同一本书同时作为 media 卡片与 WeRead 书封重复出现）
  const dedupedEntries = useMemo(() => {
    const seen = new Set<string>();
    return entries.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [entries]);

  const entryTitleSet = useMemo(
    () => new Set(dedupedEntries.map((e) => e.title.trim().toLowerCase())),
    [dedupedEntries],
  );

  const wereadBooksForAll = useMemo(
    () =>
      filter === "all"
        ? weread.shelf.books.filter(
            (b) => !entryTitleSet.has(b.title.trim().toLowerCase()),
          )
        : [],
    [filter, weread.shelf.books, entryTitleSet],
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

  const orderKey = viewMode === "cards" ? `${filter}:cards` : filter;

  // 组装内容流：报刊模式自动校验无留白栏数；卡片模式将全部作品以经典卡片呈现
  const { orderedBlocks, orderedKeys, allowedDensities } = useMemo(() => {
    const rawBlocks: BroadsheetBlock[] = [];
    if (filter === "all") {
      rawBlocks.push({ kind: "start-here", key: "start-here" });
    }

    const contentStream: BroadsheetBlock[] = [];

    if (viewMode === "cards") {
      for (const entry of dedupedEntries) {
        contentStream.push({
          kind: "plate-entry",
          key: `card-${entry.id}`,
          entry,
          issueNumber: issueMap.get(entry.id),
        });
      }
    } else {
      const thoughtBucket: Entry[] = [];
      for (const entry of dedupedEntries) {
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
          contentStream.push({
            kind: "essay-article",
            key: `essay-${entry.id}`,
            entry,
            issueNumber: issue,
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
    const savedKeys = customOrders[orderKey];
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

    const nextAllowed = (() => {
      if (viewMode === "cards") {
        const valid = DENSITY_OPTIONS.filter((n) => ordered.length >= n);
        return valid.length > 0 ? valid : ([2] as GalleryDensity[]);
      }
      return computeAllowedDensities(ordered);
    })();

    return {
      orderedBlocks: ordered,
      orderedKeys: ordered.map((b) => b.key),
      allowedDensities: nextAllowed,
    };
  }, [
    customOrders,
    dedupedEntries,
    filter,
    issueMap,
    musicTracksForAll,
    orderKey,
    viewMode,
    wereadBooksForAll,
    wereadReadTimeMap,
  ]);

  // 自动将生效密度限制在“无大面积空白”的合法栏数集合内
  const effectiveDensity = useMemo<GalleryDensity>(() => {
    if (allowedDensities.includes(density)) return density;
    const lowerOrEqual = allowedDensities.filter((d) => d <= density);
    if (lowerOrEqual.length > 0) return lowerOrEqual[lowerOrEqual.length - 1];
    return allowedDensities[0] ?? 2;
  }, [allowedDensities, density]);

  const handleDensityChange = useCallback(
    (next: GalleryDensity) => {
      if (!allowedDensities.includes(next)) return;
      setDensity(next);
      try {
        window.localStorage.setItem("marsflier:gallery-density", String(next));
      } catch {
        /* ignore */
      }
    },
    [allowedDensities],
  );

  // 响应式生效列数（内容极少时自动回退单栏，桌面端严格使用已通过无留白校验的 effectiveDensity）
  const colCount =
    orderedBlocks.length <= 1
      ? 1
      : baseColCount >= 4
        ? effectiveDensity
        : baseColCount >= 2
          ? Math.min(effectiveDensity, 3)
          : effectiveDensity >= 5
            ? 2
            : 1;

  // 在长报刊流中段挑选 1 篇带图随笔作为「横向通栏特稿（column-span: all）」，打破竖向单调感
  const spanFeatureKey = useMemo(() => {
    if (viewMode !== "broadsheet" || colCount < 2 || orderedBlocks.length < colCount * 3 + 2) return null;
    const midStart = Math.floor(orderedBlocks.length * 0.35);
    const midEnd = Math.floor(orderedBlocks.length * 0.68);
    for (let i = midStart; i <= midEnd; i++) {
      const b = orderedBlocks[i];
      if (b?.kind === "essay-article" && b.entry.cover_url && (b.entry.content?.length ?? 0) >= 240) {
        return b.key;
      }
    }
    return null;
  }, [colCount, orderedBlocks, viewMode]);

  const visibleBlocks = useMemo(
    () => orderedBlocks.slice(0, visibleLimit),
    [orderedBlocks, visibleLimit],
  );
  const remainingCount = Math.max(0, orderedBlocks.length - visibleBlocks.length);

  // 卡片模式：按估算高度贪心分配到最短列，形成均衡的经典卡片瀑布流
  const cardColumns = useMemo<BroadsheetBlock[][]>(() => {
    if (viewMode !== "cards") return [];
    const count = Math.max(1, colCount);
    const cols: BroadsheetBlock[][] = Array.from({ length: count }, () => []);
    const heights = new Array<number>(count).fill(0);
    for (const block of visibleBlocks) {
      let minIdx = 0;
      for (let i = 1; i < count; i++) {
        if (heights[i] < heights[minIdx]) minIdx = i;
      }
      cols[minIdx].push(block);
      heights[minIdx] += estimateCardWeight(block);
    }
    return cols;
  }, [colCount, visibleBlocks, viewMode]);

  const hasCustomOrder = Boolean(customOrders[orderKey]?.length);
  const isBroadsheetGridView = filter === "all" || isContentCollection(filter);

  const renderFlowBlock = (block: BroadsheetBlock) => {
    switch (block.kind) {
      case "start-here":
        return (
          <div key={block.key} className="mb-5 [break-inside:avoid]">
            <StartHereCard
              title={profile.start_here.title}
              intro={profile.start_here.intro}
              featuredEntries={featuredEntries}
              onSelectEntry={onSelectEntry}
            />
          </div>
        );
      case "essay-article":
        if (block.key === spanFeatureKey) {
          return (
            <BroadsheetSpanFeature
              key={block.key}
              entry={block.entry}
              issueNumber={block.issueNumber}
              onSelect={onSelectEntry}
            />
          );
        }
        return (
          <FlowingBroadsheetArticle
            key={block.key}
            entry={block.entry}
            issueNumber={block.issueNumber}
            colCount={colCount}
            onSelect={onSelectEntry}
          />
        );
      case "briefs-column":
        return (
          <FlowingBriefsColumn
            key={block.key}
            items={block.items}
            onSelect={onSelectEntry}
          />
        );
      case "weread-book":
        return (
          <div key={block.key} className="mb-5 [break-inside:avoid]">
            <BookCard
              book={block.book}
              readTimeSeconds={block.readTimeSeconds}
              showSourceBadge
              onOpenNotes={setActiveWeReadBook}
            />
          </div>
        );
      case "music-track":
        return (
          <div key={block.key} className="mb-5 [break-inside:avoid]">
            <MusicTrackCard
              track={block.track}
              isCurrent={playingTrackId === block.track.id}
              isPlaying={isTrackPlaying}
              onSelect={handleSelectInlineTrack}
            />
          </div>
        );
      case "plate-entry":
        return (
          <div key={block.key} className="mb-5 [break-inside:avoid]">
            <EntryCard
              entry={block.entry}
              issueNumber={block.issueNumber}
              onSelect={(selected) => {
                if (selected.type === "photo") {
                  const idx = photoEntries.findIndex((p) => p.id === selected.id);
                  if (idx >= 0) {
                    setLightboxIndex(idx);
                    return;
                  }
                }
                onSelectEntry(selected);
              }}
            />
          </div>
        );
    }
  };

  // 卡片模式下单个卡片块的渲染（无额外下边距，由列容器 gap 统一控制间距）
  const renderCardBlock = (block: BroadsheetBlock) => {
    switch (block.kind) {
      case "start-here":
        return (
          <StartHereCard
            key={block.key}
            title={profile.start_here.title}
            intro={profile.start_here.intro}
            featuredEntries={featuredEntries}
            onSelectEntry={onSelectEntry}
          />
        );
      case "weread-book":
        return (
          <BookCard
            key={block.key}
            book={block.book}
            readTimeSeconds={block.readTimeSeconds}
            showSourceBadge
            onOpenNotes={setActiveWeReadBook}
          />
        );
      case "music-track":
        return (
          <MusicTrackCard
            key={block.key}
            track={block.track}
            isCurrent={playingTrackId === block.track.id}
            isPlaying={isTrackPlaying}
            onSelect={handleSelectInlineTrack}
          />
        );
      case "plate-entry":
        return (
          <EntryCard
            key={block.key}
            entry={block.entry}
            issueNumber={block.issueNumber}
            onSelect={(selected) => {
              if (selected.type === "photo") {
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
      default:
        return null;
    }
  };

  // 洗牌重排：报刊模式重排流动文章/简讯/版画，卡片模式重排所有卡片
  const handleShuffleCards = () => {
    if (orderedKeys.length <= 1) return;
    const keys = [...orderedKeys];
    for (let i = keys.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    persistOrderForFilter(orderKey, keys);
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
        {/* 顶栏：报刊分版眉标 + 无留白校验的列数调节（2~6列）+ 重新排版洗牌 + ⌘K 搜索 */}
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
                            : `${viewMode === "cards" ? "Card Gallery" : "Broadsheet Edition"} · ${String(entries.length + wereadBooksForAll.length + musicTracksForAll.length).padStart(2, "0")} Items`;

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
            {/* 显示方式切换（经典卡片 / 报刊排布） */}
            {isBroadsheetGridView && (
              <>
                <div
                  role="group"
                  aria-label="显示方式切换"
                  className="inline-flex items-center overflow-hidden rounded-full border border-[var(--ink-rule)] bg-card p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => handleViewModeChange("cards")}
                    aria-pressed={viewMode === "cards"}
                    title="卡片模式：均衡经典瀑布流"
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] transition-colors",
                      viewMode === "cards"
                        ? "bg-[var(--ink-headline)] font-medium text-canvas"
                        : "text-[var(--ink-meta)] hover:text-[var(--ink-headline)]",
                    )}
                  >
                    <LayoutGrid className="size-3.5" strokeWidth={1.7} />
                    <span>卡片</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewModeChange("broadsheet")}
                    aria-pressed={viewMode === "broadsheet"}
                    title="报刊模式：多栏流动正文与版画混排"
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] transition-colors",
                      viewMode === "broadsheet"
                        ? "bg-[var(--ink-headline)] font-medium text-canvas"
                        : "text-[var(--ink-meta)] hover:text-[var(--ink-headline)]",
                    )}
                  >
                    <Newspaper className="size-3.5" strokeWidth={1.7} />
                    <span>报刊</span>
                  </button>
                </div>

                {/* 列数与洗牌仅对创作者显示，保持访客界面纯净 */}
                {isAdmin && (
                  <div
                    role="group"
                    aria-label="每栏列数选择"
                    className="hidden items-center overflow-hidden rounded-full border border-[var(--ink-rule)] bg-card md:inline-flex"
                  >
                    <span className="border-r border-[var(--ink-rule)] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-meta)]">
                      COLS
                    </span>
                    {DENSITY_OPTIONS.map((n) => {
                      const active = effectiveDensity === n;
                      const allowed = allowedDensities.includes(n);
                      return (
                        <button
                          key={n}
                          type="button"
                          disabled={!allowed}
                          onClick={() => handleDensityChange(n)}
                          aria-pressed={active}
                          title={allowed ? `切换为 ${n} 列` : `当前内容不足 ${n} 列`}
                          className={cn(
                            "px-2 py-1 font-mono text-[11px] transition-colors",
                            active
                              ? "bg-[var(--ink-headline)] font-semibold text-canvas"
                              : allowed
                                ? "text-[var(--ink-meta)] hover:text-[var(--ink-headline)]"
                                : "cursor-not-allowed text-[var(--ink-meta)]/25 line-through",
                          )}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 移动端 1 列 / 2 列切换 */}
                <button
                  type="button"
                  onClick={() => {
                    const nextTarget: GalleryDensity = colCount >= 2 ? 3 : 5;
                    if (allowedDensities.includes(nextTarget)) {
                      handleDensityChange(nextTarget);
                    }
                  }}
                  title={colCount >= 2 ? "切换为单栏阅读" : "切换为双栏排布"}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-rule)] bg-card px-2.5 py-1 text-[12px] text-[var(--ink-headline)] md:hidden"
                >
                  <Columns2 className="size-3.5 text-[var(--ink-kicker)]" strokeWidth={1.7} />
                  <span>{colCount >= 2 ? "2栏" : "1栏"}</span>
                </button>
              </>
            )}

            {isAdmin && isBroadsheetGridView && orderedKeys.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handleShuffleCards}
                  title="重新洗牌排列"
                  className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-rule)] bg-card px-3 py-1 text-[12px] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)]"
                >
                  <Dices className="size-3.5 text-[var(--ink-kicker)] transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                  <span>重排</span>
                </button>
                {hasCustomOrder && (
                  <button
                    type="button"
                    onClick={() => persistOrderForFilter(orderKey, null)}
                    title="恢复默认排列顺序"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-kicker)]/50 px-3 py-1 text-[12px] text-[var(--ink-kicker)] transition-colors hover:bg-[var(--ink-kicker)] hover:text-canvas"
                  >
                    <RotateCcw className="size-3" strokeWidth={1.8} />
                    <span>恢复</span>
                  </button>
                )}
              </>
            )}

            {filter === "photo" && isAdmin && (
              <Link
                href="/admin?collection=photo"
                title="进入后台批量导入照片或批量编辑摄影属性"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--ink-kicker)]/50 px-3 py-1 text-[12px] text-[var(--ink-kicker)] hover:bg-[var(--ink-kicker)] hover:text-canvas"
              >
                <Feather className="size-3.5" strokeWidth={1.7} />
                <span>批量导入</span>
              </Link>
            )}

            {filter === "photo" && photoEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                title="开启全屏暗房灯箱与 35mm 胶片条浏览"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-rule)] bg-card px-3 py-1 text-[12px] text-[var(--ink-headline)] hover:border-[var(--ink-headline)]"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-rule)] bg-card px-3 py-1 text-[12px] text-[var(--ink-meta)] transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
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
                className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--ink-rule)] bg-card px-3 py-1 text-[12px] text-[var(--ink-meta)] transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
              >
                <Shuffle className="size-3.5 text-[var(--ink-kicker)] transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                <span className="hidden sm:inline">随机漫步</span>
              </button>
            )}
          </div>
        </header>

        {/* 精简双语主导航 + 可展开更多栏目（移动端带右侧渐隐提示，不生硬截断） */}
        {onFilterChange && (() => {
          const primaryTabs: { key: GalleryFilter; label: string; dot?: string }[] = [
            { key: "all", label: "全部" },
            { key: "essay", label: "随笔", dot: getCollectionInk("essay").kicker },
            { key: "thought", label: "闪念", dot: getCollectionInk("thought").kicker },
            { key: "photo", label: "胶片", dot: getCollectionInk("photo").kicker },
            { key: "bookshelf", label: "藏书" },
            { key: "music", label: "黑胶" },
            { key: "community", label: "访客广场" },
          ];
          const primaryKeySet = new Set<GalleryFilter>(primaryTabs.map((t) => t.key));
          const secondaryCollections = COLLECTIONS.filter((c) => !primaryKeySet.has(c.key));
          const secondaryExtras: { key: GalleryFilter; label: string }[] = [
            { key: "archive", label: "时间归档" },
            { key: "graph", label: "知识星图" },
            { key: "now", label: "此刻的我" },
            { key: "annual", label: "年度专刊" },
          ];
          const isSecondaryActive =
            secondaryCollections.some((c) => c.key === filter) ||
            secondaryExtras.some((e) => e.key === filter);

          return (
            <div className="mb-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="mobile-scroll-x -mx-3 flex flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto px-3 pb-1 pr-8 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 sm:pr-0"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(90deg, #000 0%, #000 calc(100% - 24px), transparent 100%)",
                    maskImage:
                      "linear-gradient(90deg, #000 0%, #000 calc(100% - 24px), transparent 100%)",
                  }}
                >
                  {primaryTabs.map((tab) => {
                    const active = filter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => onFilterChange(tab.key)}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1 text-[12.5px] transition-colors",
                          active
                            ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-medium text-canvas"
                            : "border-[var(--ink-rule)] bg-transparent text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                        )}
                      >
                        {tab.dot && (
                          <span
                            aria-hidden
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: active ? "currentColor" : tab.dot }}
                          />
                        )}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setShowMoreFilters((prev) => !prev)}
                    aria-expanded={showMoreFilters || isSecondaryActive}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[12px] transition-colors",
                      showMoreFilters || isSecondaryActive
                        ? "border-accent/55 bg-accent/10 text-ink"
                        : "border-[var(--ink-rule)] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                    )}
                  >
                    <span>更多栏目</span>
                    <ChevronDown
                      className={cn(
                        "size-3.5 transition-transform duration-200",
                        (showMoreFilters || isSecondaryActive) && "rotate-180",
                      )}
                    />
                  </button>
                </div>

                {/* 独立专题入口（弱化为克制的文字链接） */}
                <nav
                  aria-label="花园延伸"
                  className="hidden shrink-0 items-center gap-3 font-serif text-[12px] text-[var(--ink-meta)] lg:flex"
                >
                  <a href="/photos" className="transition-colors hover:text-[var(--ink-headline)]">
                    摄影展 ↗
                  </a>
                  <a href="/journeys" className="transition-colors hover:text-[var(--ink-headline)]">
                    人生地图 ↗
                  </a>
                  <a href="/now" className="transition-colors hover:text-[var(--ink-headline)]">
                    此刻 ↗
                  </a>
                </nav>
              </div>

              {(showMoreFilters || isSecondaryActive) && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--ink-rule)] bg-card/55 p-2.5">
                  {secondaryCollections.map((col) => {
                    const active = filter === col.key;
                    const ink = getCollectionInk(col.key);
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => onFilterChange(col.key)}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] transition-colors",
                          active
                            ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-medium text-canvas"
                            : "border-[var(--ink-rule)] bg-canvas/70 text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                        )}
                      >
                        <span
                          aria-hidden
                          className="size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: active ? "currentColor" : ink.kicker }}
                        />
                        <CollectionIcon collection={col.key} className="size-3 opacity-80" strokeWidth={1.6} />
                        <span>{col.zhHint}</span>
                      </button>
                    );
                  })}
                  {secondaryExtras.map((tab) => {
                    const active = filter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => onFilterChange(tab.key)}
                        className={cn(
                          "shrink-0 rounded-full border px-3 py-1 text-[12px] transition-colors",
                          active
                            ? "border-[var(--ink-headline)] bg-[var(--ink-headline)] font-medium text-canvas"
                            : "border-[var(--ink-rule)] bg-canvas/70 text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]",
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* 真正按行找平的原生 CSS 多栏流动报刊流（column-fill: balance + 跨栏文字流动 + 中段横幅特稿打断竖线） */}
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
          ) : viewMode === "cards" ? (
            <>
              <div className="flex w-full items-start gap-4 pt-1 sm:gap-5">
                {cardColumns.map((col, colIdx) => (
                  <div key={colIdx} className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-5">
                    {col.map((block) => renderCardBlock(block))}
                  </div>
                ))}
              </div>
              {remainingCount > 0 && (
                <div className="mt-10 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleLimits((prev) => ({
                        ...prev,
                        [filter]: (prev[filter] ?? (filter === "all" ? 12 : 24)) + 12,
                      }))
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--ink-rule)] bg-card px-6 py-2.5 font-serif text-[13.5px] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)] hover:bg-[var(--ink-headline)] hover:text-canvas"
                  >
                    <span>展开更多作品（还有 {remainingCount} 项）</span>
                    <ChevronDown className="size-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div
                style={{
                  columnCount: colCount,
                  columnGap: colCount >= 5 ? "1rem" : "1.35rem",
                  columnFill: "balance",
                }}
                className="w-full pt-1"
              >
                {visibleBlocks.map((block) => renderFlowBlock(block))}
              </div>
              {remainingCount > 0 && (
                <div className="mt-10 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleLimits((prev) => ({
                        ...prev,
                        [filter]: (prev[filter] ?? (filter === "all" ? 12 : 24)) + 12,
                      }))
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--ink-rule)] bg-card px-6 py-2.5 font-serif text-[13.5px] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)] hover:bg-[var(--ink-headline)] hover:text-canvas"
                  >
                    <span>展开更多作品（还有 {remainingCount} 项）</span>
                    <ChevronDown className="size-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* 互动巨型 MARSFLIER 页脚字标与报刊版权栏 */}
        <KineticFooterWordmark
          name={profile.name}
          onScrollToTop={scrollToTop}
          onJumpSection={onFilterChange}
        />
      </div>

      {/* 桌面端右侧列数缩放转盘（仅创作者可见，避免干扰访客） */}
      <GalleryZoomDial
        galleryRef={galleryRef}
        density={effectiveDensity}
        allowedDensities={allowedDensities}
        onChange={handleDensityChange}
        enabled={isAdmin && isBroadsheetGridView}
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
