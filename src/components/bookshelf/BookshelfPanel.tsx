"use client";

import { motion } from "framer-motion";
import { BookMarked, KeyRound, Loader2, Lock, LogOut, RefreshCw, Search, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlbumCard,
  BookCard,
  formatWeReadDuration,
} from "@/components/bookshelf/BookCard";
import { BookNotesModal } from "@/components/bookshelf/BookNotesModal";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useColumnCount } from "@/lib/hooks";
import { EASE } from "@/lib/motion";
import type { WeReadMode, WeReadOverview, WeReadShelfAlbum, WeReadShelfBook } from "@/lib/types";
import { cn } from "@/lib/utils";

const GUEST_WEREAD_STORAGE_KEY = "marsflier:guest-weread-key";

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
  const { isAdmin } = useReaderAuth();
  const [shelfOwner, setShelfOwner] = useState<"curator" | "guest">("curator");
  const [guestKey, setGuestKey] = useState("");
  const [guestKeyDraft, setGuestKeyDraft] = useState("");
  const [guestData, setGuestData] = useState<WeReadOverview | null>(null);
  const [guestLoading, setGuestLoading] = useState(false);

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

  // 读取访客本地保存的个人微信读书 API Key（仅存于访客自己浏览器）
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(GUEST_WEREAD_STORAGE_KEY) || "";
        if (saved) {
          setGuestKey(saved);
          setGuestKeyDraft(saved);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // 拉取访客自己的微信读书书架与阅读时长
  useEffect(() => {
    if (shelfOwner !== "guest" || !guestKey) return;
    let active = true;
    const startTimer = window.setTimeout(() => {
      if (active) setGuestLoading(true);
    }, 0);
    fetch(`/api/weread?mode=${mode}`, {
      headers: { "x-guest-weread-key": guestKey },
    })
      .then((res) => res.json() as Promise<WeReadOverview>)
      .then((json) => {
        if (active) setGuestData(json);
      })
      .catch(() => {
        if (active) setGuestData(null);
      })
      .finally(() => {
        if (active) setGuestLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(startTimer);
    };
  }, [shelfOwner, guestKey, mode]);

  const activeData = shelfOwner === "guest" ? guestData : data;
  const canViewReadingTime = shelfOwner === "guest" || isAdmin;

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
      if (shelfOwner === "guest" && guestKey) {
        const res = await fetch(`/api/weread?mode=${mode}&refresh=1`, {
          headers: { "x-guest-weread-key": guestKey },
        });
        const json = (await res.json()) as WeReadOverview;
        setGuestData(json);
      } else {
        const res = await fetch(`/api/weread?mode=${mode}&refresh=1`);
        const json = (await res.json()) as WeReadOverview;
        setData(json);
      }
    } catch {
      /* keep previous data */
    } finally {
      setRefreshing(false);
    }
  }, [mode, shelfOwner, guestKey]);

  // 把 readLongest 里的单书阅读时长映射到 bookId（仅创作者看自己或访客看自己时可见）
  const readTimeMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeData || !canViewReadingTime) return map;
    for (const item of activeData.stats.readLongest) {
      if (!item.isAlbum) map.set(item.id, item.readTimeSeconds);
    }
    return map;
  }, [activeData, canViewReadingTime]);

  const columns = useMemo(() => {
    if (!activeData) return [] as ShelfCollageItem[][];

    const q = bookQuery.trim().toLowerCase();
    const items: ShelfCollageItem[] = [{ kind: "ex-libris", key: "ex-libris" }];

    const books = activeData.shelf.books.filter((b) => {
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

    const albums = activeData.shelf.albums.filter((a) => {
      if (shelfFilter !== "all" && shelfFilter !== "albums") return false;
      if (!q) return true;
      return a.name.toLowerCase().includes(q) || a.authorName.toLowerCase().includes(q);
    });

    const hasRhythm =
      canViewReadingTime &&
      (activeData.stats.preferCategory.length > 0 || activeData.stats.preferTime.some((v) => v > 0));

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
  }, [activeData, canViewReadingTime, bookQuery, shelfFilter, colCount, readTimeMap]);

  const handleConnectGuestWeRead = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guestKeyDraft.trim();
    if (!cleaned) return;
    setGuestKey(cleaned);
    try {
      window.localStorage.setItem(GUEST_WEREAD_STORAGE_KEY, cleaned);
    } catch {
      /* ignore */
    }
  };

  const handleDisconnectGuestWeRead = () => {
    setGuestKey("");
    setGuestKeyDraft("");
    setGuestData(null);
    try {
      window.localStorage.removeItem(GUEST_WEREAD_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  const switcherHeader = (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
      <div className="inline-flex rounded-full border border-subtle bg-card p-1">
        <button
          type="button"
          onClick={() => setShelfOwner("curator")}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all",
            shelfOwner === "curator"
              ? "bg-ink text-canvas shadow-sm"
              : "text-muted hover:text-ink",
          )}
        >
          <BookMarked className="size-3.5" />
          <span>馆主藏书</span>
          <span className="font-mono text-[10px] opacity-75">EX LIBRIS</span>
        </button>
        <button
          type="button"
          onClick={() => setShelfOwner("guest")}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all",
            shelfOwner === "guest"
              ? "bg-ink text-canvas shadow-sm"
              : "text-muted hover:text-ink",
          )}
        >
          <UserRound className="size-3.5" />
          <span>我的微信读书</span>
          <span className="font-mono text-[10px] opacity-75">MY WEREAD</span>
        </button>
      </div>

      {shelfOwner === "guest" && guestKey && (
        <button
          type="button"
          onClick={handleDisconnectGuestWeRead}
          className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12px] text-muted hover:border-red-500/40 hover:text-red-500"
        >
          <LogOut className="size-3.5" />
          <span>断开我的微信读书 API</span>
        </button>
      )}
    </div>
  );

  if (shelfOwner === "guest" && !guestKey) {
    return (
      <div className="space-y-6">
        {switcherHeader}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="mx-auto max-w-xl rounded-[26px] border border-subtle bg-card p-7 text-center shadow-card sm:p-9"
        >
          <div className="mx-auto grid size-16 place-items-center rounded-[18px] border border-accent/35 bg-accent/10 text-accent">
            <KeyRound className="size-7" strokeWidth={1.5} />
          </div>
          <p className="mt-5 font-mono text-[10.5px] uppercase tracking-[0.28em] text-accent">
            MY WEREAD · 私人书架接入
          </p>
          <h3 className="mt-2 font-serif text-2xl font-bold text-ink">
            登录你自己的微信读书 API
          </h3>
          <p className="mt-2.5 text-[13.5px] leading-6 text-muted">
            填入你自己的微信读书 Agent API Key（<code className="font-mono text-ink">wrk-...</code>），即可在这里浏览你自己的书架、阅读时长与读书节律。Key 仅保存在你当前浏览器本地，不会上传或分享给任何人。
          </p>

          <form onSubmit={handleConnectGuestWeRead} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="password"
              required
              value={guestKeyDraft}
              onChange={(e) => setGuestKeyDraft(e.target.value)}
              placeholder="粘贴你的 WEREAD_API_KEY (wrk-...)"
              className="flex-1 rounded-full border border-subtle bg-canvas px-4 py-2.5 font-mono text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-6 py-2.5 text-[13px] font-medium text-canvas hover:bg-accent hover:text-[#171412]"
            >
              <span>连接我的书架</span>
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  if ((shelfOwner === "guest" && guestLoading) || (shelfOwner === "curator" && loading && !data)) {
    return (
      <div className="space-y-6">
        {switcherHeader}
        <div className="flex flex-col items-center justify-center rounded-[26px] border border-subtle bg-card py-24 text-muted shadow-card">
          <Loader2 className="size-6 animate-spin text-accent" strokeWidth={1.6} />
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.26em]">
            Opening Bookshelf…
          </p>
        </div>
      </div>
    );
  }

  if (!activeData || !activeData.configured) {
    return (
      <div className="space-y-6">
        {switcherHeader}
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
            {shelfOwner === "guest" ? "微信读书 API 连接失败，请检查 Key" : "接入你的微信读书书架"}
          </h3>
        </motion.div>
      </div>
    );
  }

  const { shelf, stats } = activeData;
  const maxHour = Math.max(1, ...stats.preferTime);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-6"
    >
      {switcherHeader}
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

                      {canViewReadingTime ? (
                        <>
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
                        </>
                      ) : (
                        <>
                          <div className="relative my-auto py-2">
                            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                              <Lock className="size-3" />
                              <span>PRIVATE READING TIME</span>
                            </p>
                            <h3 className="mt-2 font-serif text-[24px] font-bold leading-snug tracking-wide">
                              馆主公开藏书室
                            </h3>
                            <p className="mt-2 text-[12.5px] leading-6 opacity-75">
                              馆主个人阅读时长与节律仅创作者本人可见。你可以切换到「我的微信读书」接入你自己的书架。
                            </p>
                          </div>

                          <div className="relative border-t border-current/15 pt-3">
                            <button
                              type="button"
                              onClick={() => setShelfOwner("guest")}
                              className="inline-flex items-center gap-1.5 rounded-full bg-accent/90 px-3.5 py-1.5 text-[11.5px] font-medium text-[#171412] transition-opacity hover:opacity-90"
                            >
                              <KeyRound className="size-3" />
                              <span>登录我的微信读书 API</span>
                            </button>
                          </div>
                        </>
                      )}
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
