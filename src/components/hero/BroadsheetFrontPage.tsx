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
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { EASE, formatDate } from "@/lib/motion";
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
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const months = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
  ];
  const wd = weekdays[now.getDay()];
  const mon = months[now.getMonth()];
  const day = String(now.getDate()).padStart(2, "0");
  return `${wd}, ${mon} ${day}, ${now.getFullYear()}`;
}

/** 从 Markdown 正文或摘要中提取多段干净的报刊印刷正文（保留自然分段，优先长正文） */
function extractPrintParagraphs(entry: Entry, maxLen = 1150): string[] {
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
  if (!raw) return [];

  const truncated = raw.length <= maxLen ? raw : `${raw.slice(0, maxLen).trimEnd()}……`;
  return truncated
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function extractPrintText(entry: Entry, maxLen = 280): string {
  return extractPrintParagraphs(entry, maxLen).join(" ");
}

function hasSubstantialBody(entry: Entry): boolean {
  const text = extractPrintText(entry, 400);
  return text.length >= 45 && text.trim() !== entry.title.trim();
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

  // 头版头条主文（优先有完整正文的长文随笔）
  const leadEntry = useMemo(
    () => entries.find((e) => e.type === "essay") ?? entries[0] ?? null,
    [entries],
  );

  // 中栏下方次头条（2 篇双栏并排：优先挑选有实质长正文的文章，绝不让单句短闪念撑出空洞）
  const secondaryEntries = useMemo(() => {
    const candidates = entries.filter((e) => e.id !== leadEntry?.id);
    const rich = candidates.filter((e) => e.type === "essay" && hasSubstantialBody(e));
    const fallback = candidates.filter((e) => !rich.includes(e) && hasSubstantialBody(e));
    return [...rich, ...fallback, ...candidates].slice(0, 2);
  }, [entries, leadEntry]);

  // 左栏简讯与闪念电报（密集堆叠 7 条，绝不在栏中留白）
  const leftBriefs = useMemo(() => {
    const used = new Set([leadEntry?.id, ...secondaryEntries.map((e) => e.id)]);
    const thoughts = entries.filter((e) => !used.has(e.id) && e.type === "thought");
    const others = entries.filter((e) => !used.has(e.id) && e.type !== "thought");
    return [...thoughts, ...others].slice(0, 7);
  }, [entries, leadEntry, secondaryEntries]);

  // 右栏「每日人物」下方补白专栏（堆叠 3 篇实质文章/记录，彻底填满右下角空白）
  const rightExtraEntries = useMemo(() => {
    const used = new Set([
      leadEntry?.id,
      ...secondaryEntries.map((e) => e.id),
      ...leftBriefs.map((e) => e.id),
    ]);
    const pool = entries.filter((e) => !used.has(e.id));
    const essays = pool.filter((e) => e.type === "essay");
    const rest = pool.filter((e) => e.type !== "essay");
    const picked = [...essays, ...rest].slice(0, 3);
    // 如果总文章数较少，从全部条目里补充（排除头条）以保证右栏不空
    if (picked.length < 2) {
      const backup = entries.filter(
        (e) => e.id !== leadEntry?.id && !picked.some((p) => p.id === e.id) && hasSubstantialBody(e),
      );
      return [...picked, ...backup].slice(0, 3);
    }
    return picked;
  }, [entries, leadEntry, secondaryEntries, leftBriefs]);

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

  const leadParagraphs = useMemo(
    () => (leadEntry ? extractPrintParagraphs(leadEntry, 1150) : []),
    [leadEntry],
  );

  return (
    <section
      id="colophon"
      aria-label="报刊头版"
      className="relative flex flex-col bg-canvas text-[var(--ink-headline)]"
    >
      {/* 1. 顶部紧凑报眉工具带 */}
      <header className="px-3 pt-2.5 sm:px-5 sm:pt-3 md:px-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[var(--ink-meta)]">
            <span className="font-semibold text-[var(--ink-kicker)]">
              VOL. I · NO. {String(Math.max(1, totalWorks)).padStart(3, "0")}
            </span>
            <span aria-hidden className="opacity-35">/</span>
            <span>{dateLine}</span>
            {profile.status?.label && (
              <>
                <span aria-hidden className="hidden opacity-35 sm:inline">/</span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <span className="size-1.5 rounded-full bg-[var(--ink-kicker)]" />
                  <span>{profile.status.label}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {rightHeaderSlot}
          </div>
        </div>

        {/* 2. 宏大报刊主报头 */}
        <div className="border-b-2 border-[var(--ink-headline)]/85 py-3 text-center sm:py-4 md:py-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.38em] text-[var(--ink-kicker)]">
            THE PERSONAL BROADSHEET · DIGITAL GARDEN &amp; ARCHIVE
          </p>

          <h1 className="mt-1 flex items-baseline justify-center gap-2">
            <span className="font-serif text-[clamp(3.3rem,10.5vw,8.6rem)] font-black uppercase leading-[0.85] tracking-[-0.03em] text-[var(--ink-headline)]">
              {profile.name}
            </span>
            <span className="font-serif text-[clamp(2.4rem,6.8vw,6rem)] font-black leading-none text-[var(--ink-kicker)]">
              .
            </span>
          </h1>
        </div>

        {/* 报头下紧凑元信息条 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] py-1.5 text-[10.5px]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[9.5px] text-[var(--ink-meta)]">
            {stats.slice(0, 3).map((s) => (
              <span key={s.label}>
                <strong className="font-semibold text-[var(--ink-headline)]">{s.value}</strong>{" "}
                <span>{s.label}</span>
              </span>
            ))}
          </div>

          <span className="hidden font-mono text-[9px] uppercase tracking-[0.24em] text-[var(--ink-meta)] lg:inline">
            PRINTED FOR SLOW READING · {profile.slogan}
          </span>

          <button
            type="button"
            onClick={() => {
              playSound("click");
              onEnterCommunity();
            }}
            className="inline-flex items-center gap-1 font-serif text-[11.5px] font-semibold text-[var(--ink-kicker)] underline decoration-current/35 underline-offset-4 transition-opacity hover:opacity-80"
          >
            <span>访客创作广场</span>
            <ArrowUpRight className="size-3.5" />
          </button>
        </div>

        {/* 3. 版面索引条 */}
        <nav
          aria-label="头版版面导航"
          className="mobile-scroll-x flex items-center justify-start gap-0.5 overflow-x-auto border-b border-[var(--ink-rule)] py-1 md:justify-center md:gap-1.5"
        >
          {SECTION_LINKS.map((sec, idx) => (
            <div key={sec.key} className="flex shrink-0 items-center">
              {idx > 0 && (
                <span aria-hidden className="mr-0.5 text-[10px] text-[var(--ink-meta)]/40 md:mr-1.5">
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
                className="group inline-flex items-baseline gap-1 rounded-[2px] px-2 py-0.5 text-left text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
              >
                <span className="font-mono text-[9.5px] uppercase tracking-[0.16em]">
                  {sec.en}
                </span>
                <span className="font-serif text-[10.5px] text-[var(--ink-meta)] group-hover:text-canvas/80">
                  {sec.zh}
                </span>
              </button>
            </div>
          ))}
        </nav>
      </header>

      {/* 4. 高密度三栏复古报刊头版：取消 justify-between 防止人为撕开大块空白，三栏全部以文字顶满 */}
      <div className="mx-auto grid w-full grid-cols-1 gap-5 px-3 py-4 sm:px-5 sm:py-4 md:px-7 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]">
        {/* 左栏（3 列）：密集简讯 / 闪念电报栏 + 编者按 + 订阅 */}
        <aside
          aria-label="头版简讯与编者按"
          className="order-2 flex flex-col gap-3.5 lg:order-1 lg:col-span-3 lg:pr-4"
        >
          <div>
            <div className="flex items-center justify-between border-b-2 border-[var(--ink-headline)]/75 pb-1 font-mono text-[9px] uppercase tracking-[0.22em]">
              <span className="font-semibold text-[var(--ink-kicker)]">BRIEF DISPATCHES</span>
              <span className="text-[var(--ink-meta)]">简讯 · 闪念</span>
            </div>

            {leftBriefs.length > 0 ? (
              <div className="divide-y divide-[var(--ink-rule)]">
                {leftBriefs.map((item) => {
                  const snippet = extractPrintText(item, 195);
                  const showBody = Boolean(snippet && snippet.trim() !== item.title.trim());
                  return (
                    <article
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        playSound("click");
                        onSelectEntry?.(item);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          playSound("click");
                          onSelectEntry?.(item);
                        }
                      }}
                      className="group cursor-pointer py-2 text-left"
                    >
                      <div className="flex items-center justify-between gap-1 font-mono text-[8.5px] uppercase tracking-[0.15em]">
                        <span className="font-semibold text-[var(--ink-kicker)]">
                          {COLLECTION_MAP[resolveEntryCollection(item)].title}
                        </span>
                        <span className="text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                      </div>
                      <h3 className="mt-0.5 font-serif text-[13.5px] font-bold leading-[1.3] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
                        {item.title}
                      </h3>
                      {showBody && (
                        <p className="mt-1 line-clamp-4 text-justify font-serif text-[11.5px] leading-[1.58] text-[var(--ink-body)]">
                          {snippet}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="py-3 font-serif text-[12px] leading-[1.62] text-[var(--ink-meta)]">
                {profile.slogan}
              </p>
            )}
          </div>

          {/* 报刊编者按 + 订阅与快捷入口（紧接简讯之后，绝不留出中间空白带） */}
          <div className="border-t-2 border-[var(--ink-headline)]/75 pt-2.5">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--ink-kicker)]">
              COLOPHON · 编者按
            </p>
            <p className="mt-1.5 text-justify font-serif text-[11.5px] leading-[1.64] text-[var(--ink-body)]">
              {profile.bio.join(" ")}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  onScrollToPortal();
                }}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--ink-headline)] bg-[var(--ink-headline)] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-canvas transition-colors hover:bg-transparent hover:text-[var(--ink-headline)]"
              >
                <span>全部版面</span>
                <ArrowDown className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  onJumpSection?.("graph");
                }}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--ink-rule)] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)]"
              >
                <span>知识星图</span>
                <ArrowUpRight className="size-3" />
              </button>
            </div>

            {bottomLeftSlot && <div className="mt-2.5">{bottomLeftSlot}</div>}
          </div>
        </aside>

        {/* 中栏（5 列）：头版主头条（大幅原图自然比例配图浮于 The Fold 精细字号正文旁）+ 双栏次头条 */}
        <div className="order-1 flex flex-col gap-4 lg:order-2 lg:col-span-5 lg:px-5">
          {leadEntry ? (
            <article className="border-b border-[var(--ink-rule)] pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-1 font-mono text-[9px] uppercase tracking-[0.2em]">
                <span className="font-semibold text-[var(--ink-kicker)]">
                  A1 LEAD · {COLLECTION_MAP[resolveEntryCollection(leadEntry)].title}
                </span>
                <span className="text-[var(--ink-meta)]">
                  {formatDate(leadEntry.created_at)}
                  {leadEntry.type === "essay" ? ` · ${leadEntry.reading_minutes} MIN` : ""}
                </span>
              </div>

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
                <h2 className="mt-2 font-serif text-[clamp(1.85rem,3.1vw,2.65rem)] font-bold leading-[1.12] tracking-[-0.015em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)] [text-wrap:balance]">
                  {leadEntry.title}
                </h2>

                {/* 大图自然比例浮排 + 精致紧凑正文弯折环绕 */}
                <div className="mt-3 flow-root">
                  {leadEntry.cover_url && (
                    <figure className="mb-2.5 overflow-hidden border border-[var(--ink-rule)] sm:float-left sm:mb-2 sm:mr-4 sm:w-[55%]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={leadEntry.cover_url}
                        alt={leadEntry.title}
                        className="print-reveal-img block h-auto w-full"
                      />
                    </figure>
                  )}

                  {leadParagraphs.length > 0 && (
                    <div className="space-y-1.5 text-justify font-serif text-[12px] leading-[1.68] text-[var(--ink-body)]">
                      {leadParagraphs.map((para, i) => (
                        <p
                          key={i}
                          className={cn(
                            i === 0 &&
                              "first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:font-serif first-letter:text-[2.2rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
                          )}
                        >
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-[var(--ink-rule)] pt-1.5 font-mono text-[9px] tracking-[0.14em] text-[var(--ink-meta)]">
                  <span>BY {profile.name.toUpperCase()}</span>
                  <span>{leadEntry.tags[0] ? `#${leadEntry.tags[0]}` : "PAGE A1"}</span>
                </div>
              </div>
            </article>
          ) : (
            <div className="border-b border-[var(--ink-rule)] pb-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[var(--ink-kicker)]">
                A1 · EDITORIAL MANIFESTO
              </p>
              <h2 className="mt-2 font-serif text-[clamp(1.85rem,3vw,2.6rem)] font-bold leading-[1.15] text-[var(--ink-headline)]">
                {profile.slogan}
              </h2>
            </div>
          )}

          {/* 次头条双栏密集正文区（精选有长正文的作品，绝无标题下空洞） */}
          {secondaryEntries.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-[var(--ink-rule)]">
              {secondaryEntries.map((item, idx) => {
                const body = extractPrintText(item, 380);
                const showBody = Boolean(body && body.trim() !== item.title.trim());
                return (
                  <article
                    key={item.id}
                    onClick={() => {
                      playSound("click");
                      onSelectEntry?.(item);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectEntry?.(item);
                      }
                    }}
                    className={cn(
                      "group cursor-pointer",
                      idx === 0 ? "sm:pr-4" : "sm:pl-4",
                    )}
                  >
                    <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.16em]">
                      <span className="font-semibold text-[var(--ink-kicker)]">
                        {COLLECTION_MAP[resolveEntryCollection(item)].title}
                      </span>
                      <span className="text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                    </div>
                    <h3 className="mt-1 font-serif text-[16px] font-bold leading-[1.24] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
                      {item.title}
                    </h3>
                    {showBody && (
                      <p className="mt-1.5 text-justify font-serif text-[11.5px] leading-[1.64] text-[var(--ink-body)]">
                        {body}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* 右栏（4 列）：原图真实比例大图「每日人物」专栏 + 多条实质长文补白（彻底顶满右下角） */}
        <aside
          aria-label="每日人物专栏"
          className="order-3 flex flex-col border-t border-[var(--ink-rule)] pt-4 lg:col-span-4 lg:border-t-0 lg:pl-4 lg:pt-0"
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--ink-headline)]/75 pb-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-kicker)]">
                PORTRAIT IN FOCUS · {luminaireHeading}
              </span>
              {isAdmin && (
                <Link
                  href="/admin/profile"
                  title="在后台编辑每日人物"
                  aria-label="在后台编辑每日人物"
                  className="inline-flex size-5 items-center justify-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-meta)] transition-colors hover:border-[var(--ink-headline)] hover:text-[var(--ink-headline)]"
                >
                  <PenLine className="size-3" strokeWidth={1.7} />
                </Link>
              )}
            </div>

            {luminaires.length > 1 && (
              <div className="flex items-center gap-1 font-mono text-[9px] text-[var(--ink-meta)]">
                <span className="tabular-nums">
                  {String(activeIndex + 1).padStart(2, "0")}/{String(luminaires.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => stepLuminaire(-1)}
                  aria-label="上一位每日人物"
                  className="grid size-5 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
                >
                  <ChevronLeft className="size-3" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLuminaire(1)}
                  aria-label="下一位每日人物"
                  className="grid size-5 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
                >
                  <ChevronRight className="size-3" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-3.5">
            {currentLuminaire ? (
              <AnimatePresence mode="wait">
                <motion.article
                  key={currentLuminaire.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="group flex flex-col"
                >
                  {/* 按原图真实比例铺满整栏宽度，不缩小不压扁不补黑边 */}
                  <div
                    role={linkedLuminaireEntry ? "button" : undefined}
                    tabIndex={linkedLuminaireEntry ? 0 : undefined}
                    onClick={() => {
                      if (linkedLuminaireEntry) {
                        playSound("click");
                        onSelectEntry?.(linkedLuminaireEntry);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (linkedLuminaireEntry && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        onSelectEntry?.(linkedLuminaireEntry);
                      }
                    }}
                    className={cn(
                      "w-full overflow-hidden border border-[var(--ink-rule)]",
                      linkedLuminaireEntry && "cursor-pointer",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentLuminaire.photo_url}
                      alt={currentLuminaire.name}
                      decoding="async"
                      className="block h-auto w-full grayscale contrast-[1.06] transition-[filter,transform] duration-700 ease-out group-hover:scale-[1.015] group-hover:grayscale-0 group-hover:contrast-100"
                    />
                  </div>

                  <div className="mt-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--ink-rule)] pb-1">
                      <h3
                        className={cn(
                          "leading-none text-[var(--ink-headline)]",
                          hasChineseChars(currentLuminaire.name)
                            ? "font-xingkai text-[clamp(1.9rem,3vw,2.5rem)] font-bold tracking-[0.04em]"
                            : "font-serif text-[clamp(1.7rem,2.6vw,2.2rem)] font-bold tracking-[-0.01em]",
                        )}
                      >
                        {currentLuminaire.name}
                      </h3>
                      {currentLuminaire.subtitle?.trim() && (
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-kicker)]">
                          {currentLuminaire.subtitle.trim()}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-justify font-serif text-[12px] leading-[1.66] text-[var(--ink-body)]">
                      {currentLuminaire.intro}
                    </p>

                    {linkedLuminaireEntry && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          playSound("click");
                          onSelectEntry?.(linkedLuminaireEntry);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectEntry?.(linkedLuminaireEntry);
                          }
                        }}
                        className="mt-2 cursor-pointer border-t border-dashed border-[var(--ink-rule)] pt-2 transition-colors hover:text-[var(--ink-headline)]"
                      >
                        <p className="text-justify font-serif text-[11.5px] leading-[1.62] text-[var(--ink-meta)]">
                          {extractPrintText(linkedLuminaireEntry, 360)}
                        </p>
                      </div>
                    )}
                  </div>
                </motion.article>
              </AnimatePresence>
            ) : (
              <div className="group flex flex-col">
                <div className="w-full overflow-hidden border border-[var(--ink-rule)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.avatar_url || "/images/orbit-head.webp"}
                    alt={profile.name}
                    className="block h-auto w-full grayscale contrast-[1.06] transition-[filter] duration-700 group-hover:grayscale-0"
                  />
                </div>
                <div className="mt-2.5">
                  <div className="flex items-baseline justify-between border-b border-[var(--ink-rule)] pb-1">
                    <h3 className="font-serif text-xl font-bold text-[var(--ink-headline)]">
                      {profile.name}
                    </h3>
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[var(--ink-kicker)]">
                      EDITOR&apos;S PORTRAIT
                    </span>
                  </div>
                  <p className="mt-2 text-justify font-serif text-[12px] leading-[1.66] text-[var(--ink-body)]">
                    在这里留下一位值得铭记的人物肖像与生平注脚。
                  </p>
                </div>
              </div>
            )}

            {/* 右栏下方增补多篇报刊专栏：彻底顶满右栏底部空白 */}
            {rightExtraEntries.length > 0 && (
              <div className="divide-y divide-[var(--ink-rule)] border-t-2 border-[var(--ink-headline)]/75">
                {rightExtraEntries.map((item) => {
                  const text = extractPrintText(item, 320);
                  const showBody = Boolean(text && text.trim() !== item.title.trim());
                  return (
                    <article
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        playSound("click");
                        onSelectEntry?.(item);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          playSound("click");
                          onSelectEntry?.(item);
                        }
                      }}
                      className="group cursor-pointer py-2.5 text-left"
                    >
                      <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.16em]">
                        <span className="font-semibold text-[var(--ink-kicker)]">
                          {COLLECTION_MAP[resolveEntryCollection(item)].title}
                        </span>
                        <span className="text-[var(--ink-meta)]">
                          {formatDate(item.created_at)}
                        </span>
                      </div>
                      <h4 className="mt-1 font-serif text-[15px] font-bold leading-[1.25] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
                        {item.title}
                      </h4>
                      {showBody && (
                        <p className="mt-1 text-justify font-serif text-[11.5px] leading-[1.6] text-[var(--ink-body)]">
                          {text}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 5. 紧致报页延续条 */}
      <footer className="border-t border-[var(--ink-rule)] px-3 py-2 sm:px-5 md:px-7">
        <button
          type="button"
          onClick={() => {
            playSound("click");
            onScrollToPortal();
          }}
          className="group flex w-full items-center justify-between font-mono text-[9px] uppercase tracking-[0.22em] text-[var(--ink-meta)] transition-colors hover:text-[var(--ink-headline)]"
        >
          <span>CONTINUED BELOW · SECTION INDEX &amp; FULL BROADSHEET</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-kicker)]">
            <span className="hidden sm:inline">顺着桌沿向上推起报页，细读下方版面</span>
            <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" />
          </span>
        </button>
      </footer>
    </section>
  );
}
