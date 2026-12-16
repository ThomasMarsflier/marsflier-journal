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

/** 从 Markdown 正文或摘要中提取干净的印刷正文段落（优先完整正文，避免只剩一句短摘要） */
function extractPrintPassage(entry: Entry, maxLen = 420): string {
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
  if (!raw) return "";
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, maxLen).trimEnd()}……`;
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

  // 头版头条主文（优先有较长正文的随笔）
  const leadEntry = useMemo(
    () => entries.find((e) => e.type === "essay") ?? entries[0] ?? null,
    [entries],
  );

  // 次头条（展示在头版下栏，各带真实正文试读）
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

  const leadPassage = useMemo(
    () => (leadEntry ? extractPrintPassage(leadEntry, 440) : ""),
    [leadEntry],
  );

  return (
    <section
      id="colophon"
      aria-label="报刊头版"
      className="relative flex flex-col bg-canvas text-[var(--ink-headline)]"
    >
      {/* 1. 顶部紧凑报眉工具带 */}
      <header className="px-4 pt-3 sm:px-7 sm:pt-4 md:px-9">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--ink-meta)]">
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
        <div className="border-b-2 border-[var(--ink-headline)]/85 py-4 text-center sm:py-5 md:py-6">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.38em] text-[var(--ink-kicker)]">
            THE PERSONAL BROADSHEET · DIGITAL GARDEN &amp; ARCHIVE
          </p>

          <h1 className="mt-1.5 flex items-baseline justify-center gap-2">
            <span className="font-serif text-[clamp(3.4rem,10.5vw,8.8rem)] font-black uppercase leading-[0.86] tracking-[-0.03em] text-[var(--ink-headline)]">
              {profile.name}
            </span>
            <span className="font-serif text-[clamp(2.5rem,7.2vw,6.4rem)] font-black leading-none text-[var(--ink-kicker)]">
              .
            </span>
          </h1>
        </div>

        {/* 报头下紧凑元信息条 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[10px] text-[var(--ink-meta)]">
            {stats.slice(0, 3).map((s) => (
              <span key={s.label}>
                <strong className="font-semibold text-[var(--ink-headline)]">{s.value}</strong>{" "}
                <span>{s.label}</span>
              </span>
            ))}
          </div>

          <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.26em] text-[var(--ink-meta)] lg:inline">
            PRINTED FOR SLOW READING · {profile.slogan}
          </span>

          <button
            type="button"
            onClick={() => {
              playSound("click");
              onEnterCommunity();
            }}
            className="inline-flex items-center gap-1 font-serif text-[12px] font-semibold text-[var(--ink-kicker)] underline decoration-current/35 underline-offset-4 transition-opacity hover:opacity-80"
          >
            <span>访客创作广场</span>
            <ArrowUpRight className="size-3.5" />
          </button>
        </div>

        {/* 3. 版面索引条 */}
        <nav
          aria-label="头版版面导航"
          className="mobile-scroll-x flex items-center justify-start gap-0.5 overflow-x-auto border-b border-[var(--ink-rule)] py-1.5 md:justify-center md:gap-1.5"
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
                className="group inline-flex items-baseline gap-1 rounded-[2px] px-2 py-1 text-left text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  {sec.en}
                </span>
                <span className="font-serif text-[11px] text-[var(--ink-meta)] group-hover:text-canvas/80">
                  {sec.zh}
                </span>
              </button>
            </div>
          ))}
        </nav>
      </header>

      {/* 4. 紧凑高密度报刊头版正文：左 7 列主头条（带原比例配图与真实正文段落） | 右 5 列原比例大图「每日人物」 */}
      <div className="mx-auto grid w-full grid-cols-1 gap-6 px-4 py-5 sm:px-7 sm:py-6 md:px-9 lg:grid-cols-12 lg:gap-0 lg:divide-x lg:divide-[var(--ink-rule)]">
        {/* 左栏（7 列）：头版头条正文 + 次头条双栏 + 创刊按语 */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-7 lg:pr-7">
          {leadEntry ? (
            <article className="border-b border-[var(--ink-rule)] pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
                <span className="font-semibold text-[var(--ink-kicker)]">
                  A1 LEAD · {COLLECTION_MAP[resolveEntryCollection(leadEntry)].title}
                </span>
                <span className="text-[var(--ink-meta)]">
                  {formatDate(leadEntry.created_at)}
                  {leadEntry.type === "essay" ? ` · ${leadEntry.reading_minutes} MIN READ` : ""}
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
                <h2 className="mt-2 font-serif text-[clamp(1.75rem,3.3vw,2.85rem)] font-bold leading-[1.2] tracking-[0.01em] text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)] [text-wrap:balance]">
                  {leadEntry.title}
                </h2>

                {/* 原图自然比例配图（不压扁不裁切）+ 真实正文印刷段落 */}
                <div className="mt-4 grid grid-cols-1 items-start gap-5 sm:grid-cols-12">
                  {leadEntry.cover_url && (
                    <div className="overflow-hidden border border-[var(--ink-rule)] sm:col-span-5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={leadEntry.cover_url}
                        alt={leadEntry.title}
                        className="print-reveal-img block h-auto w-full"
                      />
                    </div>
                  )}

                  <div
                    className={cn(
                      "flex flex-col justify-between",
                      leadEntry.cover_url ? "sm:col-span-7" : "sm:col-span-12",
                    )}
                  >
                    <p
                      className={cn(
                        "whitespace-pre-line font-serif text-[14.5px] leading-[1.88] text-[var(--ink-body)]",
                        !leadEntry.cover_url &&
                          "sm:columns-2 sm:gap-6 sm:[column-rule:1px_solid_var(--ink-rule)]",
                        "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-serif first-letter:text-[2.6rem] first-letter:font-bold first-letter:leading-[0.82] first-letter:text-[var(--ink-kicker)]",
                      )}
                    >
                      {leadPassage}
                    </p>

                    <div className="mt-3.5 flex items-center justify-between border-t border-[var(--ink-rule)] pt-2 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-meta)]">
                      <span>BY {profile.name.toUpperCase()}</span>
                      <span>{leadEntry.tags[0] ? `#${leadEntry.tags[0]}` : "PAGE A1"}</span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ) : (
            <div className="border-b border-[var(--ink-rule)] pb-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink-kicker)]">
                A1 · EDITORIAL MANIFESTO
              </p>
              <h2 className="mt-2 font-serif text-[clamp(1.75rem,3.2vw,2.75rem)] font-bold leading-[1.22] text-[var(--ink-headline)]">
                {profile.slogan}
              </h2>
            </div>
          )}

          {/* 次头条双栏印刷正文区（点击标题或正文即读全文，无多余按钮） */}
          {secondaryEntries.length > 0 && (
            <div className="grid grid-cols-1 gap-5 border-b border-[var(--ink-rule)] pb-5 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-[var(--ink-rule)]">
              {secondaryEntries.map((item, idx) => {
                const body = extractPrintPassage(item, 180);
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
                      idx === 0 ? "sm:pr-5" : "sm:pl-5",
                    )}
                  >
                    <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em]">
                      <span className="font-semibold text-[var(--ink-kicker)]">
                        {COLLECTION_MAP[resolveEntryCollection(item)].title}
                      </span>
                      <span className="text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-[16.5px] font-bold leading-snug text-[var(--ink-headline)] transition-colors group-hover:text-[var(--ink-kicker)]">
                      {item.title}
                    </h3>
                    {showBody && (
                      <p className="mt-1.5 line-clamp-4 font-serif text-[13px] leading-[1.8] text-[var(--ink-body)]">
                        {body}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* 报刊编者按 + 行动与订阅 */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5 border-l-2 border-[var(--ink-kicker)] pl-3.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[var(--ink-meta)]">
                COLOPHON · 编者按
              </p>
              <p className="font-serif text-[13.5px] leading-[1.8] text-[var(--ink-body)]">
                {profile.bio.join(" ")}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    onScrollToPortal();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-headline)] bg-[var(--ink-headline)] px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-canvas transition-colors hover:bg-transparent hover:text-[var(--ink-headline)]"
                >
                  <span>拖下全部版面</span>
                  <ArrowDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    onJumpSection?.("graph");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--ink-rule)] bg-transparent px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-[var(--ink-headline)] transition-colors hover:border-[var(--ink-headline)]"
                >
                  <span>知识星图</span>
                  <ArrowUpRight className="size-3.5" />
                </button>
              </div>

              {bottomLeftSlot && <div className="shrink-0">{bottomLeftSlot}</div>}
            </div>
          </div>
        </div>

        {/* 右栏（5 列）：原图真实比例大图「每日人物」专栏（绝不补黑边、绝不压扁裁切） */}
        <aside
          aria-label="每日人物专栏"
          className="flex flex-col border-t border-[var(--ink-rule)] pt-5 lg:col-span-5 lg:border-t-0 lg:pl-7 lg:pt-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--ink-kicker)]">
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
              <div className="flex items-center gap-1 font-mono text-[10px] text-[var(--ink-meta)]">
                <span className="tabular-nums">
                  {String(activeIndex + 1).padStart(2, "0")}/{String(luminaires.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => stepLuminaire(-1)}
                  aria-label="上一位每日人物"
                  className="grid size-6 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLuminaire(1)}
                  aria-label="下一位每日人物"
                  className="grid size-6 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-headline)] hover:text-canvas"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-3.5 flex flex-1 flex-col">
            {currentLuminaire ? (
              <AnimatePresence mode="wait">
                <motion.article
                  key={currentLuminaire.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="group flex flex-1 flex-col"
                >
                  {/* 按原图真实比例铺开，不加多余黑框留边 */}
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

                  <div className="mt-3.5 flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--ink-rule)] pb-2">
                        <h3
                          className={cn(
                            "leading-none text-[var(--ink-headline)]",
                            hasChineseChars(currentLuminaire.name)
                              ? "font-xingkai text-[clamp(2rem,3.4vw,2.75rem)] font-bold tracking-[0.04em]"
                              : "font-serif text-[clamp(1.8rem,3vw,2.4rem)] font-bold tracking-[-0.01em]",
                          )}
                        >
                          {currentLuminaire.name}
                        </h3>
                        {currentLuminaire.subtitle?.trim() && (
                          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-kicker)]">
                            {currentLuminaire.subtitle.trim()}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 font-serif text-[14px] leading-[1.82] text-[var(--ink-body)]">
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
                          className="mt-3 cursor-pointer border-t border-dashed border-[var(--ink-rule)] pt-2.5 transition-colors hover:text-[var(--ink-headline)]"
                        >
                          <p className="line-clamp-4 font-serif text-[13px] leading-[1.78] text-[var(--ink-meta)]">
                            {extractPrintPassage(linkedLuminaireEntry, 200)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              </AnimatePresence>
            ) : (
              <div className="group flex flex-1 flex-col">
                <div className="w-full overflow-hidden border border-[var(--ink-rule)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.avatar_url || "/images/orbit-head.webp"}
                    alt={profile.name}
                    className="block h-auto w-full grayscale contrast-[1.06] transition-[filter] duration-700 group-hover:grayscale-0"
                  />
                </div>
                <div className="mt-3.5">
                  <div className="flex items-baseline justify-between border-b border-[var(--ink-rule)] pb-2">
                    <h3 className="font-serif text-2xl font-bold text-[var(--ink-headline)]">
                      {profile.name}
                    </h3>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--ink-kicker)]">
                      EDITOR&apos;S PORTRAIT
                    </span>
                  </div>
                  <p className="mt-2.5 font-serif text-[13.5px] leading-[1.8] text-[var(--ink-body)]">
                    在这里留下一位值得铭记的人物肖像与生平注脚。
                  </p>
                  {isAdmin && (
                    <Link
                      href="/admin/profile"
                      className="mt-3 inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-[var(--ink-kicker)] underline decoration-current/40 underline-offset-4"
                    >
                      <span>前往后台配置每日人物</span>
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 5. 紧致报页延续条 */}
      <footer className="border-t border-[var(--ink-rule)] px-4 py-2.5 sm:px-7 md:px-9">
        <button
          type="button"
          onClick={() => {
            playSound("click");
            onScrollToPortal();
          }}
          className="group flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink-meta)] transition-colors hover:text-[var(--ink-headline)]"
        >
          <span>CONTINUED BELOW · SECTION INDEX &amp; ARCHIVE</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-kicker)]">
            <span className="hidden sm:inline">顺着桌沿向上推起报页，细读下方版面</span>
            <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" />
          </span>
        </button>
      </footer>
    </section>
  );
}
