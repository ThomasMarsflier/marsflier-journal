"use client";

import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight, MessageSquareText, PenLine } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { resolveEntryCollection } from "@/lib/collections";
import type { Entry, Profile } from "@/lib/types";

interface DailyLuminaireShowcaseProps {
  sectionRef: RefObject<HTMLElement | null>;
  nextSectionRef: RefObject<HTMLElement | null>;
  entries: Entry[];
  profile: Profile;
  onSelectEntry: (entry: Entry) => void;
}

type ContrastTone = "light-text" | "dark-text";

interface ContrastState {
  topTone: ContrastTone;
  nameTone: ContrastTone;
  introTone: ContrastTone;
}

const DEFAULT_CONTRAST: ContrastState = {
  topTone: "light-text",
  nameTone: "light-text",
  introTone: "light-text",
};

interface WhisperItem {
  id: string;
  text: string;
  author?: string;
}

const AUTO_ADVANCE_MS = 10_000;

const DANMAKU_CSS = `
@keyframes luminaire-rise {
  0% {
    transform: translate3d(0, 104vh, 0);
    opacity: 0;
  }
  10% {
    opacity: 0.92;
  }
  84% {
    opacity: 0.88;
  }
  100% {
    transform: translate3d(0, -14vh, 0);
    opacity: 0;
  }
}
.luminaire-whisper {
  position: absolute;
  top: 0;
  will-change: transform, opacity;
  animation: luminaire-rise var(--w-dur, 14s) linear var(--w-delay, 0s) infinite;
}
@keyframes luminaire-progress {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
.luminaire-dot-fill {
  transform-origin: left center;
  animation: luminaire-progress 10s linear forwards;
}
@media (prefers-reduced-motion: reduce) {
  .luminaire-whisper,
  .luminaire-dot-fill {
    animation: none;
  }
}
`;

function hasChineseChars(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

function getDailySeedIndex(length: number): number {
  if (length <= 1) return 0;
  const now = new Date();
  const dayKey = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  return dayKey % length;
}

function formatTodayLabel(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}

function sampleImageContrast(img: HTMLImageElement): ContrastState {
  if (!img.naturalWidth || !img.naturalHeight) return DEFAULT_CONTRAST;
  try {
    const canvas = document.createElement("canvas");
    const W = 24;
    const H = 16;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return DEFAULT_CONTRAST;
    ctx.drawImage(img, 0, 0, W, H);
    const { data } = ctx.getImageData(0, 0, W, H);

    const avgLumInBox = (x0: number, x1: number, y0: number, y1: number) => {
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4;
          const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          sum += lum;
          count++;
        }
      }
      return count > 0 ? sum / count : 0.3;
    };

    const topLum = avgLumInBox(4, 20, 0, 4);
    const nameLum = avgLumInBox(1, 14, 7, 13);
    const introLum = avgLumInBox(1, 21, 12, 16);

    return {
      topTone: topLum > 0.56 ? "dark-text" : "light-text",
      nameTone: nameLum > 0.56 ? "dark-text" : "light-text",
      introTone: introLum > 0.56 ? "dark-text" : "light-text",
    };
  } catch {
    return DEFAULT_CONTRAST;
  }
}

/** 从人物档案中提炼精致短句，与访客精选评论一起构成底部上浮弹幕 */
function buildEditorialWhispers(
  entry: Entry,
  comments: { id: string; author_name: string; body: string }[],
): WhisperItem[] {
  const list: WhisperItem[] = [];

  for (const c of comments.slice(0, 6)) {
    const body = c.body.trim();
    if (body) {
      list.push({
        id: `c-${c.id}`,
        text: body.length > 36 ? `${body.slice(0, 35)}…` : body,
        author: c.author_name,
      });
    }
  }

  const meta = (entry.meta ?? {}) as Record<string, unknown>;
  if (typeof meta.quote === "string" && meta.quote.trim()) {
    list.push({ id: `q-${entry.id}`, text: `“${meta.quote.trim()}”` });
  }
  if (typeof meta.role === "string" && meta.role.trim()) {
    list.push({ id: `r-${entry.id}`, text: meta.role.trim() });
  }
  if (typeof meta.era === "string" && meta.era.trim()) {
    list.push({ id: `e-${entry.id}`, text: meta.era.trim() });
  }

  // 将人物简介拆分为优雅的短句弹幕
  const excerptSentences = (entry.excerpt || "")
    .split(/[。！？!?\n；;]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  excerptSentences.slice(0, 4).forEach((s, idx) => {
    list.push({
      id: `ex-${entry.id}-${idx}`,
      text: s.length > 32 ? `${s.slice(0, 31)}…` : s,
    });
  });

  for (const tag of entry.tags.slice(0, 4)) {
    if (tag.trim()) {
      list.push({ id: `t-${entry.id}-${tag}`, text: `# ${tag.trim()}` });
    }
  }

  if (list.length === 0) {
    list.push(
      { id: "fb-1", text: `${entry.title} · Daily Luminaire` },
      { id: "fb-2", text: "A quiet portrait in the digital garden." },
    );
  }

  return list.slice(0, 8);
}

/**
 * 全屏沉浸式「Daily Luminaire」独立页面（位于第 1 屏与第 2 屏门厅之间）：
 * - 全屏 100svh sticky 舞台 + 与第 2 屏门厅一致的电影景深退场过渡动画
 * - 支持创作者在后台自由勾选展示哪些人物（未勾选时自动轮播全部名人集）
 * - 每 10 秒自动平滑切换；支持触控板双指左右滑动、手机左右滑动、键盘方向键与圆点切换
 * - 姓名采用无边框大号行楷/花体，顶部英文大标题、姓名区、底部无边框简介区三区独立自适应背景对比度
 * - 精致上浮弹幕从画面下方轻盈升起（融合访客精选留言与人物语录/标签）
 */
export function DailyLuminaireShowcase({
  sectionRef,
  nextSectionRef,
  entries,
  profile,
  onSelectEntry,
}: DailyLuminaireShowcaseProps) {
  const { isAdmin } = useReaderAuth();

  // 根据创作者后台勾选的 daily_figure_slugs 筛选并排序；未勾选时自动取全部带封面的名人集
  const luminaires = useMemo(() => {
    const withCover = entries.filter((item) => Boolean(item.cover_url));
    const configuredSlugs = profile.daily_figure_slugs ?? [];
    if (configuredSlugs.length > 0) {
      const bySlug = new Map(withCover.map((e) => [e.slug, e]));
      const picked = configuredSlugs
        .map((slug) => bySlug.get(slug))
        .filter((e): e is Entry => Boolean(e));
      if (picked.length > 0) return picked;
    }
    const figures = withCover.filter((item) => resolveEntryCollection(item) === "figures");
    if (figures.length > 0) return figures;
    return withCover.slice(0, 6);
  }, [entries, profile.daily_figure_slugs]);

  const [offset, setOffset] = useState(0);
  const [cycleTick, setCycleTick] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [danmakuOn, setDanmakuOn] = useState(true);
  const [contrastMap, setContrastMap] = useState<Record<string, ContrastState>>({});
  const [commentsCache, setCommentsCache] = useState<
    Record<string, { id: string; author_name: string; body: string }[]>
  >({});

  const wheelLockRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const baseIdx = useMemo(() => getDailySeedIndex(luminaires.length), [luminaires.length]);
  const activeIndex =
    luminaires.length > 0
      ? ((baseIdx + offset) % luminaires.length + luminaires.length) % luminaires.length
      : 0;
  const current = luminaires[activeIndex];

  const stepSlide = useCallback((delta: number) => {
    setOffset((o) => o + delta);
    setCycleTick((t) => t + 1);
  }, []);

  // 绑定下一屏（第 2 屏门厅）从底部升起时的电影景深退场动画（与第 2 屏完全一致）
  const { scrollYProgress: exitProgress } = useScroll({
    target: nextSectionRef,
    offset: ["start end", "start start"],
  });

  const bgScale = useTransform(exitProgress, [0, 1], [1, 0.93]);
  const bgOpacity = useTransform(exitProgress, [0, 0.85, 1], [1, 0.45, 0.18]);
  const uiOpacity = useTransform(exitProgress, [0, 0.45], [1, 0]);
  const uiY = useTransform(exitProgress, [0, 0.45], [0, -36]);
  const uiScale = useTransform(exitProgress, [0, 0.45], [1, 0.94]);
  const curtainScrimOpacity = useTransform(exitProgress, [0, 1], [0, 0.65]);

  // 视口可见性监听：仅在当前屏可见时运行 10 秒轮播与拉取弹幕
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setIsVisible(true), 0);
      return () => window.clearTimeout(id);
    }
    const obs = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [sectionRef]);

  // 10 秒自动切换一次（每次手动切换或离开视口自动重置计时）
  useEffect(() => {
    if (!isVisible || luminaires.length <= 1) return;
    const timer = window.setInterval(() => {
      setOffset((o) => o + 1);
      setCycleTick((t) => t + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isVisible, luminaires.length, cycleTick]);

  // 触控板左右滑动切换人物（原生 wheel 事件，带 650ms 防抖避免一次滑动连跳多张）
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || luminaires.length <= 1) return;

    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      // 仅拦截明显的横向触控板手势，纵向滚轮正常翻页
      if (absX > absY * 1.2 && absX > 20) {
        e.preventDefault();
        const now = Date.now();
        if (now - wheelLockRef.current < 650) return;
        wheelLockRef.current = now;
        stepSlide(e.deltaX > 0 ? 1 : -1);
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [sectionRef, luminaires.length, stepSlide]);

  // 懒加载当前人物的已审核精选留言用于上浮弹幕
  useEffect(() => {
    if (!isVisible || !current) return;
    const slug = current.slug;
    if (commentsCache[slug] !== undefined) return;
    let active = true;
    fetch(`/api/entries/${encodeURIComponent(slug)}/comments`)
      .then((res) => (res.ok ? res.json() : { comments: [] }))
      .then((data) => {
        if (!active) return;
        const rows = Array.isArray(data?.comments) ? data.comments : [];
        setCommentsCache((prev) => ({ ...prev, [slug]: rows }));
      })
      .catch(() => {
        if (active) setCommentsCache((prev) => ({ ...prev, [slug]: [] }));
      });
    return () => {
      active = false;
    };
  }, [isVisible, current, commentsCache]);

  const handleImageLoad = useCallback((entryId: string, img: HTMLImageElement) => {
    const sampled = sampleImageContrast(img);
    setContrastMap((prev) => {
      const existing = prev[entryId];
      if (
        existing &&
        existing.topTone === sampled.topTone &&
        existing.nameTone === sampled.nameTone &&
        existing.introTone === sampled.introTone
      ) {
        return prev;
      }
      return { ...prev, [entryId]: sampled };
    });
  }, []);

  const whispers = useMemo(() => {
    if (!current) return [];
    return buildEditorialWhispers(current, commentsCache[current.slug] ?? []);
  }, [current, commentsCache]);

  if (!current || !current.cover_url) return null;

  const rawHeading = profile.daily_figure_heading?.trim();
  const heading =
    !rawHeading || rawHeading === "每日人物。" ? "Daily Luminaire." : rawHeading;
  const todayLabel = formatTodayLabel();

  const meta = (current.meta ?? {}) as Record<string, unknown>;
  const roleText = typeof meta.role === "string" ? meta.role.trim() : "";
  const eraText = typeof meta.era === "string" ? meta.era.trim() : "";
  const subMeta = [roleText, eraText].filter(Boolean).join(" · ");
  const introText =
    current.excerpt?.trim() ||
    (typeof meta.quote === "string" ? meta.quote.trim() : "") ||
    "点击进入阅读完整人物档案与思想摘记。";

  const isChineseName = hasChineseChars(current.title);
  const contrast = contrastMap[current.id] ?? DEFAULT_CONTRAST;
  const topIsDark = contrast.topTone === "dark-text";
  const nameIsDark = contrast.nameTone === "dark-text";
  const introIsDark = contrast.introTone === "dark-text";

  // 4 条优雅错开的右侧垂直弹幕轨道，避免遮挡左下角的行楷/花体大名
  const lanePositions = ["54%", "66%", "46%", "72%"];

  return (
    <section
      ref={sectionRef}
      id="daily-luminaire"
      aria-label="Daily Luminaire"
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        const t = e.changedTouches[0];
        if (!start || !t || luminaires.length <= 1) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          stepSlide(dx < 0 ? 1 : -1);
        }
      }}
      className="sticky top-0 z-[8] flex h-[100svh] min-h-[620px] w-full flex-col justify-between overflow-hidden rounded-t-[28px] bg-[#0B0B0F] shadow-[0_-24px_80px_rgba(0,0,0,0.52)] select-none sm:rounded-t-[32px]"
    >
      <style>{DANMAKU_CSS}</style>

      {/* 全幅无边框电影写真背景（支持 10s 自动淡入淡出 + 退场景深缩放） */}
      <motion.div
        aria-hidden
        style={{ scale: bgScale, opacity: bgOpacity }}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden will-change-transform"
      >
        <AnimatePresence mode="sync">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 1.045 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.cover_url}
              alt={current.title}
              crossOrigin="anonymous"
              decoding="async"
              onLoad={(e) => handleImageLoad(current.id, e.currentTarget)}
              className="size-full object-cover object-[center_20%]"
            />
          </motion.div>
        </AnimatePresence>

        {/* 顶部极轻无边框自适应过渡雾 */}
        <div
          className="absolute inset-x-0 top-0 h-[28%] transition-colors duration-700"
          style={{
            background: topIsDark
              ? "linear-gradient(to bottom, rgba(250,248,244,0.5) 0%, transparent 100%)"
              : "linear-gradient(to bottom, rgba(8,8,12,0.58) 0%, transparent 100%)",
          }}
        />

        {/* 底部极轻无边框自适应过渡雾 */}
        <div
          className="absolute inset-x-0 bottom-0 h-[56%] transition-colors duration-700"
          style={{
            background: introIsDark
              ? "linear-gradient(to top, rgba(250,248,244,0.72) 0%, rgba(250,248,244,0.28) 48%, transparent 100%)"
              : "linear-gradient(to top, rgba(8,8,12,0.78) 0%, rgba(8,8,12,0.28) 54%, transparent 100%)",
          }}
        />
      </motion.div>

      {/* 下一屏升起时的柔和暗幕压深 */}
      <motion.div
        aria-hidden
        style={{ opacity: curtainScrimOpacity }}
        className="pointer-events-none absolute inset-0 z-[5] bg-[#06060A]"
      />

      {/* 精致上浮弹幕层：从页面下方轻盈浮起 */}
      {danmakuOn && isVisible && (
        <div
          key={`danmaku-${current.id}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[8] overflow-hidden"
        >
          {whispers.map((w, idx) => {
            const leftPos = lanePositions[idx % lanePositions.length];
            const duration = 13 + (idx % 4) * 2.6;
            const delay = idx * 2.1;
            return (
              <div
                key={w.id}
                className="luminaire-whisper max-w-[42vw] sm:max-w-[340px]"
                style={
                  {
                    left: leftPos,
                    ["--w-dur" as string]: `${duration}s`,
                    ["--w-delay" as string]: `${delay}s`,
                  } as React.CSSProperties
                }
              >
                <div
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 backdrop-blur-md"
                  style={{
                    backgroundColor: nameIsDark
                      ? "rgba(255, 255, 255, 0.36)"
                      : "rgba(12, 12, 16, 0.34)",
                    color: nameIsDark ? "rgba(17,18,22,0.9)" : "rgba(250,248,244,0.92)",
                    textShadow: nameIsDark
                      ? "0 1px 10px rgba(255,255,255,0.5)"
                      : "0 1px 12px rgba(0,0,0,0.65)",
                  }}
                >
                  <span className="text-[10px] text-accent">✦</span>
                  <span className="truncate font-serif text-[12.5px] italic tracking-[0.06em] sm:text-[13.5px]">
                    {w.text}
                  </span>
                  {w.author && (
                    <span className="hidden shrink-0 font-mono text-[9.5px] tracking-wider opacity-65 sm:inline">
                      — {w.author}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 顶部区域：Apple 风格居中英文大标题（自动对比度） */}
      <motion.header
        style={{ opacity: uiOpacity, y: uiY, scale: uiScale }}
        className="relative z-10 flex flex-col items-center px-6 pt-7 text-center sm:pt-10"
      >
        <p
          className="font-mono text-[10px] uppercase tracking-[0.34em] transition-colors duration-500"
          style={{
            color: topIsDark ? "rgba(17,18,22,0.7)" : "rgba(250,248,244,0.72)",
          }}
        >
          {todayLabel} · TRACKPAD SWIPE TO EXPLORE
        </p>

        <div className="mt-2 inline-flex items-center gap-2.5">
          <h2
            className="font-display text-[clamp(2rem,4.5vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.025em] transition-colors duration-500"
            style={{
              color: topIsDark ? "#111216" : "#FAF8F4",
              textShadow: topIsDark
                ? "0 2px 22px rgba(255,255,255,0.5)"
                : "0 4px 28px rgba(0,0,0,0.45)",
            }}
          >
            {heading}
          </h2>
          {isAdmin && (
            <Link
              href="/admin/profile"
              title="自定义每日人物标题与展示名单"
              aria-label="自定义每日人物标题与展示名单"
              className="grid size-7 place-items-center rounded-full opacity-60 transition-opacity hover:opacity-100"
              style={{ color: topIsDark ? "#111216" : "#FAF8F4" }}
            >
              <PenLine className="size-3.5" strokeWidth={1.7} />
            </Link>
          )}
        </div>
      </motion.header>

      {/* 底部沉浸信息层：大气无边框行楷/花体人名 + 无边框简介 + 切换与弹幕开关 */}
      <motion.div
        style={{ opacity: uiOpacity, y: uiY, scale: uiScale }}
        className="relative z-10 mx-auto w-full max-w-[1360px] px-6 pb-8 sm:px-12 sm:pb-11"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onSelectEntry(current)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectEntry(current);
              }
            }}
            className="group cursor-pointer"
          >
            <h3
              className={
                isChineseName
                  ? "font-xingkai max-w-[85%] text-[clamp(3.6rem,9.5vw,7.4rem)] font-bold leading-[1.03] tracking-[0.04em] transition-colors duration-500"
                  : "font-script max-w-[85%] text-[clamp(4rem,10vw,8.2rem)] font-normal leading-[1.02] tracking-[0.02em] transition-colors duration-500"
              }
              style={{
                color: nameIsDark ? "#111216" : "#FAF8F4",
                textShadow: nameIsDark
                  ? "0 2px 30px rgba(255,255,255,0.65), 0 1px 4px rgba(255,255,255,0.45)"
                  : "0 8px 40px rgba(0,0,0,0.62), 0 2px 10px rgba(0,0,0,0.45)",
              }}
            >
              {current.title}
            </h3>

            {/* 底部无边框介绍区 */}
            <div className="mt-4 flex flex-col gap-3 sm:mt-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-2.5 sm:max-w-[74%] sm:flex-row sm:items-center sm:gap-4">
                <span
                  className="inline-flex w-fit shrink-0 items-center rounded-full px-5 py-2 text-[13px] font-medium tracking-wide transition-transform duration-300 group-hover:scale-[1.04]"
                  style={{
                    backgroundColor: introIsDark
                      ? "rgba(17,18,22,0.9)"
                      : "rgba(250,248,244,0.94)",
                    color: introIsDark ? "#FAF8F4" : "#111216",
                  }}
                >
                  Read Story
                </span>

                <p
                  className="line-clamp-2 text-[14px] leading-relaxed transition-colors duration-500 sm:text-[15.5px]"
                  style={{
                    color: introIsDark
                      ? "rgba(17,18,22,0.92)"
                      : "rgba(250,248,244,0.94)",
                    textShadow: introIsDark
                      ? "0 1px 18px rgba(255,255,255,0.58)"
                      : "0 2px 20px rgba(0,0,0,0.65)",
                  }}
                >
                  {subMeta && (
                    <>
                      <strong className="font-semibold">{subMeta}</strong>
                      <span className="mx-2 opacity-65">·</span>
                    </>
                  )}
                  <span>{introText}</span>
                </p>
              </div>

              {/* 右下角：弹幕开关 + 左右切换按钮 + 10 秒轮播进度圆点 */}
              <div
                className="flex shrink-0 items-center gap-2.5 self-end"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setDanmakuOn((v) => !v)}
                  title={danmakuOn ? "隐藏上浮弹幕" : "显示上浮弹幕"}
                  aria-label={danmakuOn ? "隐藏上浮弹幕" : "显示上浮弹幕"}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-mono text-[10.5px] tracking-wider transition-opacity hover:opacity-100"
                  style={{
                    backgroundColor: introIsDark
                      ? "rgba(17,18,22,0.14)"
                      : "rgba(255,255,255,0.16)",
                    color: introIsDark ? "#111216" : "#FAF8F4",
                    opacity: danmakuOn ? 0.92 : 0.55,
                  }}
                >
                  <MessageSquareText className="size-3.5" strokeWidth={1.7} />
                  <span>{danmakuOn ? "弹幕开" : "弹幕关"}</span>
                </button>

                {luminaires.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepSlide(-1)}
                      aria-label="上一位人物"
                      className="grid size-8 place-items-center rounded-full transition-transform active:scale-95"
                      style={{
                        backgroundColor: introIsDark
                          ? "rgba(17,18,22,0.14)"
                          : "rgba(255,255,255,0.16)",
                        color: introIsDark ? "#111216" : "#FAF8F4",
                      }}
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSlide(1)}
                      aria-label="下一位人物"
                      className="grid size-8 place-items-center rounded-full transition-transform active:scale-95"
                      style={{
                        backgroundColor: introIsDark
                          ? "rgba(17,18,22,0.14)"
                          : "rgba(255,255,255,0.16)",
                        color: introIsDark ? "#111216" : "#FAF8F4",
                      }}
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* 底部 10 秒轮播进度指示条 */}
        {luminaires.length > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2">
            {luminaires.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`切换到 ${item.title}`}
                  onClick={() => {
                    setOffset(idx - baseIdx);
                    setCycleTick((t) => t + 1);
                  }}
                  className="relative h-1.5 overflow-hidden rounded-full transition-all duration-300"
                  style={{
                    width: active ? 32 : 7,
                    backgroundColor: introIsDark
                      ? "rgba(17,18,22,0.22)"
                      : "rgba(255,255,255,0.28)",
                  }}
                >
                  {active && isVisible && (
                    <span
                      key={`fill-${current.id}-${cycleTick}`}
                      className="luminaire-dot-fill absolute inset-0 rounded-full"
                      style={{
                        backgroundColor: introIsDark ? "#111216" : "#FAF8F4",
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </motion.div>
    </section>
  );
}
