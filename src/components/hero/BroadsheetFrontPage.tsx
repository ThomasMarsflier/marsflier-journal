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
import FrontTopics from "@/components/topics/FrontTopics";
import {Discovery,Density,useMode} from "./Discovery";
import { TOPIC_EVENT } from "@/lib/discovery";
import {EditionStrip,Nameplate} from "@/components/site/Edition";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useSensory } from "@/components/providers/SensoryProvider";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { isPublicEntry } from "@/lib/entry-access";
import { getCollectionInk } from "@/lib/editorial-ink";
import { EASE, formatDate } from "@/lib/motion";
import { ReadingBrief } from "./ReadingBrief";
import { printDeck } from "@/lib/print-deck";
import type { DailyLuminaireItem, Entry, GalleryFilter, Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BroadsheetFrontPageProps {
  profile: Profile;
  entries?: Entry[];
  stats: { label: string; value: number }[];
  rightHeaderSlot?: ReactNode;
  onOpenSearch: () => void;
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
function extractPrintParagraphs(entry: Entry, maxLen = 780): string[] {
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

function extractPrintText(entry: Entry, maxLen = 220): string {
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
  onOpenSearch,
  onScrollToPortal,
  onEnterCommunity,
  onJumpSection,
  onSelectEntry,
}: BroadsheetFrontPageProps) {
  const {mode,select}=useMode();
  const [requested,setRequested] = useState({ topic:"", serial:0 });
  useEffect(() => {
    function reveal(event: Event) {
      const name = (event as CustomEvent<unknown>).detail;
      if (typeof name !== "string" || !name.trim()) return;
      if (mode === "报刊") select("浏览");
      setRequested(prev=>({topic:name, serial:prev.serial+1}));
      requestAnimationFrame(() => {
        const nav = document.getElementById("journal-topics");
        nav?.scrollIntoView({block:"start",behavior:"instant"});
        nav?.querySelector<HTMLElement>('[aria-pressed="true"], input[type=search]')?.focus({preventScroll:true});
      });
    }
    window.addEventListener(TOPIC_EVENT, reveal);
    return () => window.removeEventListener(TOPIC_EVENT, reveal);
  }, [mode, select]);
  const { isAdmin, user } = useReaderAuth();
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

  // 中栏下方次头条（2 篇并排：优先挑选有实质长正文的文章，两边高度一致不留黑洞）
  const secondaryEntries = useMemo(() => {
    const candidates = entries.filter((e) => e.id !== leadEntry?.id);
    const rich = candidates.filter((e) => e.type === "essay" && hasSubstantialBody(e));
    const fallback = candidates.filter((e) => !rich.includes(e) && hasSubstantialBody(e));
    return [...new Set([...rich, ...fallback, ...candidates])].slice(0, 2);
  }, [entries, leadEntry]);

  // 左栏简讯与闪念电报（精准配比 6 条，与中栏、右栏自然齐平）
  const leftBriefs = useMemo(() => {
    const used = new Set([leadEntry?.id, ...secondaryEntries.map((e) => e.id)]);
    const thoughts = entries.filter((e) => !used.has(e.id) && e.type === "thought");
    const others = entries.filter((e) => !used.has(e.id) && e.type !== "thought");
    return [...thoughts, ...others].slice(0, 6);
  }, [entries, leadEntry, secondaryEntries]);

  // 右栏「每日人物」下方补白专栏（精准配比 2 篇实质文章，彻底顶满右栏底部）
  const rightExtraEntries = useMemo(() => {
    const used = new Set([
      leadEntry?.id,
      ...secondaryEntries.map((e) => e.id),
      ...leftBriefs.map((e) => e.id),
    ]);
    const pool = entries.filter((e) => !used.has(e.id));
    const essays = pool.filter((e) => e.type === "essay");
    const rest = pool.filter((e) => e.type !== "essay");
    const picked = [...essays, ...rest].slice(0, 2);
    if (picked.length < 2) {
      const backup = entries.filter(
        (e) => e.id !== leadEntry?.id && !picked.some((p) => p.id === e.id) && hasSubstantialBody(e),
      );
      return [...picked, ...backup].slice(0, 2);
    }
    return picked;
  }, [entries, leadEntry, secondaryEntries, leftBriefs]);

  // 用已公开的卡片摘要排出中栏后续短稿；不复用头版已有条目，也不等待正文接口。
  const columnNotes = useMemo(() => {
    const used = new Set([
      leadEntry?.id,
      ...secondaryEntries.map((item) => item.id),
      ...leftBriefs.map((item) => item.id),
      ...rightExtraEntries.map((item) => item.id),
    ]);
    return entries
      .filter((item) => resolveEntryCollection(item) === "essay" && !used.has(item.id))
      .filter((item) => Boolean(item.excerpt?.trim()) && item.excerpt.trim() !== item.title.trim())
      .slice(0, 4);
  }, [entries, leadEntry, secondaryEntries, leftBriefs, rightExtraEntries]);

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
    () => (leadEntry ? printDeck(leadEntry) : []),
    [leadEntry],
  );

  const compactLead = leadParagraphs.join("").length < 70;

  return (
    <section
      id="colophon"
      aria-label={mode==="速览"?"Marsflier 速览":"报刊头版"}
      className="relative flex flex-col bg-canvas text-[var(--ink-headline)]"
    >
      {/* 1. 顶部紧凑报眉工具带 */}
      <header className="px-3.5 pt-2.5 sm:px-6 sm:pt-3.5 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-2">
          <div className="hidden flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[var(--ink-meta)] sm:flex">
            <span className="font-semibold text-[var(--ink-vermilion)]">
              VOL. I · NO. {String(Math.max(1, totalWorks)).padStart(3, "0")}
            </span>
            <span aria-hidden className="opacity-35">/</span>
            <span className="text-[var(--ink-ochre)]">{dateLine}</span>
            {profile.status?.label && (
              <>
                <span aria-hidden className="opacity-35">/</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-[var(--ink-sage)]" />
                  <span className="text-[var(--ink-sage)]">{profile.status.label}</span>
                </span>
              </>
            )}
          </div>

          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-vermilion)] sm:hidden">
            VOL. I · NO. {String(Math.max(1, totalWorks)).padStart(3, "0")}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {mode === "报刊" && (
              <div className="hidden md:block">
                <Density mode={mode} select={select} />
              </div>
            )}
            {mode !== "报刊" && (
              <Link
                href="/topics"
                className="inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-1 font-serif text-[11.5px] font-semibold text-[var(--ink-vermilion)] underline decoration-current/30 underline-offset-4 hover:decoration-current"
              >
                每周议题 <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            )}
            {rightHeaderSlot}
          </div>
        </div>

        {/* 2. 宏大报刊主报头；速览直接进入目录 */}
        {mode !== "速览" && (
          <div className="border-b-2 border-[var(--ink-headline)]/85 py-4 text-center sm:py-6 md:py-7">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.34em] text-[var(--ink-indigo)] sm:text-[9px] sm:tracking-[0.38em]">
              THE PERSONAL BROADSHEET · DIGITAL GARDEN &amp; ARCHIVE
            </p>

            <h1 className="mt-1.5 flex items-baseline justify-center gap-2">
              <Nameplate name={profile.name} />
            </h1>
          </div>
        )}

        {mode==="报刊"&&<>
        {/* 报头下紧凑元信息条 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] py-1.5 text-[10.5px]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[9.5px] text-[var(--ink-meta)]">
            {stats.slice(0, 3).map((s, idx) => (
              <span key={s.label}>
                <strong
                  className={cn(
                    "font-semibold",
                    idx === 0
                      ? "text-[var(--ink-vermilion)]"
                      : idx === 1
                        ? "text-[var(--ink-indigo)]"
                        : "text-[var(--ink-sage)]",
                  )}
                >
                  {s.value}
                </strong>{" "}
                <span>{s.label}</span>
              </span>
            ))}
          </div>

          <span className="hidden font-mono text-[9px] uppercase tracking-[0.24em] text-[var(--ink-ochre)] lg:inline">
            PRINTED FOR SLOW READING · {profile.slogan}
          </span>

          <button
            type="button"
            onClick={() => {
              playSound("click");
              onEnterCommunity();
            }}
            className="inline-flex items-center gap-1 font-serif text-[11.5px] font-semibold text-[var(--ink-plum)] underline decoration-current/35 underline-offset-4 transition-opacity hover:opacity-80"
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
        <EditionStrip/>
        </>}
      </header>

      {mode==="速览"?<ReadingBrief key={requested.serial} initialTopic={requested.topic} entries={entries} select={select}
        onOpenSearch={onOpenSearch} onSelectEntry={onSelectEntry}/>:mode!=="报刊"?<Discovery key={requested.serial} initialTopic={requested.topic} mode={mode} select={select} entries={entries}
        onOpenSearch={onOpenSearch} onSelectEntry={onSelectEntry} onJumpSection={onJumpSection}
        onEnterCommunity={onEnterCommunity}/>:<>
      {/* 4. 灵活分区框选的高密度复古报刊头版：取消一条竖线到底，各专栏独立框选、错落有致 */}
      <div className="mx-auto grid w-full grid-cols-1 gap-4 px-3 py-4 sm:px-5 md:px-7 lg:grid-cols-12 lg:items-start lg:gap-4">
        {/* 左栏（3 列）：独立的「简讯电报框」+ 独立的「双线编者按框」 */}
        <aside
          aria-label="头版简讯与编者按"
          className="order-2 flex flex-col gap-3.5 lg:order-1 lg:col-span-3"
        >
          <div className="border border-[var(--ink-rule)] border-t-2 border-t-[var(--ink-ochre)] bg-card/20 p-3">
            <div className="flex items-center justify-between border-b border-[var(--ink-rule)] pb-1 font-mono text-[9px] uppercase tracking-[0.22em]">
              <span className="font-semibold text-[var(--ink-ochre)]">BRIEF DISPATCHES</span>
              <span className="text-[var(--ink-meta)]">简讯 · 闪念</span>
            </div>

            {leftBriefs.length > 0 ? (
              <div className="divide-y divide-[var(--ink-rule)]">
                {leftBriefs.map((item) => {
                  const colKey = resolveEntryCollection(item);
                  const ink = getCollectionInk(colKey);
                  const snippet = extractPrintText(item, 150);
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
                      className="group cursor-pointer py-2 text-left last:pb-0.5"
                    >
                      <div className="flex items-center justify-between gap-1 font-mono text-[8.5px] uppercase tracking-[0.15em]">
                        <span className="font-semibold" style={{ color: ink.kicker }}>
                          {COLLECTION_MAP[colKey].title}
                        </span>
                        <span className="text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                      </div>
                      <h3
                        style={{ color: ink.headline }}
                        className="mt-0.5 line-clamp-2 font-serif text-[13px] font-bold leading-[1.3] transition-opacity group-hover:opacity-75"
                      >
                        {item.title}
                      </h3>
                      {showBody && (
                        <p
                          style={{ color: ink.body }}
                          className="mt-1 line-clamp-3 text-justify font-serif text-[11.5px] leading-[1.56]"
                        >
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

          {/* 独立双线精装框：报刊编者按 + 快捷入口 */}
          <div className="border border-[var(--ink-plum)]/40 bg-card/30 p-3.5 shadow-[inset_0_0_0_3px_var(--bg-canvas),inset_0_0_0_4px_var(--ink-rule)]">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--ink-plum)]">
              COLOPHON · 编者按
            </p>
            <p className="mt-1.5 text-justify font-serif text-[11.5px] leading-[1.62] text-[var(--ink-body-warm)]">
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

          </div>
        </aside>

        {/* 中栏（5 列）：开敞式头版主头条 + 下方独立错落双区次头条 */}
        <div className="order-1 flex flex-col gap-3.5 lg:order-2 lg:col-span-5">
          {leadEntry ? (
            <article className="border-t-2 border-[var(--ink-vermilion)] border-b border-[var(--ink-rule)] pt-2 pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-1 font-mono text-[9px] uppercase tracking-[0.2em]">
                <span className="font-semibold text-[var(--ink-vermilion)]">
                  A1 LEAD · {COLLECTION_MAP[resolveEntryCollection(leadEntry)].title}
                </span>
                <span className="text-[var(--ink-ochre)]">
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
                <h2 className="mt-2 font-serif text-[clamp(1.8rem,3vw,2.55rem)] font-bold leading-[1.12] tracking-[-0.015em] text-[var(--ink-headline-warm)] transition-colors group-hover:text-[var(--ink-vermilion)] [text-wrap:balance]">
                  {leadEntry.title}
                </h2>

                {leadParagraphs.length > 1 && leadEntry.excerpt?.trim() && (
                  <p className="mt-1.5 border-b border-[var(--ink-rule)] pb-2 font-serif text-[13px] leading-snug text-[var(--ink-meta)]">
                    {leadEntry.excerpt}
                  </p>
                )}

                {/* 短导语时缩小图幅，长导语在图右与图下连续排印。 */}
                <div className="mt-3 flow-root">
                  {leadEntry.cover_url && (
                    <figure
                      className={cn(
                        "float-left mb-1 mr-3 w-[40%] overflow-hidden border border-[var(--ink-rule)] sm:mr-3.5",
                        compactLead ? "sm:w-[38%]" : "sm:w-[52%]",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={leadEntry.cover_url}
                        alt={leadEntry.title}
                        className={cn(
                          "print-reveal-img block h-auto w-full",
                          compactLead && "max-h-[110px] object-cover",
                        )}
                      />
                    </figure>
                  )}

                  {leadParagraphs.length > 0 && (
                    <div className="space-y-2 text-justify font-serif text-[13px] leading-[1.62] text-[var(--ink-body-warm)]">
                      {leadParagraphs.map((para, i) => (
                        <p key={i} className={cn(i === 0 && "font-medium text-[var(--ink-headline)]/90")}>
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-[var(--ink-rule)] pt-1.5 font-mono text-[9px] tracking-[0.14em]">
                  <span className="text-[var(--ink-ochre)]">BY {profile.name.toUpperCase()}</span>
                  <span className="text-[var(--ink-indigo)]">
                    {!user && !isPublicEntry(leadEntry) ? "可先试读 · 全文需登录" : leadEntry.tags[0] ? `#${leadEntry.tags[0]}` : "PAGE A1"}
                  </span>
                </div>
              </div>
            </article>
          ) : (
            <div className="border-y border-[var(--ink-rule)] py-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[var(--ink-vermilion)]">
                A1 · EDITORIAL MANIFESTO
              </p>
              <h2 className="mt-2 font-serif text-[clamp(1.85rem,3vw,2.6rem)] font-bold leading-[1.15] text-[var(--ink-headline-warm)]">
                {profile.slogan}
              </h2>
            </div>
          )}

          {/* 次头条独立双区：左侧天头地脚开栏，右侧微底色框选，各自按栏目套色 */}
          {secondaryEntries.length > 0 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {secondaryEntries.map((item, idx) => {
                const colKey = resolveEntryCollection(item);
                const ink = getCollectionInk(colKey);
                const body = extractPrintText(item, 280);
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
                        playSound("click");
                        onSelectEntry?.(item);
                      }
                    }}
                    style={idx === 0 ? { borderTopColor: ink.rule } : undefined}
                    className={cn(
                      "group cursor-pointer",
                      idx === 0
                        ? "border-t-2 border-b border-b-[var(--ink-rule)] py-2.5"
                        : "border border-[var(--ink-rule)] bg-[var(--ink-headline)]/[0.03] p-3",
                    )}
                  >
                    <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.16em]">
                      <span className="font-semibold" style={{ color: ink.kicker }}>
                        {COLLECTION_MAP[colKey].title}
                      </span>
                      <span className="text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                    </div>
                    <h3
                      style={{ color: ink.headline }}
                      className="mt-1 line-clamp-2 font-serif text-[15.5px] font-bold leading-[1.24] transition-opacity group-hover:opacity-75"
                    >
                      {item.title}
                    </h3>
                    {showBody && (
                      <p
                        style={{ color: ink.body }}
                        className="mt-1.5 line-clamp-6 text-justify font-serif text-[11.5px] leading-[1.62]"
                      >
                        {body}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
          <FrontTopics />
          {columnNotes.length > 0 && (
            <section aria-label="头版随笔选读" className="border-y border-[var(--ink-rule)]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--ink-rule)] py-1.5 font-mono text-[9px] tracking-[0.16em]">
                <h3 className="font-semibold text-[var(--ink-vermilion)]">ESSAY BRIEFS · 随笔选读</h3>
                <span className="text-[var(--ink-meta)]">A2</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-3.5">
                {columnNotes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="group min-w-0 border-b border-[var(--ink-rule)] py-2.5 text-left last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0"
                    onClick={() => {
                      playSound("click");
                      onSelectEntry?.(item);
                    }}
                  >
                    <span className="block font-mono text-[9px] tracking-[0.13em] text-[var(--ink-meta)]">{formatDate(item.created_at)}</span>
                    <span className="mt-1 line-clamp-2 font-serif text-[15px] font-bold leading-snug text-[var(--ink-headline-warm)] group-hover:text-[var(--ink-vermilion)]">
                      {item.title}
                    </span>
                    <span className="mt-1 line-clamp-3 font-serif text-[12px] leading-[1.62] text-[var(--ink-body-warm)]">{item.excerpt}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 右栏（4 列）：独立双线纪念框「每日人物」+ 下方独立补白专栏 */}
        <aside
          aria-label="每日人物专栏"
          className="order-3 flex flex-col gap-3.5 lg:col-span-4"
        >
          <div className="border border-[var(--ink-indigo)]/40 bg-card/30 p-3.5 shadow-[inset_0_0_0_3px_var(--bg-canvas),inset_0_0_0_4px_var(--ink-rule)]">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--ink-rule)] pb-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-indigo)]">
                  PORTRAIT IN FOCUS · {luminaireHeading}
                </span>
                {isAdmin && (
                  <Link
                    href="/admin/profile"
                    title="在后台编辑每日人物"
                    aria-label="在后台编辑每日人物"
                    className="inline-flex size-5 items-center justify-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-meta)] transition-colors hover:border-[var(--ink-indigo)] hover:text-[var(--ink-indigo)]"
                  >
                    <PenLine className="size-3" strokeWidth={1.7} />
                  </Link>
                )}
              </div>

              {luminaires.length > 1 && (
                <div className="flex items-center gap-1 font-mono text-[9px] text-[var(--ink-meta)]">
                  <span className="tabular-nums text-[var(--ink-indigo)]">
                    {String(activeIndex + 1).padStart(2, "0")}/{String(luminaires.length).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepLuminaire(-1)}
                    aria-label="上一位每日人物"
                    className="grid size-5 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-indigo)] hover:text-canvas"
                  >
                    <ChevronLeft className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLuminaire(1)}
                    aria-label="下一位每日人物"
                    className="grid size-5 place-items-center rounded-[2px] border border-[var(--ink-rule)] text-[var(--ink-headline)] transition-colors hover:bg-[var(--ink-indigo)] hover:text-canvas"
                  >
                    <ChevronRight className="size-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-2.5">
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
                            "leading-none text-[var(--ink-headline-indigo)]",
                            hasChineseChars(currentLuminaire.name)
                              ? "font-xingkai text-[clamp(1.85rem,2.9vw,2.4rem)] font-bold tracking-[0.04em]"
                              : "font-serif text-[clamp(1.65rem,2.5vw,2.15rem)] font-bold tracking-[-0.01em]",
                          )}
                        >
                          {currentLuminaire.name}
                        </h3>
                        {currentLuminaire.subtitle?.trim() && (
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-indigo)]">
                            {currentLuminaire.subtitle.trim()}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 text-justify font-serif text-[12px] leading-[1.64] text-[var(--ink-body-cool)]">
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
                          className="mt-2 cursor-pointer border-t border-dashed border-[var(--ink-rule)] pt-2 transition-colors hover:text-[var(--ink-headline-indigo)]"
                        >
                          <p className="line-clamp-4 text-justify font-serif text-[11.5px] leading-[1.6] text-[var(--ink-meta)]">
                            {extractPrintText(linkedLuminaireEntry, 260)}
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
                      <h3 className="font-serif text-xl font-bold text-[var(--ink-headline-indigo)]">
                        {profile.name}
                      </h3>
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[var(--ink-indigo)]">
                        EDITOR&apos;S PORTRAIT
                      </span>
                    </div>
                    <p className="mt-2 text-justify font-serif text-[12px] leading-[1.64] text-[var(--ink-body-cool)]">
                      在这里留下一位值得铭记的人物肖像与生平注脚。
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 右栏下方独立专栏区：脱离人物框，按栏目套色印制 */}
          {rightExtraEntries.length > 0 && (
            <div className="divide-y divide-[var(--ink-rule)] border-t-2 border-[var(--ink-sage)] border-b border-b-[var(--ink-rule)]">
              {rightExtraEntries.map((item) => {
                const colKey = resolveEntryCollection(item);
                const ink = getCollectionInk(colKey);
                const text = extractPrintText(item, 240);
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
                      <span className="font-semibold" style={{ color: ink.kicker }}>
                        {COLLECTION_MAP[colKey].title}
                      </span>
                      <span className="text-[var(--ink-meta)]">
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                    <h4
                      style={{ color: ink.headline }}
                      className="mt-0.5 line-clamp-2 font-serif text-[14.5px] font-bold leading-[1.26] transition-opacity group-hover:opacity-75"
                    >
                      {item.title}
                    </h4>
                    {showBody && (
                      <p
                        style={{ color: ink.body }}
                        className="mt-1 line-clamp-4 text-justify font-serif text-[11.5px] leading-[1.58]"
                      >
                        {text}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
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
      </>}
    </section>
  );
}
