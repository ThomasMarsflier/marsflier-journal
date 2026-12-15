"use client";
/* eslint-disable @next/next/no-img-element -- Uses existing same-origin image proxy. */

import { SeasonalToggle } from "@/components/common/SeasonalAtmosphere";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Disc3,
  Globe,
  Layers,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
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
  { name: "时间轴归档", url: "/archive", note: "按年月回望所有已发布的作品与片段。" },
];

export function NowAndLinksView({
  profile,
  recentBook,
  featuredTrack,
  recentPhoto,
}: {
  recentPhoto?: Entry;
  profile: Profile;
  recentBook: WeReadShelfBook | null;
  featuredTrack: FavoriteTrack | null;
}) {
  const nowItems = profile.now_items && profile.now_items.length > 0 ? profile.now_items : DEFAULT_NOW_ITEMS;
  const usesItems = profile.uses_items && profile.uses_items.length > 0 ? profile.uses_items : DEFAULT_USES;
  const friendLinks =
    profile.friend_links && profile.friend_links.length > 0 ? profile.friend_links : DEFAULT_LINKS;

  return (
    <div className="mx-auto min-h-dvh max-w-[1040px] px-6 pb-28 pt-10 sm:px-10 sm:pt-14">
      {/* 顶栏 */}
      <nav className="mb-10 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] text-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.7} />
          <span>返回 Library</span>
        </Link>

        <Link
          href="/archive"
          className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] text-muted hover:text-accent"
        >
          <Calendar className="size-3.5 text-accent" strokeWidth={1.7} />
          <span>时间轴归档</span>
        </Link>
      </nav>

      <div className="mb-8 flex flex-wrap items-center gap-4"><Link href="/journeys" className="text-xs text-accent">人生地图 ↗</Link><Link href="/photos" className="text-xs text-accent">摄影展 ↗</Link><SeasonalToggle/>{profile.now_updated_at&&<time className="text-xs text-muted" dateTime={profile.now_updated_at}>资料更新于 {profile.now_updated_at.slice(0,10)}</time>}</div>
      {recentPhoto&&"cover_url" in recentPhoto&&recentPhoto.cover_url&&<Link href={`/entry/${encodeURIComponent(recentPhoto.slug)}`} className="mb-10 block overflow-hidden rounded-3xl border border-subtle bg-card"><img src={recentPhoto.cover_url} alt={recentPhoto.title} className="max-h-[440px] w-full object-cover"/><div className="p-5"><p className="font-mono text-xs text-accent">最近留下的影像 · {recentPhoto.created_at.slice(0,10)}</p><h2 className="mt-2 font-serif text-2xl">{recentPhoto.title}</h2></div></Link>}
      {/* 页面题头 */}
      <header className="mb-12 border-b border-subtle pb-7">
        <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.28em] text-accent">
          <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
          <span>
            Now Page · {profile.status.label} · {profile.status.detail}
          </span>
        </div>
        <h1 className="mt-2.5 font-serif text-3xl font-bold tracking-wide sm:text-5xl">
          此时此刻<span className="text-accent">.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-7 text-muted">
          受 Derek Sivers 的 /now 运动启发——这里记录我最近正在关注的事、手边正在读的书、单曲循环的旋律，以及常用工具与值得拜访的独立角落。
        </p>
      </header>

      {/* 1. 此时此刻 · Live Snapshot */}
      <section aria-label="此时此刻" className="mb-14">
        <div className="mb-5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-muted">
          <Sparkles className="size-3.5 text-accent" strokeWidth={1.7} />
          <span>01 · Right Now · 近期专注</span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {nowItems.map((item, idx) => (
            <motion.article
              key={`${item.title}-${idx}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE }}
              onPointerMove={handleGlowPointerMove}
              className="glow-card relative flex flex-col justify-between overflow-hidden rounded-[22px] bg-card p-6 shadow-card"
            >
              <GlowBorder />
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                  0{idx + 1}
                </span>
                <h2 className="mt-2 font-serif text-[19px] font-bold leading-snug text-ink">
                  {item.title}
                </h2>
                <p className="mt-2.5 text-[13.5px] leading-7 text-muted">{item.detail}</p>
              </div>
            </motion.article>
          ))}
        </div>

        {/* 实时联动：最近在读（微信读书）+ 最近循环（Apple Music） */}
        {(recentBook || featuredTrack) && (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {recentBook && (
              <a
                href={recentBook.readerLink || recentBook.deepLink || "#"}
                target={recentBook.readerLink ? "_blank" : undefined}
                rel="noreferrer"
                onPointerMove={handleGlowPointerMove}
                className="glow-card group relative flex items-center gap-4 overflow-hidden rounded-[22px] bg-card p-4 shadow-card transition-transform duration-300 hover:-translate-y-0.5"
              >
                <GlowBorder />
                <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-[10px] border border-subtle bg-canvas">
                  
                  <img
                    src={recentBook.cover}
                    alt={recentBook.title}
                    className="size-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                    <BookOpen className="size-3" strokeWidth={1.7} />
                    Currently Reading · 微信读书
                  </p>
                  <h3 className="mt-1 truncate font-serif text-[17px] font-bold text-ink group-hover:text-accent transition-colors">
                    {recentBook.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[12.5px] text-muted">{recentBook.author}</p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted group-hover:text-accent" />
              </a>
            )}

            {featuredTrack && (
              <a
                href={featuredTrack.external_url || "/"}
                target={featuredTrack.external_url?.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                onPointerMove={handleGlowPointerMove}
                className="glow-card group relative flex items-center gap-4 overflow-hidden rounded-[22px] bg-card p-4 shadow-card transition-transform duration-300 hover:-translate-y-0.5"
              >
                <GlowBorder />
                <div className="size-16 shrink-0 overflow-hidden rounded-[12px] border border-subtle bg-canvas">
                  {featuredTrack.cover_url ? (
                    
                    <img
                      src={featuredTrack.cover_url}
                      alt={featuredTrack.title}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-accent">
                      <Disc3 className="size-6" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                    <Disc3 className="size-3" strokeWidth={1.7} />
                    On Repeat · 私藏循环
                  </p>
                  <h3 className="mt-1 truncate font-serif text-[17px] font-bold text-ink group-hover:text-accent transition-colors">
                    {featuredTrack.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[12.5px] text-muted">
                    {featuredTrack.artist}
                    {featuredTrack.album ? ` · ${featuredTrack.album}` : ""}
                  </p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted group-hover:text-accent" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* 2. 常用工具 · Uses */}
      <section aria-label="常用工具" className="mb-14">
        <div className="mb-5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-muted">
          <Layers className="size-3.5 text-accent" strokeWidth={1.7} />
          <span>02 · Uses · 常用工具与创作器物</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {usesItems.map((tool, idx) => (
            <div
              key={`${tool.name}-${idx}`}
              onPointerMove={handleGlowPointerMove}
              className="glow-card relative overflow-hidden rounded-[20px] bg-card p-5 shadow-card"
            >
              <GlowBorder />
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-[17px] font-bold text-ink">{tool.name}</h3>
                <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] text-accent">
                  {tool.category}
                </span>
              </div>
              <p className="mt-2 text-[13px] leading-6 text-muted">{tool.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 友链 · Friends & Links */}
      <section aria-label="友链">
        <div className="mb-5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-muted">
          <Globe className="size-3.5 text-accent" strokeWidth={1.7} />
          <span>03 · Links · 友链与数字邻居</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {friendLinks.map((link, idx) => {
            const isExternal = link.url.startsWith("http");
            return (
              <a
                key={`${link.name}-${idx}`}
                href={link.url}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noreferrer" : undefined}
                onPointerMove={handleGlowPointerMove}
                className="glow-card group relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-card p-5 shadow-card transition-transform duration-300 hover:-translate-y-0.5"
              >
                <GlowBorder />
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-serif text-[16.5px] font-bold text-ink transition-colors group-hover:text-accent">
                    {link.name}
                  </h3>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-muted transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    strokeWidth={1.7}
                  />
                </div>
                {link.note && (
                  <p className="mt-2 line-clamp-2 text-[12.5px] leading-6 text-muted">
                    {link.note}
                  </p>
                )}
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
