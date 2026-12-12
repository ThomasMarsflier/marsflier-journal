"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Globe, Layers, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { BookCard } from "@/components/bookshelf/BookCard";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { CardFlyIn } from "@/components/gallery/CardFlyIn";
import { MusicTrackCard } from "@/components/music/MusicTrackCard";
import { DailyQuoteCard } from "@/components/now/DailyQuoteCard";
import { useColumnCount } from "@/lib/hooks";
import { EASE } from "@/lib/motion";
import type {
  Entry,
  FavoriteTrack,
  FriendLink,
  NowItem,
  Profile,
  UseToolItem,
  WeReadShelfBook,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const DEFAULT_NOW_ITEMS: NowItem[] = [
  {
    title: "长期写作与数字花园",
    detail: "持续打磨 Marsflier 这座不受算法左右的个人展厅，把长文、胶片与书影音慢慢沉淀下来。",
  },
  {
    title: "深度阅读与叙事拆解",
    detail: "比起刷短视频，更愿意每天留出安静的一小时，慢慢啃完一本好书并留下笔记。",
  },
  {
    title: "用 AI 探索独立创造",
    detail: "把 AI 当作顺手的创作搭档，实践零门槛打造高审美个人软件与数字作品。",
  },
];

const DEFAULT_USES: UseToolItem[] = [
  { name: "Antigravity", category: "AI 工程", note: "主力 AI 编程搭档，从零对话构建整座数字花园。" },
  { name: "Next.js + Supabase", category: "全栈底座", note: "极简可靠的前后端与实时数据库组合。" },
  { name: "微信读书", category: "深度阅读", note: "随时划线记笔记，并同步展示到站内数字书架。" },
  { name: "Apple Music", category: "私藏声音", note: "深夜写作与独处时的背景原声与黑胶收藏源。" },
];

const DEFAULT_LINKS: FriendLink[] = [
  { name: "Marsflier RSS", url: "/feed.xml", note: "使用任意 RSS 阅读器订阅本站全部随笔。" },
  { name: "独立时间轴页", url: "/archive", note: "适合外部直接分享的独立年度归档链接。" },
];

type NowCardItem =
  | { kind: "status"; key: string }
  | { kind: "daily"; key: string }
  | { kind: "now"; key: string; index: number; item: NowItem }
  | { kind: "book"; key: string; book: WeReadShelfBook }
  | { kind: "track"; key: string; track: FavoriteTrack }
  | { kind: "use"; key: string; item: UseToolItem }
  | { kind: "link"; key: string; item: FriendLink };

/**
 * 画廊原生「此时此刻 & 工具 / 友链」4 列错位卡片墙（0ms 瞬切）
 */
export function NowPanel({
  profile,
  entries,
  recentBook,
  featuredTrack,
  playingTrackId,
  isTrackPlaying,
  onSelectTrack,
}: {
  profile: Profile;
  entries: Entry[];
  recentBook: WeReadShelfBook | null;
  featuredTrack: FavoriteTrack | null;
  playingTrackId: string | null;
  isTrackPlaying: boolean;
  onSelectTrack: (track: FavoriteTrack) => void;
}) {
  const colCount = useColumnCount();

  const nowItems =
    profile.now_items && profile.now_items.length > 0 ? profile.now_items : DEFAULT_NOW_ITEMS;
  const usesItems =
    profile.uses_items && profile.uses_items.length > 0 ? profile.uses_items : DEFAULT_USES;
  const friendLinks =
    profile.friend_links && profile.friend_links.length > 0 ? profile.friend_links : DEFAULT_LINKS;

  const columns = useMemo(() => {
    const items: NowCardItem[] = [
      { kind: "status", key: "now-status-hero" },
      { kind: "daily", key: "now-daily-quote" },
    ];

    nowItems.forEach((item, idx) => {
      items.push({ kind: "now", key: `now-${idx}`, index: idx, item });
    });

    if (recentBook) {
      items.push({ kind: "book", key: `now-book-${recentBook.bookId}`, book: recentBook });
    }
    if (featuredTrack) {
      items.push({ kind: "track", key: `now-track-${featuredTrack.id}`, track: featuredTrack });
    }

    usesItems.forEach((item, idx) => {
      items.push({ kind: "use", key: `use-${idx}`, item });
    });

    friendLinks.forEach((item, idx) => {
      items.push({ kind: "link", key: `link-${idx}`, item });
    });

    const cols: NowCardItem[][] = Array.from({ length: colCount }, () => []);
    items.forEach((item, index) => {
      cols[index % colCount].push(item);
    });
    return cols;
  }, [colCount, nowItems, recentBook, featuredTrack, usesItems, friendLinks]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      {columns.map((colItems, colIndex) => {
        const isEvenCol = colIndex % 2 === 1 && colCount >= 2;
        return (
          <div
            key={`now-col-${colCount}-${colIndex}`}
            className={cn("flex flex-col gap-3.5", isEvenCol && "sm:mt-5")}
          >
            {colItems.map((item, rowIndex) => {
              let cardNode: React.ReactNode = null;

              if (item.kind === "status") {
                cardNode = (
                  <motion.article
                    onPointerMove={handleGlowPointerMove}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="glow-card relative flex aspect-square flex-col justify-between overflow-hidden rounded-[20px] bg-[#1C1917] p-6 text-[#F6F4EF] shadow-card dark:bg-[#F2EFE9] dark:text-[#121110]"
                  >
                    <GlowBorder variant="inverted" />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-accent/25 blur-2xl"
                    />
                    <div className="relative flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] opacity-75">
                      <span className="inline-flex items-center gap-2">
                        <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                        Right Now
                      </span>
                      <span>{profile.location || "Earth"}</span>
                    </div>

                    <div className="relative my-auto py-2">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                        {profile.status.label}
                      </p>
                      <h3 className="mt-1.5 font-serif text-2xl font-bold leading-snug tracking-wide">
                        {profile.status.detail}
                      </h3>
                      <p className="mt-2.5 text-[12.5px] leading-6 opacity-72">
                        记录这段时间正在做的事、手边的书、单曲循环的旋律，以及常用器物与数字邻居。
                      </p>
                    </div>

                    <div className="relative border-t border-current/15 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] opacity-60">
                      /now · Living Snapshot
                    </div>
                  </motion.article>
                );
              } else if (item.kind === "daily") {
                cardNode = <DailyQuoteCard entries={entries} authorName={profile.name} />;
              } else if (item.kind === "now") {
                cardNode = (
                  <motion.article
                    onPointerMove={handleGlowPointerMove}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="glow-card relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-card p-6 shadow-card"
                  >
                    <GlowBorder />
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="size-3" strokeWidth={1.7} />
                        Focus 0{item.index + 1}
                      </span>
                      <span className="text-muted">NOW</span>
                    </div>
                    <h3 className="mt-4 font-serif text-[18px] font-bold leading-snug text-ink">
                      {item.item.title}
                    </h3>
                    <p className="mt-2.5 text-[13px] leading-7 text-muted">{item.item.detail}</p>
                  </motion.article>
                );
              } else if (item.kind === "book") {
                cardNode = <BookCard book={item.book} showSourceBadge />;
              } else if (item.kind === "track") {
                cardNode = (
                  <MusicTrackCard
                    track={item.track}
                    isCurrent={playingTrackId === item.track.id}
                    isPlaying={isTrackPlaying}
                    onSelect={onSelectTrack}
                  />
                );
              } else if (item.kind === "use") {
                cardNode = (
                  <motion.article
                    onPointerMove={handleGlowPointerMove}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="glow-card relative overflow-hidden rounded-[20px] bg-card p-5 shadow-card"
                  >
                    <GlowBorder />
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                        <Layers className="size-3 text-accent" strokeWidth={1.7} />
                        Uses
                      </span>
                      <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] text-accent">
                        {item.item.category}
                      </span>
                    </div>
                    <h3 className="mt-3 font-serif text-[17px] font-bold text-ink">
                      {item.item.name}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-6 text-muted">{item.item.note}</p>
                  </motion.article>
                );
              } else if (item.kind === "link") {
                const isExternal = item.item.url.startsWith("http");
                cardNode = (
                  <motion.a
                    href={item.item.url}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noreferrer" : undefined}
                    onPointerMove={handleGlowPointerMove}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="glow-card group relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-card p-5 shadow-card"
                  >
                    <GlowBorder />
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                        <Globe className="size-3 text-accent" strokeWidth={1.7} />
                        Link
                      </span>
                      <ArrowUpRight
                        className="size-4 text-muted transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                        strokeWidth={1.7}
                      />
                    </div>
                    <h3 className="mt-3 font-serif text-[16.5px] font-bold text-ink transition-colors group-hover:text-accent">
                      {item.item.name}
                    </h3>
                    {item.item.note && (
                      <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-6 text-muted">
                        {item.item.note}
                      </p>
                    )}
                  </motion.a>
                );
              }

              if (!cardNode) return null;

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
    </motion.div>
  );
}
