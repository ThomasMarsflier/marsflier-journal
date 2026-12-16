"use client";

import { motion, useScroll, useSpring, useTransform } from "framer-motion";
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
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
import { EntryCard } from "@/components/gallery/EntryCard";
import type { GalleryDensity } from "@/components/gallery/GalleryZoomDial";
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

type GalleryItem =
  | { kind: "start-here"; key: string }
  | { kind: "entry"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "print-column"; key: string; entry: Entry; issueNumber?: number }
  | { kind: "weread-book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "music-track"; key: string; track: FavoriteTrack };

/** 提取可直接印在报面上的文章正文选段（去除 Markdown 标记） */
function extractBroadsheetText(entry: Entry, maxLen = 280): string {
  const contentClean = (entry.content?.trim() || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  const excerptClean = entry.excerpt?.trim() || "";
  const raw = contentClean.length >= excerptClean.length ? contentClean : excerptClean;
  if (!raw || raw === entry.title.trim()) return "";
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, maxLen).trimEnd()}……`;
}

/**
 * 纯报刊印刷正文栏（直接印在报纸底面上，不是卡片盒子）：
 * 与照片/作品卡片穿插并排，参与「自由洗牌」重新排版，点击直接进入全文阅读。
 */
function BroadsheetPrintColumn({
  entry,
  issueNumber,
  onSelect,
}: {
  entry: Entry;
  issueNumber?: number;
  onSelect: (entry: Entry) => void;
}) {
  const passage = extractBroadsheetText(entry, 300);
  if (!passage) return null;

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
      className="group cursor-pointer border-t-2 border-[var(--ink-headline)]/75 border-b border-[var(--ink-rule)] py-3.5 text-left transition-colors outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-kicker)]"
    >
      <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em]">
        <span className="font-semibold text-[var(--ink-kicker)]">
          {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          {issueNumber ? ` · NO.${String(issueNumber).padStart(2, "0")}` : ""}
        </span>
        <span className="text-[var(--ink-meta)]">{formatDate(entry.created_at)}</span>
      </div>

      <h3 className="mt-1.5 font-serif text-[18px] font-bold leading-[1.3] tracking-[0.01em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
        {entry.title}
      </h3>

      <p className="mt-2.5 whitespace-pre-line font-serif text-[13.5px] leading-[1.85] text-[var(--ink-body)] first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[2.1rem] first-letter:font-bold first-letter:leading-[0.85] first-letter:text-[var(--ink-kicker)]">
        {passage}
      </p>

      {entry.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[9.5px] tracking-[0.12em] text-[var(--ink-meta)]">
          {entry.tags.slice(0, 2).map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
      )}
    </article>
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
  const [density, setDensity] = useState<GalleryDensity>(4);
  const [customOrders, setCustomOrders] = useState<Record<string, string[]>>({});
  const [currentYear, setCurrentYear] = useState("2026");

  // 读取持久化的列数与访客洗牌排列顺序（Next.js 16 兼容：年份也在客户端计算）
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

  const handleDensityChange = (next: GalleryDensity) => {
    setDensity(next);
    try {
      window.localStorage.setItem("marsflier:gallery-density", String(next));
    } catch {
      /* ignore */
    }
  };

  // 桌面端 4 列报刊栏（平板最多 3 列，手机 1~2 列）
  const colCount =
    baseColCount >= 4
      ? density
      : baseColCount >= 2
        ? Math.min(density, 3)
        : density >= 5
          ? 2
          : 1;

  const gridGapCls =
    colCount >= 5 ? "gap-3" : colCount === 2 ? "gap-5" : "gap-4";

  // 偶数列轻微滚动视差
  const { scrollYProgress } = useScroll({
    target: gridRef,
    offset: ["start end", "end start"],
  });
  const rawEvenY = useTransform(scrollYProgress, [0, 1], [-14, 14]);
  const evenY = useSpring(rawEvenY, { stiffness: 120, damping: 24, mass: 0.4 });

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

  // 将卡片与「印在报面上的文章正文栏」交织成完整报纸流，并共同参与洗牌重新排版
  const columns = useMemo(() => {
    const items: GalleryItem[] = [];
    if (filter === "all") {
      items.push({ kind: "start-here", key: "start-here" });
    }

    const entryStream: GalleryItem[] = [];
    for (const entry of entries) {
      const issue = issueMap.get(entry.id);
      entryStream.push({
        kind: "entry",
        key: entry.id,
        entry,
        issueNumber: issue,
      });

      // 有实质正文的随笔/文章，紧邻着放一段直接印在报面上的正文栏，像真报纸一样图文并排
      if (entry.type === "essay") {
        const passage = extractBroadsheetText(entry, 300);
        if (passage.length >= 28) {
          entryStream.push({
            kind: "print-column",
            key: `print-${entry.id}`,
            entry,
            issueNumber: issue,
          });
        }
      }
    }

    // 微信读书书封与黑胶唱片自然穿插
    const curatedExtras: GalleryItem[] = [];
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
    entryStream.forEach((item, idx) => {
      items.push(item);
      if ((idx + 1) % 3 === 0 && eIdx < curatedExtras.length) {
        items.push(curatedExtras[eIdx++]);
      }
    });
    while (eIdx < curatedExtras.length) {
      items.push(curatedExtras[eIdx++]);
    }

    // 应用洗牌重排顺序（同时重排卡片与印在卡片旁边的报刊正文栏）
    const savedKeys = customOrders[filter];
    let ordered = items;
    if (savedKeys && savedKeys.length > 0) {
      const byKey = new Map(items.map((it) => [it.key, it]));
      const arranged: GalleryItem[] = [];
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

    const cols: GalleryItem[][] = Array.from({ length: colCount }, () => []);
    ordered.forEach((item, index) => {
      cols[index % colCount].push(item);
    });
    return { cols, orderedKeys: ordered.map((it) => it.key) };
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

  const columnsList = columns.cols;
  const orderedKeys = columns.orderedKeys;
  const hasCustomOrder = Boolean(customOrders[filter]?.length);

  const renderItemContent = (item: GalleryItem) =>
    item.kind === "start-here" ? (
      <StartHereCard
        title={profile.start_here.title}
        intro={profile.start_here.intro}
        featuredEntries={featuredEntries}
        onSelectEntry={onSelectEntry}
      />
    ) : item.kind === "print-column" ? (
      <BroadsheetPrintColumn
        entry={item.entry}
        issueNumber={item.issueNumber}
        onSelect={onSelectEntry}
      />
    ) : item.kind === "weread-book" ? (
      <BookCard
        book={item.book}
        readTimeSeconds={item.readTimeSeconds}
        showSourceBadge
        onOpenNotes={setActiveWeReadBook}
      />
    ) : item.kind === "music-track" ? (
      <MusicTrackCard
        track={item.track}
        isCurrent={playingTrackId === item.track.id}
        isPlaying={isTrackPlaying}
        onSelect={handleSelectInlineTrack}
      />
    ) : (
      <EntryCard
        entry={item.entry}
        issueNumber={item.issueNumber}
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

  // 洗牌重排整张报纸：卡片、照片与印在旁边的文章正文全部重新排版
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
      <div className="mx-auto max-w-[1440px] px-4 pb-24 pt-7 sm:px-7 md:px-9 md:pb-20 md:pt-9">
        {/* 顶栏：报刊分版眉标 + 洗牌重排 + ⌘K 搜索 */}
        <header className="mb-6 flex flex-col gap-4 border-b border-[var(--ink-rule)] pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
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
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[var(--ink-kicker)]">
                  {displayEyebrow}
                </p>
                <h2 className="mt-1.5 font-serif text-3xl font-bold tracking-wide text-[var(--ink-headline)] sm:text-4xl">
                  {displayHeading}
                  <span className="text-[var(--ink-kicker)]">.</span>
                </h2>
              </div>
            );
          })()}

          <div className="min-w-0 max-w-full flex flex-wrap items-center justify-end gap-2 sm:ml-auto">
            {(filter === "all" || isContentCollection(filter)) && (
              <button
                type="button"
                onClick={() => handleDensityChange(colCount >= 2 ? 4 : 5)}
                title={colCount >= 2 ? "切换为单列大图" : "切换为双列排布"}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3 py-1.5 text-[12px] text-[var(--ink-headline)] md:hidden"
              >
                <Columns2 className="size-3.5 text-[var(--ink-kicker)]" strokeWidth={1.7} />
                <span>{colCount >= 2 ? "2列" : "1列"}</span>
              </button>
            )}

            {(filter === "all" || isContentCollection(filter)) && orderedKeys.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handleShuffleCards}
                  title="把整张报纸的卡片、照片与正文栏全部随机洗牌重新排版"
                  className="group inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 text-[12px] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)]"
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
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-kicker)]/50 px-3.5 py-1.5 text-[12px] text-[var(--ink-kicker)] hover:bg-[var(--ink-kicker)] hover:text-canvas"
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
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 text-[12px] text-[var(--ink-headline)] hover:border-[var(--ink-headline)]"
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
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 text-[12px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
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
                className="group inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 text-[12px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
              >
                <Shuffle className="size-3.5 text-[var(--ink-kicker)] transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                <span className="hidden sm:inline">随机漫步</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSearch}
              className="group flex items-center gap-2.5 rounded-[3px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 text-[12.5px] text-[var(--ink-meta)] hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          <div className="mobile-scroll-x -mx-4 mb-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-6 sm:flex-wrap sm:px-0 sm:pb-0">
            <button
              type="button"
              onClick={() => onFilterChange("all")}
              className={cn(
                "shrink-0 rounded-[2px] border px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] transition-colors",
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
                    "inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.15em] transition-colors",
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
                    "shrink-0 rounded-[2px] border px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.15em] transition-colors",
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

        <nav aria-label="花园延伸" className="mb-5 flex flex-wrap gap-2.5 text-xs text-[var(--ink-meta)]">
          <a href="/photos" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">光影摄影展 ↗</a>
          <a href="/journeys" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">人生地图 ↗</a>
          <a href="/now" className="rounded-[2px] border border-[var(--ink-rule)] bg-card px-3.5 py-1.5 transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]">此刻的我 ↗</a>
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

        {/* 音乐 / 藏书 / 多栏报刊版面（卡片与直接印在纸上的文章正文交织排布） */}
        <div ref={gridRef}>
          {filter === "music" ? (
            <MusicPanel tracks={tracks} onOpenReaderPass={onOpenReaderPass} />
          ) : filter === "bookshelf" ? (
            <BookshelfPanel initialData={weread} />
          ) : filter === "politics" && !isAdmin && !discourseUnlocked ? (
            <DiscourseVaultGate onUnlocked={onDiscourseUnlocked} />
          ) : filter === "archive" ? (
            <ArchivePanel entries={allEntries.filter(e=>isAdmin || discourseUnlocked || resolveEntryCollection(e)!=="politics")} onSelectEntry={onSelectEntry} />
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
            <div
              className={cn("grid", gridGapCls)}
              style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
            >
              {columnsList.map((colItems, colIndex) => {
                const isEvenCol = colIndex % 2 === 1 && colCount >= 2;
                const isLastCol = colIndex === columnsList.length - 1;
                return (
                  <motion.div
                    key={`col-${colCount}-${colIndex}`}
                    style={isEvenCol && baseColCount >= 4 ? { y: evenY } : undefined}
                    className={cn(
                      "flex flex-col",
                      gridGapCls,
                      !isLastCol && colCount >= 2 && "md:border-r md:border-[var(--ink-rule)] md:pr-4",
                    )}
                  >
                    {colItems.map((item, rowIndex) => (
                      <motion.div
                        key={item.key}
                        layout="position"
                        transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.78 }}
                      >
                        <CardFlyIn
                          colIndex={colIndex}
                          rowIndex={rowIndex}
                          colCount={colCount}
                        >
                          {renderItemContent(item)}
                        </CardFlyIn>
                      </motion.div>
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
