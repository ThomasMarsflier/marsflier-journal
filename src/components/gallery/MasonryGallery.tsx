"use client";

import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  ArrowUp,
  Columns2,
  Dices,
  Feather,
  Film,
  GripVertical,
  MessageSquareText,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { deleteEntryAction } from "@/app/admin/actions";
import { AnnualReportPanel } from "@/components/annual/AnnualReportPanel";
import { ArchivePanel } from "@/components/archive/ArchivePanel";
import { BookCard } from "@/components/bookshelf/BookCard";
import { BookNotesModal } from "@/components/bookshelf/BookNotesModal";
import { BookshelfPanel } from "@/components/bookshelf/BookshelfPanel";
import { CollectionIcon } from "@/components/common/CollectionIcon";
import { DiscourseVaultGate } from "@/components/common/DiscourseVaultGate";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { GuestCommunityPanel } from "@/components/community/GuestCommunityPanel";
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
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
import { EASE } from "@/lib/motion";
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
  | { kind: "weread-book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "music-track"; key: string; track: FavoriteTrack };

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
  onEntryDeleted,
}: MasonryGalleryProps) {
  const lenis = useLenis();
  const { isAdmin } = useReaderAuth();
  const baseColCount = useColumnCount();
  const gridRef = useRef<HTMLDivElement>(null);
  const [density, setDensity] = useState<GalleryDensity>(4);
  const [customOrders, setCustomOrders] = useState<Record<string, string[]>>({});
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragGhostPos, setDragGhostPos] = useState<{ x: number; y: number; width: number } | null>(null);
  const [trashHover, setTrashHover] = useState(false);
  const [editionDropHover, setEditionDropHover] = useState(false);
  const [droppedToEditionEntry, setDroppedToEditionEntry] = useState<Entry | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [galleryToast, setGalleryToast] = useState<string | null>(null);

  const pendingDragRef = useRef<{
    key: string;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    active: boolean;
  } | null>(null);
  const justDraggedRef = useRef(false);
  const lastSwapRef = useRef<{ targetKey: string; time: number }>({ targetKey: "", time: 0 });
  const trashHoverRef = useRef(false);
  const editionHoverRef = useRef(false);
  const orderedKeysRef = useRef<string[]>([]);

  // 读取持久化的画廊缩放列数 & 访客自定义卡片排列顺序
  useEffect(() => {
    const id = window.setTimeout(() => {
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

  // 桌面端跟随转盘缩放（2~6 列），平板最多 3 列，手机 1~2 列
  const colCount =
    baseColCount >= 4
      ? density
      : baseColCount >= 2
        ? Math.min(density, 3)
        : density >= 5
          ? 2
          : 1;

  const gridGapCls =
    colCount >= 5 ? "gap-2.5" : colCount === 2 ? "gap-5" : "gap-3.5";

  // 偶数列滚动视差：-20px → +20px
  const { scrollYProgress } = useScroll({
    target: gridRef,
    offset: ["start end", "end start"],
  });
  const rawEvenY = useTransform(scrollYProgress, [0, 1], [-20, 20]);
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

  // 接入全站持久化全局黑胶播放器（跨分区、看文章、进后台均不断音）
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

  // 分配到各列（仅全部视图置顶 Start Here 首卡，并自然混排微信读书书封与私藏音乐卡片）
  const columns = useMemo(() => {
    const items: GalleryItem[] = [];
    if (filter === "all") {
      items.push({ kind: "start-here", key: "start-here" });
    }

    const entryItems: GalleryItem[] = entries.map((entry) => ({
      kind: "entry",
      key: entry.id,
      entry,
      issueNumber: issueMap.get(entry.id),
    }));

    // 将微信读书书籍与私藏音乐交替合并为“生活藏品流”，穿插进创作卡片之间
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

    // 每隔 2 张创作卡片自然穿插 1 张精装书封或黑胶专辑卡片
    let eIdx = 0;
    entryItems.forEach((item, idx) => {
      items.push(item);
      if ((idx + 1) % 2 === 0 && eIdx < curatedExtras.length) {
        items.push(curatedExtras[eIdx++]);
      }
    });
    while (eIdx < curatedExtras.length) {
      items.push(curatedExtras[eIdx++]);
    }

    // 应用当前访客的自由拖拽/洗牌排列顺序（按板块独立保存在本地）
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
      // 新发布/未记录的卡片自然补在后面
      for (const rest of byKey.values()) {
        arranged.push(rest);
      }
      ordered = arranged;
    }

    const cols: GalleryItem[][] = Array.from({ length: colCount }, () => []);
    ordered.forEach((item, index) => {
      cols[index % colCount].push(item);
    });
    return { cols, orderedKeys: ordered.map((it) => it.key), orderedItems: ordered };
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

  useEffect(() => {
    orderedKeysRef.current = orderedKeys;
  }, [orderedKeys]);

  const draggingItem = useMemo(
    () => (draggingKey ? columns.orderedItems.find((it) => it.key === draggingKey) ?? null : null),
    [draggingKey, columns.orderedItems],
  );

  const draggingEntry = useMemo(
    () => (draggingKey ? entries.find((e) => e.id === draggingKey) ?? null : null),
    [draggingKey, entries],
  );

  const handleTrashDrop = useCallback(
    async (entry: Entry) => {
      if (!isAdmin || deletingEntryId) return;
      setDeletingEntryId(entry.id);
      setTrashHover(false);
      trashHoverRef.current = false;
      setDraggingKey(null);
      setDragGhostPos(null);
      try {
        const res = await deleteEntryAction(entry.id);
        if (res.error) {
          setGalleryToast(`删除失败：${res.error}`);
        } else {
          onEntryDeleted?.(entry.id);
          setGalleryToast(`已删除《${entry.title}》`);
        }
        window.setTimeout(() => setGalleryToast(null), 2600);
      } finally {
        setDeletingEntryId(null);
      }
    },
    [isAdmin, deletingEntryId, onEntryDeleted],
  );

  // 全局指针拖拽引擎：支持任意类型卡片（随笔/摄影/书架/音乐/导览），拖动瞬间实时触发周围卡片物理避让
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (!pending) return;

      const dx = e.clientX - pending.startX;
      const dy = e.clientY - pending.startY;

      if (!pending.active) {
        if (Math.hypot(dx, dy) < 8) return;
        pending.active = true;
        justDraggedRef.current = true;
        setDraggingKey(pending.key);
      }

      setDragGhostPos({
        x: e.clientX - pending.offsetX,
        y: e.clientY - pending.offsetY,
        width: pending.width,
      });

      // 检测创作者是否拖入右侧删除区
      const draggedEnt = entries.find((ent) => ent.id === pending.key) ?? null;
      const canTrash = isAdmin && Boolean(draggedEnt);
      const inTrash = canTrash && e.clientX >= window.innerWidth - 136;
      if (inTrash !== trashHoverRef.current) {
        trashHoverRef.current = inTrash;
        setTrashHover(inTrash);
      }
      if (inTrash) {
        if (editionHoverRef.current) {
          editionHoverRef.current = false;
          setEditionDropHover(false);
        }
        return;
      }

      const els = document.elementsFromPoint(e.clientX, e.clientY);

      // 检测是否拖入顶部的「每月选刊 / 精选展示」投放区
      const canPinEdition =
        filter === "all" &&
        draggedEnt &&
        (draggedEnt.type === "essay" || draggedEnt.type === "photo" || draggedEnt.type === "thought");
      const inEdition = Boolean(
        canPinEdition && els.some((el) => Boolean((el as HTMLElement).closest?.("[data-edition-dropzone]"))),
      );
      if (inEdition !== editionHoverRef.current) {
        editionHoverRef.current = inEdition;
        setEditionDropHover(inEdition);
      }
      if (inEdition) return;

      // 实时命中指针下方的目标卡片并立刻交换顺序，驱动 Framer Motion layout 流畅避让动效
      let targetKey: string | null = null;
      for (const el of els) {
        const cardEl = (el as HTMLElement).closest?.("[data-card-key]") as HTMLElement | null;
        const k = cardEl?.dataset.cardKey;
        if (k && k !== pending.key) {
          targetKey = k;
          break;
        }
      }

      if (targetKey) {
        const now = performance.now();
        if (lastSwapRef.current.targetKey === targetKey && now - lastSwapRef.current.time < 160) {
          return;
        }
        const keys = [...orderedKeysRef.current];
        const fromIdx = keys.indexOf(pending.key);
        const toIdx = keys.indexOf(targetKey);
        if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
          const [moved] = keys.splice(fromIdx, 1);
          keys.splice(toIdx, 0, moved);
          orderedKeysRef.current = keys;
          lastSwapRef.current = { targetKey, time: now };
          persistOrderForFilter(filter, keys);
        }
      }
    };

    const onPointerUp = () => {
      const pending = pendingDragRef.current;
      if (!pending) return;
      const wasActive = pending.active;
      const draggedKey = pending.key;
      const droppedInTrash = trashHoverRef.current;
      const droppedInEdition = editionHoverRef.current;

      pendingDragRef.current = null;
      trashHoverRef.current = false;
      editionHoverRef.current = false;
      setTrashHover(false);
      setEditionDropHover(false);
      setDraggingKey(null);
      setDragGhostPos(null);

      if (wasActive && droppedInTrash && isAdmin) {
        const targetEntry = entries.find((ent) => ent.id === draggedKey);
        if (targetEntry) {
          void handleTrashDrop(targetEntry);
        }
      } else if (wasActive && droppedInEdition) {
        const targetEntry = entries.find((ent) => ent.id === draggedKey);
        if (targetEntry) {
          setDroppedToEditionEntry(targetEntry);
        }
      }

      if (wasActive) {
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 120);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [entries, filter, handleTrashDrop, isAdmin, persistOrderForFilter]);

  const startCardPointerDrag = (key: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // 移动端单指滑动留给页面滚动，桌面鼠标/触控板直接按住拖移
    if (e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    pendingDragRef.current = {
      key,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      active: false,
    };
  };

  const renderCardContent = (item: GalleryItem) =>
    item.kind === "start-here" ? (
      <StartHereCard
        title={profile.start_here.title}
        intro={profile.start_here.intro}
        featuredEntries={featuredEntries}
        onSelectEntry={onSelectEntry}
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

  const handleShuffleCards = () => {
    if (orderedKeys.length <= 1) return;
    const keys = [...orderedKeys];
    for (let i = keys.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    persistOrderForFilter(filter, keys);
  };

  // 第 3 屏从第 2 屏视频画布上升起时的无缝建筑级弧度与折射光晕过渡
  const { scrollYProgress: riseProgress } = useScroll({
    target: galleryRef,
    offset: ["start end", "start 12%"],
  });
  const sheetRadius = useTransform(riseProgress, [0, 1], [44, 28]);
  const rimGlowOpacity = useTransform(riseProgress, [0, 0.55, 1], [0.25, 1, 0.45]);

  const scrollToTop = () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <motion.section
      ref={galleryRef}
      id="gallery"
      aria-label="内容画廊"
      style={{ borderTopLeftRadius: sheetRadius, borderTopRightRadius: sheetRadius }}
      className="relative z-20 min-h-screen w-full max-w-[100dvw] overflow-x-clip border-t border-white/15 bg-canvas shadow-[0_-40px_110px_rgba(0,0,0,0.45)] dark:bg-[#09090D] dark:shadow-[0_-48px_130px_rgba(0,0,0,0.92)]"
    >
      {/* 升起时的三色碰撞液态折射顶部光晕桥接 */}
      <motion.div
        aria-hidden
        style={{ opacity: rimGlowOpacity, background: "var(--clash-gradient)" }}
        className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] opacity-80"
      />
      <motion.div
        aria-hidden
        style={{ opacity: rimGlowOpacity, background: "var(--clash-gradient)" }}
        className="pointer-events-none absolute inset-x-24 -top-10 h-20 rounded-full opacity-20 blur-3xl"
      />

      <div className="mx-auto max-w-[1440px] px-4 pb-36 pt-8 sm:px-8 md:pb-32 md:pl-[90px] md:pr-10 md:pt-14">
        {/* 厚棉纸顶部把手装饰 */}
        <div aria-hidden className="mx-auto mb-8 h-1 w-12 rounded-full bg-[var(--border-subtle)]" />

        {/* 顶栏：标题 + ⌘K 搜索（每个界面的眉标与大标题均可在 /admin/profile 定制） */}
        <header className="mb-10 flex flex-col gap-5 border-b border-subtle pb-6 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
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
                          ? `Year in Review · ${new Date().getFullYear()} Special`
                          : filter === "community"
                            ? "Visitor Space · Independent Guest Square"
                            : `Curated Archive · ${String(entries.length + wereadBooksForAll.length + musicTracksForAll.length).padStart(2, "0")} Cards`;

            const displayEyebrow = custom?.eyebrow?.trim() || defaultEyebrow;
            const displayHeading = custom?.heading?.trim() || defaultHeading;

            return (
              <div className="min-w-0 max-w-full [overflow-wrap:anywhere]">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-[var(--accent-3)]">
                  {displayEyebrow}
                </p>
                <h2 className="mt-2 font-serif text-3xl font-bold tracking-wide sm:text-4xl">
                  {displayHeading}
                  <span style={{ color: "var(--accent-2)" }}>.</span>
                </h2>
              </div>
            );
          })()}

          <div className="min-w-0 max-w-full flex flex-wrap items-center justify-end gap-2 sm:ml-auto">
            {/* 移动端专属 1列 / 2列 双排瀑布流快速切换（替代桌面端右侧转盘） */}
            {(filter === "all" || isContentCollection(filter)) && (
              <button
                type="button"
                onClick={() => handleDensityChange(colCount >= 2 ? 4 : 5)}
                title={colCount >= 2 ? "切换为单列大图" : "切换为双列瀑布流"}
                className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] text-ink md:hidden"
              >
                <Columns2 className="size-3.5 text-accent" strokeWidth={1.7} />
                <span>{colCount >= 2 ? "2列" : "1列"}</span>
              </button>
            )}

            {(filter === "all" || isContentCollection(filter)) && orderedKeys.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handleShuffleCards}
                  title="把当前画廊卡片随机洗牌重排（也可以直接按住任意卡片拖拽换位）"
                  className="liquid-glass-surface liquid-glass-btn group inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] text-muted hover:border-accent/45 hover:text-ink"
                >
                  <Dices className="size-3.5 text-accent transition-transform duration-300 group-hover:rotate-12" strokeWidth={1.7} />
                  <span>自由洗牌</span>
                </button>
                {hasCustomOrder && (
                  <button
                    type="button"
                    onClick={() => persistOrderForFilter(filter, null)}
                    title="恢复创作者默认画廊排列顺序"
                    className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full border-accent/40 px-3 py-2 text-[12px] text-accent hover:bg-accent hover:text-[#171412]"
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
                className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-2 rounded-full border-accent/40 px-3.5 py-2 text-[12.5px] text-accent hover:bg-accent hover:text-[#171412]"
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
                className="liquid-glass-surface liquid-glass-btn group inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] text-ink hover:border-accent/45"
              >
                <Film className="size-3.5 text-accent" strokeWidth={1.7} />
                <span>暗房灯箱</span>
              </button>
            )}

            {onOpenAskGarden && (
              <button
                type="button"
                onClick={onOpenAskGarden}
                title="基于你写过的所有随笔与闪念，向过去的自己提问"
                className="liquid-glass-surface liquid-glass-btn group inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] text-muted hover:border-accent/45 hover:text-ink"
              >
                <MessageSquareText
                  className="size-3.5 text-accent transition-transform duration-300 group-hover:scale-105"
                  strokeWidth={1.7}
                />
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
                title="随机漫步：抽一张旧卡片翻开阅读"
                className="liquid-glass-surface liquid-glass-btn group inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] text-muted hover:border-accent/45 hover:text-ink"
              >
                <Shuffle
                  className="size-3.5 text-accent transition-transform duration-300 group-hover:rotate-12"
                  strokeWidth={1.7}
                />
                <span className="hidden sm:inline">随机漫步</span>
              </button>
            )}

            {/* ⌘K 极速搜索按钮 */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="liquid-glass-surface liquid-glass-btn group flex items-center gap-3 rounded-full px-4 py-2 text-[13px] text-muted hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Search className="size-3.5 transition-colors group-hover:text-accent" strokeWidth={1.6} />
              <span className="hidden sm:inline">搜索灵感与文章…</span>
              <span className="sm:hidden">搜索</span>
              <kbd className="hidden sm:inline-flex rounded-md border border-subtle bg-card px-1.5 py-0.5 font-mono text-[10.5px] text-muted">
                ⌘K
              </kbd>
            </button>
          </div>
        </header>

        {/* 9 大英文内容集锦快捷切换条（移动端单行丝滑横滑，桌面端自动折行） */}
        {onFilterChange && (filter === "all" || isContentCollection(filter)) && (
          <div className="mobile-scroll-x -mx-4 mb-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-6 sm:flex-wrap sm:px-0 sm:pb-0">
            <button
              type="button"
              onClick={() => onFilterChange("all")}
              style={filter === "all" ? { background: "var(--clash-gradient)" } : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] transition-colors sm:py-1",
                filter === "all"
                  ? "border-transparent font-semibold text-[#F7F5F0] dark:text-[#0B0A0C]"
                  : "border-subtle bg-card/70 text-muted hover:border-[var(--accent)]/60 hover:text-ink",
              )}
            >
              ALL
            </button>
            {COLLECTIONS.map((col, idx) => {
              const active = filter === col.key;
              const toneVar =
                idx % 3 === 0
                  ? "var(--accent)"
                  : idx % 3 === 1
                    ? "var(--accent-2)"
                    : "var(--accent-3)";
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => onFilterChange(col.key)}
                  title={col.zhHint}
                  style={active ? { background: "var(--clash-gradient)" } : undefined}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.15em] transition-colors sm:py-1",
                    active
                      ? "border-transparent font-semibold text-[#F7F5F0] dark:text-[#0B0A0C]"
                      : "border-subtle bg-card/70 text-muted hover:text-ink",
                  )}
                >
                  <span style={!active ? { color: toneVar } : undefined}>
                    <CollectionIcon collection={col.key} className="size-3" strokeWidth={1.7} />
                  </span>
                  <span>{col.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 每个界面顶部专属高清沉浸式视觉看板卡片（均可在 /admin/profile 单独自定义图与文案） */}
        {(() => {
          const override = profile.section_banners?.[filter];
          const defaults: Record<
            GalleryFilter,
            { badge: string; title: string; subtitle: string; image: string; meta: string }
          > = {
            all: {
              badge: "Nocturne Exhibition · Vol.01",
              title: profile.gallery_banner_title,
              subtitle: profile.gallery_banner_subtitle,
              image: profile.gallery_banner_url,
              meta: `${allEntries.length} Essays & Notes · ${weread.shelf.totalPublic} Books · ${tracks.length} Tracks`,
            },
            essay: {
              badge: "ESSAYS · Longform",
              title: "Live life as an essay written beyond the algorithm.",
              subtitle: "Longform reflections, narrative studies, and unhurried observations.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${entries.length} Essays`,
            },
            thought: {
              badge: "FRAGMENTS · Memos",
              title: "Catching the fleeting sparks before they fade.",
              subtitle: "Aphorisms, midnight memos, and unpolished flashes of clarity.",
              image: profile.gallery_banner_url,
              meta: `${entries.length} Fragments`,
            },
            photo: {
              badge: "FRAMES · 35mm Visual Study",
              title: "Light and shadow pressed onto quiet negatives.",
              subtitle: "35mm frames, urban stillness, and afternoon geometry.",
              image: profile.gallery_banner_url,
              meta: `${entries.length} Frames`,
            },
            media: {
              badge: "MEDIA · Cinema & Reading",
              title: "Seeing our own world reflected in another's story.",
              subtitle: "Curated notes on cinema, literature, and albums that linger.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${entries.length} Reviews`,
            },
            figures: {
              badge: "LUMINAIRES · Portraits & Minds",
              title: "Constellations of minds who widened the human horizon.",
              subtitle: "Dossiers, biographies, and enduring words of thinkers, scientists, and artists.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${entries.length} Profiles`,
            },
            politics: {
              badge: "DISCOURSE · Civic & Political Essays",
              title: "Observing the architecture of public life with quiet rigor.",
              subtitle: "Institutional analysis, geopolitics, and sober civic essays.",
              image: profile.gallery_banner_url,
              meta: `${entries.length} Essays`,
            },
            prompts: {
              badge: "VIBE PROMPTS · AI Coding Vault",
              title: "Distilling taste and engineering intuition into reusable prompts.",
              subtitle: "Battle-tested VibeCoding blueprints, interface aesthetics, and AI workflows.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${entries.length} Prompts`,
            },
            tech: {
              badge: "ENGINEERING · Systems & Code",
              title: "Seeking clean, enduring solutions between code and craft.",
              subtitle: "Full-stack architecture, deep dives, open-source tools, and postmortems.",
              image: profile.gallery_banner_url,
              meta: `${entries.length} Articles`,
            },
            study: {
              badge: "STUDY NOTES · Zettelkasten",
              title: "Crystallizing every discipline studied into lasting intuition.",
              subtitle: "Structured lectures, paper breakdowns, derivations, and evergreen notes.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${entries.length} Notes`,
            },
            music: {
              badge: "VINYL · Private Soundtrack",
              title: "A private record shelf for rainy nights and quiet hours.",
              subtitle: "Vinyl cuts, film scores, and melodies played on endless repeat.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${tracks.length} Tracks`,
            },
            bookshelf: {
              badge: "EX LIBRIS · WeRead Sync",
              title: "Reading is a portable sanctuary carried through the years.",
              subtitle: "Live-synced volumes, highlights, and reading rhythm from WeRead.",
              image: profile.gallery_banner_url,
              meta: `${weread.shelf.totalPublic} Books · ${weread.shelf.finishedCount} Finished`,
            },
            archive: {
              badge: "CHRONICLE · Annual Archive",
              title: "Tracing every footprint along the vertical axis of time.",
              subtitle: "Every essay, fragment, frame, and study ordered by year and month.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${allEntries.length} Published Works`,
            },
            now: {
              badge: "NOW · Living Snapshot",
              title: "What holds my focus, curiosity, and devotion right now.",
              subtitle: "Current focus, daily serendipity, bedside book, and favorite tools.",
              image: profile.gallery_banner_url,
              meta: `${profile.status.label} · ${profile.status.detail}`,
            },
            graph: {
              badge: "CONSTELLATION · Knowledge Graph",
              title: "Weaving scattered notes and tags into a living constellation.",
              subtitle: "Connect ideas with [[Title]] wiki-links and drag nodes to trace hidden threads.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${allEntries.length} Nodes · Interactive Graph`,
            },
            annual: {
              badge: `ANNUAL MONOGRAPH · ${filter === "annual" ? new Date().getFullYear() : ""}`,
              title: "A year measured in words, books, cinema, and quiet light.",
              subtitle: "Your private editorial year-in-review, ready to export as a keepsake print.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: `${allEntries.length} Works · ${weread.shelf.totalPublic} Books · ${tracks.length} Tracks`,
            },
            community: {
              badge: "VISITOR SPACE · Guest Community",
              title: "Your personal profile & independent guest square.",
              subtitle: "Customize your avatar, banner, and bio, and share your own works alongside Marsflier.",
              image: profile.hero_backdrop_url || profile.gallery_banner_url,
              meta: "Independent Guest Works",
            },
          };

          if (filter === "community" || filter === "graph") return null;

          const base = defaults[filter];
          const bannerImage = override?.image_url?.trim() || base.image;
          const bannerTitle = override?.title?.trim() || base.title;
          const bannerSubtitle = override?.subtitle?.trim() || base.subtitle;

          return (
            <motion.div
              key={`banner-${filter}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              onPointerMove={handleGlowPointerMove}
              className="glow-card group relative mb-6 overflow-hidden rounded-[24px] bg-[#0B0B10] shadow-card"
            >
              <GlowBorder variant="inverted" />
              <div className="relative aspect-[21/9] min-h-[200px] w-full overflow-hidden sm:aspect-[24/8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bannerImage}
                  alt={bannerTitle}
                  className="size-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07070A]/92 via-[#07070A]/55 to-transparent" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07070A]/80 via-transparent to-transparent" />
                {/* 双色对撞光学洗色层（亮色月雾墨蓝×柿红橙 与 暗夜三色主题均生效） */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-45 mix-blend-screen"
                  style={{
                    background:
                      "radial-gradient(62% 95% at 10% 90%, var(--accent) 0%, transparent 64%), radial-gradient(60% 90% at 92% 15%, var(--accent-2) 0%, transparent 66%)",
                  }}
                />

                <div className="absolute inset-0 flex flex-col justify-between p-6 text-[#F7F5F0] sm:p-8 md:p-10">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="inline-flex items-center gap-2 rounded-full border bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.26em] text-white/90 backdrop-blur-md"
                      style={{ borderColor: "color-mix(in srgb, var(--accent) 45%, transparent)" }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{
                          background: "var(--accent-2)",
                          boxShadow: "0 0 8px var(--accent-2)",
                        }}
                      />
                      {base.badge}
                    </span>
                    <span
                      className="hidden font-mono text-[10.5px] uppercase tracking-[0.22em] sm:inline"
                      style={{ color: "var(--accent-3)" }}
                    >
                      {base.meta}
                    </span>
                  </div>

                  <div className="max-w-xl">
                    <h3 className="font-serif text-2xl font-bold leading-snug tracking-wide sm:text-3xl md:text-[34px]">
                      {bannerTitle}
                    </h3>
                    <p className="mt-2 hidden max-w-md text-[13.5px] leading-6 text-white/70 sm:block">
                      {bannerSubtitle}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}

        <nav aria-label="花园延伸" className="mb-6 flex flex-wrap gap-3 text-xs text-muted">
          <a href="/photos" className="rounded-full border border-subtle bg-card px-4 py-2">光影摄影展 ↗</a>
          <a href="/journeys" className="rounded-full border border-subtle bg-card px-4 py-2">人生地图 ↗</a>
          <a href="/now" className="rounded-full border border-subtle bg-card px-4 py-2">此刻的我 ↗</a>
        </nav>
        {filter === "all" && (
          <Edition
            entries={entries}
            issueMap={issueMap}
            initialConfig={profile.edition_config}
            isAdmin={isAdmin}
            dropHoverEntry={editionDropHover ? draggingEntry : null}
            externalDropEntry={droppedToEditionEntry}
            onExternalDropHandled={() => setDroppedToEditionEntry(null)}
            open={onSelectEntry}
          />
        )}
        {/* 音乐分面板 / 微信读书书架分面板 / 4 列错位瀑布流 */}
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
                  "flex flex-col items-center justify-center rounded-[22px] border border-dashed border-subtle bg-card/60 px-6 py-16 text-center",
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
                      className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA]"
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
                return (
                  <motion.div
                    key={`col-${colCount}-${colIndex}`}
                    style={isEvenCol && baseColCount >= 4 ? { y: evenY } : undefined}
                    className={cn("flex flex-col", gridGapCls, isEvenCol && (colCount >= 5 ? "sm:mt-3" : "sm:mt-5"))}
                  >
                    {colItems.map((item, rowIndex) => {
                      const isDragging = draggingKey === item.key;
                      return (
                        <motion.div
                          key={item.key}
                          layout="position"
                          transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.78 }}
                          data-card-key={item.key}
                          onPointerDown={(e) => startCardPointerDrag(item.key, e)}
                          onDragStart={(e) => e.preventDefault()}
                          onClickCapture={(e) => {
                            if (justDraggedRef.current) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          className={cn(
                            "group/drag relative select-none cursor-grab rounded-[22px] transition-opacity active:cursor-grabbing [&_img]:pointer-events-none",
                            isDragging && "opacity-25 ring-2 ring-dashed ring-accent/55",
                          )}
                        >
                          {/* 悬停轻现的拖拽把手提示 */}
                          <span
                            aria-hidden
                            className="pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-black/45 px-2 py-0.5 font-mono text-[9.5px] text-white/90 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover/drag:opacity-100"
                          >
                            <GripVertical className="size-3" />
                            <span>拖动</span>
                          </span>
                          <CardFlyIn
                            colIndex={colIndex}
                            rowIndex={rowIndex}
                            colCount={colCount}
                          >
                            {renderCardContent(item)}
                          </CardFlyIn>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* 画廊尾记 */}
        <footer className="mt-24 flex flex-col items-center justify-between gap-4 border-t border-subtle pt-8 text-xs text-muted sm:flex-row">
          <div className="flex items-center gap-3 font-mono tracking-[0.18em]">
            <span>{profile.name}</span>
            <span>·</span>
            <span>INK JOURNAL 2026</span>
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={scrollToTop}
            className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            <ArrowUp className="size-3.5" strokeWidth={1.6} />
            回到扉页
          </motion.button>
        </footer>
      </div>

      <GalleryZoomDial
        galleryRef={galleryRef}
        density={density}
        onChange={handleDensityChange}
        enabled={filter === "all" || isContentCollection(filter)}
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

      {/* 随指针丝滑悬浮的实体拖拽卡片影分身 */}
      {draggingItem && dragGhostPos && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: dragGhostPos.x,
            top: dragGhostPos.y,
            width: dragGhostPos.width,
            transform: trashHover ? "scale(0.84) rotate(-4deg)" : "scale(1.03) rotate(1.8deg)",
          }}
          className="pointer-events-none z-40 rounded-[22px] opacity-95 shadow-[0_28px_60px_-12px_rgba(0,0,0,0.45)] transition-transform duration-150"
        >
          {renderCardContent(draggingItem)}
        </div>
      )}

      {/* 创作者专属：拖拽作品卡片时在屏幕右侧滑出的删除区 */}
      <AnimatePresence>
        {isAdmin && draggingEntry && (
          <motion.div
            initial={{ opacity: 0, x: 48, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, scale: trashHover ? 1.06 : 1 }}
            exit={{ opacity: 0, x: 48, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className={cn(
              "pointer-events-none fixed right-4 top-1/2 z-50 flex w-28 -translate-y-1/2 flex-col items-center justify-center gap-2.5 rounded-[28px] border-2 border-dashed px-3 py-10 text-center shadow-2xl backdrop-blur-2xl transition-colors",
              trashHover
                ? "border-red-500 bg-red-600/90 text-white shadow-[0_0_40px_rgba(239,68,68,0.55)]"
                : "border-red-500/55 bg-card/90 text-red-500",
            )}
          >
            <Trash2
              className={cn("size-7 transition-transform duration-200", trashHover && "scale-125 -rotate-6")}
              strokeWidth={1.8}
            />
            <span className="font-serif text-[13px] font-bold leading-snug">
              {trashHover ? "松手立即删除" : "拖到这里删除"}
            </span>
            <span className="line-clamp-2 font-mono text-[10px] opacity-80">
              {draggingEntry.title}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 删除操作轻量提示 */}
      <AnimatePresence>
        {galleryToast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-accent/40 bg-card/95 px-5 py-2 text-[13px] text-ink shadow-xl backdrop-blur-xl"
          >
            {galleryToast}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
