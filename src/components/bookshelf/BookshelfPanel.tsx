"use client";

import { motion } from "framer-motion";
import { BookMarked, Loader2, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlbumCard,
  BookCard,
  formatWeReadDuration,
} from "@/components/bookshelf/BookCard";
import { BookNotesModal } from "@/components/bookshelf/BookNotesModal";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
import { useColumnCount } from "@/lib/hooks";
import { EASE } from "@/lib/motion";
import type { WeReadMode, WeReadOverview, WeReadShelfAlbum, WeReadShelfBook } from "@/lib/types";
import { cn } from "@/lib/utils";

const MODES: { key: WeReadMode; label: string }[] = [
  { key: "weekly", label: "本周" },
  { key: "monthly", label: "本月" },
  { key: "annually", label: "本年" },
  { key: "overall", label: "总计" },
];

type ShelfFilter = "all" | "reading" | "finished" | "albums";

type ShelfCollageItem =
  | { kind: "ex-libris"; key: string }
  | { kind: "rhythm-card"; key: string }
  | { kind: "book"; key: string; book: WeReadShelfBook; readTimeSeconds?: number }
  | { kind: "album"; key: string; album: WeReadShelfAlbum };

export function BookshelfPanel({ initialData }: { initialData?: WeReadOverview | null }) {
  const colCount = useColumnCount();
  const [mode, setMode] = useState<WeReadMode>(initialData?.mode ?? "monthly");
  const [data, setData] = useState<WeReadOverview | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [shelfFilter, setShelfFilter] = useState<ShelfFilter>("all");
  const [hoveredShelfFilter, setHoveredShelfFilter] = useState<ShelfFilter | null>(null);
  const [hoveredMode, setHoveredMode] = useState<WeReadMode | null>(null);
  const [selectedBook, setSelectedBook] = useState<WeReadShelfBook | null>(null);
  const [bookQuery, setBookQuery] = useState("");
  const skipInitialFetchRef = useRef(Boolean(initialData));

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    let active = true;
    fetch(`/api/weread?mode=${mode}`)
      .then((res) => res.json() as Promise<WeReadOverview>)
      .then((json) => {
        if (active) setData(json);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/weread?mode=${mode}&refresh=1`);
      const json = (await res.json()) as WeReadOverview;
      setData(json);
    } catch {
      /* keep previous data */
    } finally {
      setRefreshing(false);
    }
  }, [mode]);

  // 把 readLongest 里的单书阅读时长映射到 bookId
  const readTimeMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const item of data.stats.readLongest) {
      if (!item.isAlbum) map.set(item.id, item.readTimeSeconds);
    }
    return map;
  }, [data]);

  const columns = useMemo(() => {
    if (!data) return [] as ShelfCollageItem[][];

    const q = bookQuery.trim().toLowerCase();
    const items: ShelfCollageItem[] = [{ kind: "ex-libris", key: "ex-libris" }];

    const books = data.shelf.books.filter((b) => {
      if (shelfFilter === "albums") return false;
      if (shelfFilter === "finished" && b.finishReading !== 1) return false;
      if (shelfFilter === "reading" && b.finishReading === 1) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.category ?? "").toLowerCase().includes(q)
      );
    });

    const albums = data.shelf.albums.filter((a) => {
      if (shelfFilter !== "all" && shelfFilter !== "albums") return false;
      if (!q) return true;
      return a.name.toLowerCase().includes(q) || a.authorName.toLowerCase().includes(q);
    });

    const hasRhythm =
      data.stats.preferCategory.length > 0 || data.stats.preferTime.some((v) => v > 0);

    books.forEach((book, idx) => {
      items.push({
        kind: "book",
        key: `book-${book.bookId}`,
        book,
        readTimeSeconds: readTimeMap.get(book.bookId),
      });
      // 在第 2 本书后优雅穿插一张阅读节律书签卡
      if (idx === 1 && hasRhythm && !q) {
        items.push({ kind: "rhythm-card", key: "rhythm-card" });
      }
    });

    if (books.length < 2 && hasRhythm && !q && shelfFilter !== "albums") {
      items.push({ kind: "rhythm-card", key: "rhythm-card" });
    }

    for (const album of albums) {
      items.push({ kind: "album", key: `album-${album.albumId}`, album });
    }

    const cols: ShelfCollageItem[][] = Array.from({ length: colCount }, () => []);
    items.forEach((item, idx) => {
      cols[idx % colCount].push(item);
    });
    return cols;
  }, [data, bookQuery, shelfFilter, colCount, readTimeMap]);

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[26px] border border-subtle bg-card py-24 text-muted shadow-card">
        <Loader2 className="size-6 animate-spin text-accent" strokeWidth={1.6} />
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.26em]">
          Opening Bookshelf…
        </p>
      </div>
    );
  }

  if (!data || !data.configured) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="flex flex-col items-center justify-center rounded-[26px] border border-subtle bg-card px-6 py-20 text-center shadow-card"
      >
        <div className="grid size-20 place-items-center rounded-[20px] border border-subtle bg-canvas text-accent">
          <BookMarked className="size-9" strokeWidth={1.4} />
        </div>
        <p className="mt-6 font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
          Ex Libris · WeRead
        </p>
        <h3 className="mt-2 font-serif text-2xl font-bold tracking-wide">
          接入你的微信读书书架
        </h3>
        <p className="mt-3 max-w-lg text-[14px] leading-7 text-muted">
          在 <code className="font-mono text-ink">.env.local</code> 中填入{" "}
          <code className="font-mono text-accent">WEREAD_API_KEY=wrk-xxxxxxxx</code>{" "}
          并重启服务，你的微信读书藏书与阅读节律就会以画廊卡片的形式陈列于此。
        </p>
      </motion.div>
    );
  }

  const { shelf, stats } = data;
  const maxHour = Math.max(1, ...stats.preferTime);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-6"
    >
      {/* 极简次级筛选栏（克制单行，不喧宾夺主） */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          onMouseLeave={() => setHoveredShelfFilter(null)}
          className="liquid-glass-surface flex flex-wrap items-center gap-1 rounded-full p-1 text-[12px]"
        >
          {(
            [
              ["all", `全部 (${shelf.books.length})`],
              ["reading", "在读"],
              ["finished", `已读完 (${shelf.finishedCount})`],
              ...(shelf.albums.length > 0
                ? ([["albums", `有声书 (${shelf.albums.length})`]] as const)
                : []),
            ] as const
          ).map(([k, label]) => {
            const lensOn = (hoveredShelfFilter ?? shelfFilter) === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setShelfFilter(k)}
                onMouseEnter={() => setHoveredShelfFilter(k)}
                onFocus={() => setHoveredShelfFilter(k)}
                className={cn(
                  "font-display relative rounded-full px-3 py-1 font-bold tracking-[0.05em] transition-colors",
                  lensOn ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {lensOn && (
                  <motion.span
                    layoutId="shelf-filter-liquid"
                    transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.65 }}
                    className="liquid-glass-lens pointer-events-none absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 size-3.5 text-muted" strokeWidth={1.6} />
            <input
              type="text"
              value={bookQuery}
              onChange={(e) => setBookQuery(e.target.value)}
              placeholder="搜书名或作者…"
              className="w-36 rounded-full border border-subtle bg-card py-1.5 pl-8 pr-3 text-[12px] text-ink placeholder:text-muted/65 focus:border-accent/50 focus:outline-none sm:w-44"
            />
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            title="同步微信读书"
            className="liquid-glass-surface liquid-glass-btn grid size-8 place-items-center rounded-full text-muted hover:border-accent/40 hover:text-ink disabled:opacity-60"
          >
            <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* 4 列错位书架卡片画廊 */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {columns.map((colItems, colIndex) => {
          const isEvenCol = colIndex % 2 === 1 && colCount >= 2;
          return (
            <div
              key={`shelf-col-${colCount}-${colIndex}`}
              className={cn("flex flex-col gap-3.5", isEvenCol && "sm:mt-5")}
            >
              {colItems.map((item, rowIndex) => {
                let cardNode: React.ReactNode;
                if (item.kind === "ex-libris") {
                  cardNode = (
                    <motion.article
                      onPointerMove={handleGlowPointerMove}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="glow-card relative flex aspect-square flex-col justify-between overflow-hidden rounded-[20px] bg-[#1C1917] p-6 text-[#F6F4EF] shadow-card dark:bg-[#F2EFE9] dark:text-[#121110] sm:p-7"
                    >
                      <GlowBorder variant="inverted" />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-accent/20 blur-2xl"
                      />

                      <div className="relative flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.26em] opacity-75">
                          <span className="size-2 rounded-full bg-accent" />
                          Ex Libris
                        </span>
                        <span className="font-mono text-[10.5px] opacity-55">
                          {shelf.totalPublic} 册藏书
                        </span>
                      </div>

                      <div className="relative my-auto py-2">
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-accent">
                          {MODES.find((m) => m.key === mode)?.label}阅读时间
                        </p>
                        <h3 className="mt-1.5 font-serif text-[30px] font-bold leading-tight tracking-wide">
                          {formatWeReadDuration(stats.totalReadTimeSeconds)}
                        </h3>
                        <p className="mt-2.5 text-[13px] leading-6 opacity-75">
                          共读了 <span className="font-mono">{stats.readDays}</span> 天 · 日均{" "}
                          {formatWeReadDuration(stats.dayAverageSeconds)}
                          {stats.preferTimeWord ? ` · ${stats.preferTimeWord}` : ""}
                        </p>
                      </div>

                      {/* 嵌在藏书票底部的液态玻璃周期切换 */}
                      <div
                        onMouseLeave={() => setHoveredMode(null)}
                        className="relative flex items-center justify-between border-t border-current/15 pt-3"
                      >
                        {MODES.map((m) => {
                          const lensOn = (hoveredMode ?? mode) === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => setMode(m.key)}
                              onMouseEnter={() => setHoveredMode(m.key)}
                              onFocus={() => setHoveredMode(m.key)}
                              className={cn(
                                "font-display relative rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.06em] transition-colors",
                                lensOn ? "text-[#171412]" : "opacity-65 hover:opacity-100",
                              )}
                            >
                              {lensOn && (
                                <motion.span
                                  layoutId="shelf-mode-liquid"
                                  transition={{
                                    type: "spring",
                                    stiffness: 380,
                                    damping: 28,
                                    mass: 0.65,
                                  }}
                                  className="pointer-events-none absolute inset-0 rounded-full bg-accent/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(143,122,94,0.34)] backdrop-blur-md"
                                />
                              )}
                              <span className="relative">{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.article>
                  );
                } else if (item.kind === "rhythm-card") {
                  cardNode = (
                    <motion.article
                      onPointerMove={handleGlowPointerMove}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="glow-card relative flex aspect-square flex-col justify-between overflow-hidden rounded-[20px] bg-card p-6 shadow-card sm:p-7"
                    >
                      <GlowBorder />
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-accent">
                          Reading Slip
                        </span>
                        <span className="font-mono text-[10px] text-muted">阅读节律</span>
                      </div>

                      <div className="my-auto space-y-3 py-2">
                        <h4 className="font-serif text-[20px] font-bold leading-snug tracking-wide text-ink">
                          {stats.preferCategoryWord || "偏爱慢慢翻过的页码"}
                        </h4>
                        {stats.preferCategory.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {stats.preferCategory.slice(0, 4).map((cat) => (
                              <span
                                key={cat.title}
                                className="rounded-full border border-subtle bg-canvas px-2.5 py-0.5 font-serif text-[12px] text-muted"
                              >
                                {cat.title} · {cat.readingCount}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {stats.preferTime.length === 24 && (
                        <div className="border-t border-subtle pt-3.5">
                          <div className="grid grid-cols-24 gap-0.5">
                            {stats.preferTime.map((sec, idx) => {
                              const hour = (idx + 6) % 24;
                              const intensity = sec > 0 ? Math.max(0.2, sec / maxHour) : 0.08;
                              return (
                                <div
                                  key={hour}
                                  title={`${String(hour).padStart(2, "0")}:00 · ${formatWeReadDuration(sec)}`}
                                  className="h-3.5 rounded-[2px]"
                                  style={{
                                    backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(intensity * 100)}%, transparent)`,
                                  }}
                                />
                              );
                            })}
                          </div>
                          <div className="mt-1.5 flex justify-between font-mono text-[9.5px] text-muted">
                            <span>晨 06h</span>
                            <span>午 12h</span>
                            <span>暮 18h</span>
                            <span>夜 00h</span>
                          </div>
                        </div>
                      )}
                    </motion.article>
                  );
                } else if (item.kind === "album") {
                  cardNode = <AlbumCard album={item.album} />;
                } else {
                  cardNode = (
                    <BookCard
                      book={item.book}
                      readTimeSeconds={item.readTimeSeconds}
                      onOpenNotes={setSelectedBook}
                    />
                  );
                }

                return (
                  <CardFlyIn
                    key={item.key}
                    colIndex={colIndex}
                    rowIndex={rowIndex}
                    colCount={colCount}
                  >
                    {cardNode}
                  </CardFlyIn>
                );
              })}
            </div>
          );
        })}
      </div>
      <BookNotesModal book={selectedBook} onClose={() => setSelectedBook(null)} />
    </motion.div>
  );
}
