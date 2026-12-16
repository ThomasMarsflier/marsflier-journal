"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  PenLine,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useSensory } from "@/components/providers/SensoryProvider";
import { EASE } from "@/lib/motion";
import type { DailyLuminaireItem, Entry, GalleryFilter, Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BroadsheetFrontPageProps {
  profile: Profile;
  entries?: Entry[];
  stats: { label: string; value: number }[];
  rightHeaderSlot?: ReactNode;
  bottomLeftSlot?: ReactNode;
  onScrollToPortal: () => void;
  onEnterCommunity: () => void;
  onJumpSection?: (filter: GalleryFilter) => void;
  onSelectEntry?: (entry: Entry) => void;
}

const SECTION_LINKS: { key: GalleryFilter; en: string; zh: string }[] = [
  { key: "all", en: "ALL", zh: "全刊" },
  { key: "essay", en: "ESSAYS", zh: "随笔" },
  { key: "thought", en: "FRAGMENTS", zh: "闪念" },
  { key: "photo", en: "FRAMES", zh: "胶片" },
  { key: "bookshelf", en: "EX LIBRIS", zh: "藏书" },
  { key: "music", en: "VINYL", zh: "黑胶" },
  { key: "archive", en: "CHRONICLE", zh: "编年" },
  { key: "graph", en: "GRAPH", zh: "星图" },
  { key: "community", en: "GUESTS", zh: "访客" },
];

function hasChineseChars(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

function getDailySeedIndex(length: number): number {
  if (length <= 1) return 0;
  const now = new Date();
  const dayKey = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  return dayKey % length;
}

function formatBroadsheetDate(): string {
  const now = new Date();
  const weekdays = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];
  const wd = weekdays[now.getDay()];
  const mon = months[now.getMonth()];
  const day = String(now.getDate()).padStart(2, "0");
  return `${wd}, ${mon} ${day}, ${now.getFullYear()}`;
}

export function BroadsheetFrontPage({
  profile,
  entries = [],
  stats,
  rightHeaderSlot,
  bottomLeftSlot,
  onScrollToPortal,
  onEnterCommunity,
  onJumpSection,
  onSelectEntry,
}: BroadsheetFrontPageProps) {
  const { isAdmin } = useReaderAuth();
  const { playSound } = useSensory();

  const luminaires = useMemo<DailyLuminaireItem[]>(
    () =>
      (profile.daily_luminaires ?? []).filter(
        (item) => Boolean(item.name?.trim() && item.photo_url?.trim()),
      ),
    [profile.daily_luminaires],
  );

  const entriesBySlug = useMemo(
    () => new Map(entries.map((e) => [e.slug, e])),
    [entries],
  );

  // 精选头版主文（优先第一篇随笔，其次任意最新作品）
  const leadEntry = useMemo(
    () => entries.find((e) => e.type === "essay") ?? entries[0] ?? null,
    [entries],
  );

  const secondaryEntries = useMemo(
    () =>
      entries
        .filter((e) => e.id !== leadEntry?.id && (e.type === "essay" || e.type === "thought"))
        .slice(0, 2),
    [entries, leadEntry],
  );

  // Next.js 16 cacheComponents 兼容：在客户端挂载后计算当日日期与人物索引
  const [dateLine, setDateLine] = useState("EDITION · 2026");
  const [baseIdx, setBaseIdx] = useState(0);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDateLine(formatBroadsheetDate());
      setBaseIdx(getDailySeedIndex(luminaires.length));
    }, 0);
    return () => window.clearTimeout(id);
  }, [luminaires.length]);

  const activeIndex =
    luminaires.length > 0
      ? ((baseIdx + offset) % luminaires.length + luminaires.length) % luminaires.length
      : 0;
  const currentLuminaire = luminaires[activeIndex] ?? null;
  const linkedLuminaireEntry = currentLuminaire?.link_slug
    ? entriesBySlug.get(currentLuminaire.link_slug)
    : undefined;

  const totalWorks = useMemo(
    () => stats.reduce((sum, item) => sum + item.value, 0),
    [stats],
  );

  const rawHeading = profile.daily_figure_heading?.trim();
  const luminaireHeading =
    !rawHeading || rawHeading === "Daily Luminaire." ? "每日人物" : rawHeading;

  const stepLuminaire = (delta: number) => {
    playSound("click");
    setOffset((o) => o + delta);
  };

  return (
    <section
      id="colophon"
      aria-label="报刊头版"
      className="relative flex min-h-[calc(100svh-1.25rem)] flex-col justify-between bg-canvas text-ink"
    >
      {/* 1. 顶部刊头工具带：刊期、日期、城市状态 + 访客通行证与主题切换 */}
      <header className="px-4 pt-4 sm:px-8 sm:pt-5 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            <span className="text-ink">VOL. I · NO. {String(Math.max(1, totalWorks)).padStart(3, "0")}</span>
            <span aria-hidden className="opacity-40">/</span>
            <span>{dateLine}</span>
            {profile.status?.label && (
              <>
                <span aria-hidden className="hidden opacity-40 sm:inline">/</span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <span className="size-1.5 rounded-full bg-accent" />
                  <span>{profile.status.label}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {rightHeaderSlot}
          </div>
        </div>

        {/* 2. 经典报刊报头（Masthead + 左右报耳） */}
        <div className="broadsheet-double-rule grid grid-cols-1 items-center gap-4 py-5 text-center md:grid-cols-[1fr_auto_1fr] md:py-6">
          {/* 左报耳：馆藏统计 */}
          <div className="hidden text-left md:block">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.26em] text-muted">
              ARCHIVE LEDGER
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              {stats.slice(0, 3).map((s) => (
                <span key={s.label} className="font-mono text-[11px] text-ink/85">
                  <strong className="font-semibold text-ink">{s.value}</strong>{" "}
                  <span className="text-muted">{s.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* 居中报头主字标 */}
          <div className="flex flex-col items-center">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.34em] text-muted">
              PERSONAL BROADSHEET · DIGITAL GARDEN
            </p>
            <h1 className="mt-1 flex items-baseline justify-center gap-2">
              <span
                style={{
                  fontFamily:
                    'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
                }}
                className="font-script text-[clamp(2.8rem,6.4vw,4.9rem)] leading-[0.95] tracking-[0.02em] text-ink"
              >
                {profile.name}
              </span>
              <span className="font-serif text-[clamp(1.6rem,3vw,2.6rem)] font-bold text-accent">
                .
              </span>
            </h1>
          </div>

          {/* 右报耳：访客广场快捷入口 */}
          <div className="hidden text-right md:block">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.26em] text-muted">
              READER EDITION
            </p>
            <button
              type="button"
              onClick={() => {
                playSound("click");
                onEnterCommunity();
              }}
              className="mt-1.5 inline-flex items-center gap-1 font-serif text-[12.5px] font-medium text-ink underline decoration-subtle underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
            >
              <span>访客创作广场与留言簿</span>
              <ArrowUpRight className="size-3.5" />
            </button>
          </div>
        </div>

        {/* 3. 报刊版面索引条 */}
        <nav
          aria-label="头版版面导航"
          className="mobile-scroll-x flex items-center justify-start gap-1 overflow-x-auto border-b border-subtle py-2.5 md:justify-center md:gap-2"
        >
          {SECTION_LINKS.map((sec, idx) => (
            <div key={sec.key} className="flex shrink-0 items-center">
              {idx > 0 && (
                <span aria-hidden className="mr-1 text-[10px] text-muted/40 md:mr-2">
                  ·
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  if (onJumpSection) {
                    onJumpSection(sec.key);
                  } else {
                    onScrollToPortal();
                  }
                }}
                className="group inline-flex items-baseline gap-1.5 rounded-sm px-2 py-1 text-left transition-colors hover:bg-ink hover:text-canvas"
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  {sec.en}
                </span>
                <span className="font-serif text-[11px] opacity-65 group-hover:opacity-90">
                  {sec.zh}
                </span>
              </button>
            </div>
          ))}
        </nav>
      </header>

      {/* 4. 头版主体双栏网格：左侧主头条与社论 + 右侧苹果纪念/报刊肖像风「每日人物」 */}
      <div className="mx-auto grid w-full flex-1 grid-cols-1 gap-8 px-4 py-7 sm:px-8 sm:py-9 md:px-10 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--border-subtle)]">
        {/* 左栏（7 列）：头版主标题 + 社论导语 + 头条文章 */}
        <div className="flex flex-col justify-between lg:col-span-7 lg:pr-9">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.26em] text-muted">
              <span>PAGE A1 · LEAD EDITORIAL</span>
              <span className="hidden sm:inline">SLOW READING &amp; ARCHIVE</span>
            </div>

            <h2 className="mt-3 font-serif text-[clamp(1.85rem,3.6vw,3.15rem)] font-bold leading-[1.24] tracking-[0.015em] text-ink [text-wrap:balance]">
              {profile.slogan}
            </h2>

            {/* 社论导语 + 编者按 */}
            <div className="mt-5 grid grid-cols-1 gap-6 border-t border-subtle pt-5 sm:grid-cols-12">
              <div className="space-y-3 sm:col-span-7">
                {(profile.bio.length > 0
                  ? profile.bio
                  : ["在安静的文字、光影与旋律里，记录不必迎合算法的慢生活。"]
                ).map((line, i) => (
                  <p
                    key={i}
                    className={cn(
                      "font-serif text-[15px] leading-[1.9] text-ink/85",
                      i === 0 &&
                        "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-serif first-letter:text-[2.6rem] first-letter:font-bold first-letter:leading-[0.85] first-letter:text-ink",
                    )}
                  >
                    {line}
                  </p>
                ))}
              </div>

              {/* 头版插图与头条导读 */}
              <div className="flex flex-col justify-between gap-4 sm:col-span-5 sm:border-l sm:border-subtle sm:pl-5">
                {leadEntry ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      playSound("click");
                      onSelectEntry?.(leadEntry);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        playSound("click");
                        onSelectEntry?.(leadEntry);
                      }
                    }}
                    className="group cursor-pointer"
                  >
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-accent">
                      FEATURED DISPATCH
                    </p>
                    <h3 className="mt-1.5 font-serif text-[17px] font-bold leading-snug text-ink transition-colors group-hover:text-accent">
                      {leadEntry.title}
                    </h3>
                    {leadEntry.excerpt && (
                      <p className="mt-2 line-clamp-3 font-serif text-[13px] leading-[1.75] text-muted">
                        {leadEntry.excerpt}
                      </p>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink underline decoration-subtle underline-offset-4 transition-colors group-hover:text-accent group-hover:decoration-accent">
                      <span>READ DISPATCH</span>
                      <ArrowUpRight className="size-3" />
                    </span>
                  </div>
                ) : (
                  <div className="group relative overflow-hidden border border-subtle bg-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/orbit-head.webp"
                      alt={`${profile.name} 报刊版画`}
                      className="print-reveal-img aspect-[4/3] w-full object-cover"
                    />
                    <p className="border-t border-subtle px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
                      FIG. 01 · ARCHIVAL STUDY
                    </p>
                  </div>
                )}

                {/* 简讯栏：展示 2 篇次头条 */}
                {secondaryEntries.length > 0 && (
                  <div className="border-t border-subtle pt-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
                      IN BRIEF
                    </p>
                    <ul className="mt-2 space-y-2">
                      {secondaryEntries.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              playSound("click");
                              onSelectEntry?.(item);
                            }}
                            className="group flex w-full items-baseline justify-between gap-2 text-left"
                          >
                            <span className="line-clamp-1 font-serif text-[13px] font-medium text-ink/85 transition-colors group-hover:text-accent">
                              {item.title}
                            </span>
                            <ArrowUpRight className="size-3 shrink-0 text-muted opacity-50 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent group-hover:opacity-100" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 底部行动与订阅条 */}
          <div className="mt-7 flex flex-col gap-4 border-t border-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  onScrollToPortal();
                }}
                className="inline-flex items-center gap-2 border border-ink bg-ink px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-canvas transition-colors hover:bg-transparent hover:text-ink"
              >
                <span>展开全部版面</span>
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  onJumpSection?.("graph");
                }}
                className="inline-flex items-center gap-1.5 border border-subtle bg-transparent px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink transition-colors hover:border-ink"
              >
                <span>知识星图</span>
                <ArrowUpRight className="size-3.5" />
              </button>
            </div>

            {bottomLeftSlot && <div className="shrink-0">{bottomLeftSlot}</div>}
          </div>
        </div>

        {/* 右栏（5 列）：苹果官网纪念 / 经典报刊肖像专栏风格「每日人物」 */}
        <aside
          aria-label="每日人物专栏"
          className="flex flex-col justify-between border-t border-subtle pt-7 lg:col-span-5 lg:border-t-0 lg:pl-9 lg:pt-0"
        >
          {/* 专栏眉标与翻页器 */}
          <div className="flex items-center justify-between gap-2 border-b border-subtle pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-muted">
                PORTRAIT IN FOCUS · {luminaireHeading}
              </span>
              {isAdmin && (
                <Link
                  href="/admin/profile"
                  title="在后台编辑每日人物"
                  aria-label="在后台编辑每日人物"
                  className="inline-flex size-6 items-center justify-center rounded-full border border-subtle text-muted transition-colors hover:border-ink hover:text-ink"
                >
                  <PenLine className="size-3" strokeWidth={1.7} />
                </Link>
              )}
            </div>

            {luminaires.length > 1 && (
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
                <span className="tabular-nums">
                  {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(luminaires.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => stepLuminaire(-1)}
                  aria-label="上一位每日人物"
                  className="grid size-6 place-items-center border border-subtle text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLuminaire(1)}
                  aria-label="下一位每日人物"
                  className="grid size-6 place-items-center border border-subtle text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 人物纪念/肖像主体：仿 Apple 官网纪念页与报刊人物栏（静穆黑白肖像并排/置顶 + 极简姓名与生平引言） */}
          <div className="my-auto py-5">
            {currentLuminaire ? (
              <AnimatePresence mode="wait">
                <motion.article
                  key={currentLuminaire.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.38, ease: EASE }}
                  className="group grid grid-cols-1 items-center gap-5 sm:grid-cols-[168px_1fr] lg:grid-cols-1 xl:grid-cols-[176px_1fr]"
                >
                  {/* 静穆黑白档案肖像框（悬停时柔和显露温润原色） */}
                  <div className="relative mx-auto w-full max-w-[220px] overflow-hidden border border-subtle bg-card p-1.5 sm:mx-0 sm:max-w-none">
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#141311]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentLuminaire.photo_url}
                        alt={currentLuminaire.name}
                        decoding="async"
                        className="size-full object-cover object-top grayscale contrast-[1.08] transition-[filter,transform] duration-700 ease-out group-hover:scale-[1.02] group-hover:grayscale-0 group-hover:contrast-100"
                      />
                    </div>
                  </div>

                  {/* 人物名、生平小标、引言与阅读入口 */}
                  <div className="flex flex-col text-left">
                    <h3
                      className={cn(
                        "leading-[1.15] text-ink",
                        hasChineseChars(currentLuminaire.name)
                          ? "font-xingkai text-[clamp(2rem,3.4vw,2.75rem)] font-bold tracking-[0.04em]"
                          : "font-serif text-[clamp(1.75rem,3vw,2.4rem)] font-bold tracking-[-0.01em]",
                      )}
                    >
                      {currentLuminaire.name}
                    </h3>

                    {currentLuminaire.subtitle?.trim() && (
                      <p className="mt-1.5 font-mono text-[11px] tracking-[0.14em] text-muted">
                        {currentLuminaire.subtitle.trim()}
                      </p>
                    )}

                    <span
                      aria-hidden
                      className="my-3.5 block h-px w-10 bg-ink/30"
                    />

                    <p className="font-serif text-[14.5px] leading-[1.85] text-ink/85">
                      {currentLuminaire.intro}
                    </p>

                    {linkedLuminaireEntry && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onSelectEntry?.(linkedLuminaireEntry);
                        }}
                        className="mt-4 inline-flex w-fit items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink underline decoration-subtle underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                      >
                        <span>阅读人物小传</span>
                        <ArrowUpRight className="size-3.5" />
                      </button>
                    )}
                  </div>
                </motion.article>
              </AnimatePresence>
            ) : (
              /* 尚未在后台配置每日人物时的优雅报刊扉页肖像占位 */
              <div className="group grid grid-cols-1 items-center gap-5 sm:grid-cols-[164px_1fr] lg:grid-cols-1 xl:grid-cols-[168px_1fr]">
                <div className="relative mx-auto w-full max-w-[200px] overflow-hidden border border-subtle bg-card p-1.5 sm:mx-0 sm:max-w-none">
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#141311]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={profile.avatar_url || "/images/orbit-head.webp"}
                      alt={profile.name}
                      className="size-full object-cover object-top grayscale contrast-[1.06] transition-[filter] duration-700 group-hover:grayscale-0"
                    />
                  </div>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                    EDITOR&apos;S NOTE
                  </p>
                  <h3 className="mt-1.5 font-serif text-2xl font-bold text-ink">
                    {profile.name}
                  </h3>
                  <span aria-hidden className="my-3 block h-px w-10 bg-ink/30" />
                  <p className="font-serif text-[14px] leading-[1.85] text-muted">
                    在这里留下一位值得铭记的人物肖像与生平注脚。
                  </p>
                  {isAdmin && (
                    <Link
                      href="/admin/profile"
                      className="mt-4 inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink underline decoration-subtle underline-offset-4 hover:text-accent"
                    >
                      <span>前往后台配置每日人物</span>
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 右栏底注 */}
          <div className="flex items-center justify-between border-t border-subtle pt-3 font-mono text-[9.5px] uppercase tracking-[0.22em] text-muted">
            <span>IN MEMORIAM &amp; ARCHIVE</span>
            <span>{luminaires.length > 0 ? `${luminaires.length} PORTRAITS` : "COLOPHON"}</span>
          </div>
        </aside>
      </div>

      {/* 5. 报页底边折痕提示条 */}
      <footer className="border-t border-subtle px-4 py-3 sm:px-8 md:px-10">
        <button
          type="button"
          onClick={() => {
            playSound("click");
            onScrollToPortal();
          }}
          className="group flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] text-muted transition-colors hover:text-ink"
        >
          <span>THE FOLD · LIFT SHEET TO REVEAL WORKS</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="hidden sm:inline">向上拉起报页，展开下方作品</span>
            <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" />
          </span>
        </button>
      </footer>
    </section>
  );
}
