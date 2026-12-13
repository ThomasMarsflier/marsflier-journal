"use client";

import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight, MessageSquareText, PenLine, Plus } from "lucide-react";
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
import type { DailyLuminaireItem, Entry, Profile } from "@/lib/types";

interface DailyLuminaireShowcaseProps {
  sectionRef: RefObject<HTMLElement | null>;
  nextSectionRef: RefObject<HTMLElement | null>;
  entries: Entry[];
  profile: Profile;
  onSelectEntry: (entry: Entry) => void;
}

type ContrastTone = "light-text" | "dark-text";

interface ImageMetrics {
  topTone: ContrastTone;
  nameTone: ContrastTone;
  introTone: ContrastTone;
  isPortrait: boolean;
}

const DEFAULT_METRICS: ImageMetrics = {
  topTone: "light-text",
  nameTone: "light-text",
  introTone: "light-text",
  isPortrait: false,
};

interface WhisperItem {
  id: string;
  text: string;
  author?: string;
}

const AUTO_ADVANCE_MS = 10_000;

const SHOWCASE_CSS = `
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

/* 竖屏照片专属：3D 立体缓慢转动 + 浮空呼吸 + 表面流光 */
@keyframes luminaire-portrait-3d {
  0% {
    transform: rotateY(-15deg) rotateX(3deg) translateY(0px);
  }
  25% {
    transform: rotateY(0deg) rotateX(-2deg) translateY(-10px);
  }
  50% {
    transform: rotateY(15deg) rotateX(2.5deg) translateY(-3px);
  }
  75% {
    transform: rotateY(0deg) rotateX(-2.5deg) translateY(-12px);
  }
  100% {
    transform: rotateY(-15deg) rotateX(3deg) translateY(0px);
  }
}
@keyframes luminaire-sheen {
  0%, 100% {
    opacity: 0.14;
    transform: translateX(-28%) skewX(-18deg);
  }
  50% {
    opacity: 0.34;
    transform: translateX(36%) skewX(-18deg);
  }
}
.luminaire-3d-stage {
  perspective: 1650px;
  perspective-origin: 50% 48%;
}
.luminaire-3d-card {
  transform-style: preserve-3d;
  will-change: transform;
  animation: luminaire-portrait-3d 12s ease-in-out infinite;
}
.luminaire-3d-sheen {
  animation: luminaire-sheen 12s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .luminaire-whisper,
  .luminaire-dot-fill,
  .luminaire-3d-card,
  .luminaire-3d-sheen {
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

function analyzeImage(img: HTMLImageElement): ImageMetrics {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!nw || !nh) return DEFAULT_METRICS;
  const isPortrait = nh > nw * 1.05;

  // 竖屏模式采用暗化柔焦氛围底图，统一使用高对比象牙白字色
  if (isPortrait) {
    return {
      topTone: "light-text",
      nameTone: "light-text",
      introTone: "light-text",
      isPortrait: true,
    };
  }

  try {
    const canvas = document.createElement("canvas");
    const W = 24;
    const H = 16;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { ...DEFAULT_METRICS, isPortrait };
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
      isPortrait: false,
    };
  } catch {
    return { ...DEFAULT_METRICS, isPortrait };
  }
}

function buildWhispers(
  item: DailyLuminaireItem,
  comments: { id: string; author_name: string; body: string }[],
): WhisperItem[] {
  const list: WhisperItem[] = [];

  for (const line of item.danmaku ?? []) {
    const trimmed = line.trim();
    if (trimmed) {
      list.push({ id: `d-${item.id}-${list.length}`, text: trimmed });
    }
  }

  for (const c of comments.slice(0, 5)) {
    const body = c.body.trim();
    if (body) {
      list.push({
        id: `c-${c.id}`,
        text: body.length > 36 ? `${body.slice(0, 35)}…` : body,
        author: c.author_name,
      });
    }
  }

  if (item.subtitle?.trim()) {
    list.push({ id: `sub-${item.id}`, text: item.subtitle.trim() });
  }

  const introParts = (item.intro || "")
    .split(/[。！？!?\n；;]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  introParts.slice(0, 4).forEach((s, idx) => {
    list.push({
      id: `in-${item.id}-${idx}`,
      text: s.length > 32 ? `${s.slice(0, 31)}…` : s,
    });
  });

  if (list.length === 0) {
    list.push(
      { id: `fb-1-${item.id}`, text: `${item.name} · Daily Luminaire` },
      { id: `fb-2-${item.id}`, text: "A quiet portrait in the digital garden." },
    );
  }

  return list.slice(0, 8);
}

/**
 * 全屏沉浸式「Daily Luminaire」独立页面（位于第 1 屏与第 2 屏门厅之间）：
 * - 完全由创作者在后台 /admin/profile 自由上传与编排，不再默认读取画廊名人卡片
 * - 横屏照片：全幅无边框电影展映，自动按区域采样对比度
 * - 竖屏照片：自动切换为「3D 立体缓慢转动」悬浮艺术画框 + 同色调柔焦沉浸背景
 * - 每 10 秒自动轮播，支持触控板左右滑动、手机左右轻扫、精致底部上浮弹幕与同款幕布景深过渡
 */
export function DailyLuminaireShowcase({
  sectionRef,
  nextSectionRef,
  entries,
  profile,
  onSelectEntry,
}: DailyLuminaireShowcaseProps) {
  const { isAdmin } = useReaderAuth();

  // 仅读取创作者自由配置的每日人物，绝不默认展示画廊名人卡片
  const luminaires = useMemo(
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

  const [offset, setOffset] = useState(0);
  const [baseIdx, setBaseIdx] = useState(0);
  const [todayLabel, setTodayLabel] = useState("");
  const [cycleTick, setCycleTick] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [danmakuOn, setDanmakuOn] = useState(true);
  const [metricsMap, setMetricsMap] = useState<Record<string, ImageMetrics>>({});
  const [commentsCache, setCommentsCache] = useState<
    Record<string, { id: string; author_name: string; body: string }[]>
  >({});

  const wheelLockRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Next.js 16 cacheComponents 下禁止在渲染阶段同步调用 new Date()，移至客户端挂载后计算当日索引与日期
  useEffect(() => {
    const id = window.setTimeout(() => {
      setBaseIdx(getDailySeedIndex(luminaires.length));
      setTodayLabel(formatTodayLabel());
    }, 0);
    return () => window.clearTimeout(id);
  }, [luminaires.length]);

  const activeIndex =
    luminaires.length > 0
      ? ((baseIdx + offset) % luminaires.length + luminaires.length) % luminaires.length
      : 0;
  const current = luminaires[activeIndex];

  const stepSlide = useCallback((delta: number) => {
    setOffset((o) => o + delta);
    setCycleTick((t) => t + 1);
  }, []);

  // 绑定下一屏（第 2 屏门厅）从底部升起时的电影景深退场动画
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

  // 10 秒自动切换一次
  useEffect(() => {
    if (!isVisible || luminaires.length <= 1) return;
    const timer = window.setInterval(() => {
      setOffset((o) => o + 1);
      setCycleTick((t) => t + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isVisible, luminaires.length, cycleTick]);

  // 触控板双指左右滑动切换人物
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || luminaires.length <= 1) return;

    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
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

  // 若该人物关联了站内文章，懒加载精选留言用于弹幕
  useEffect(() => {
    if (!isVisible || !current?.link_slug) return;
    const slug = current.link_slug;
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

  const handleImageLoad = useCallback((itemId: string, img: HTMLImageElement) => {
    const analyzed = analyzeImage(img);
    setMetricsMap((prev) => {
      const existing = prev[itemId];
      if (
        existing &&
        existing.isPortrait === analyzed.isPortrait &&
        existing.topTone === analyzed.topTone &&
        existing.nameTone === analyzed.nameTone &&
        existing.introTone === analyzed.introTone
      ) {
        return prev;
      }
      return { ...prev, [itemId]: analyzed };
    });
  }, []);

  const whispers = useMemo(() => {
    if (!current) return [];
    const comments = current.link_slug ? commentsCache[current.link_slug] ?? [] : [];
    return buildWhispers(current, comments);
  }, [current, commentsCache]);

  const rawHeading = profile.daily_figure_heading?.trim();
  const heading =
    !rawHeading || rawHeading === "每日人物。" ? "Daily Luminaire." : rawHeading;

  // 未配置任何自定义人物时：访客完全隐藏；创作者看到极简引导入口
  if (!current) {
    if (!isAdmin) return null;
    return (
      <section
        ref={sectionRef}
        id="daily-luminaire"
        aria-label="Daily Luminaire"
        className="sticky top-0 z-[8] flex h-[100svh] min-h-[560px] w-full flex-col items-center justify-center rounded-t-[28px] bg-canvas px-6 text-center shadow-[0_-24px_80px_rgba(0,0,0,0.35)] sm:rounded-t-[32px]"
      >
        <p className="font-mono text-[10.5px] uppercase tracking-[0.34em] text-muted">
          {todayLabel ? `${todayLabel} · ` : ""}CREATOR STUDIO
        </p>
        <h2
          className={
            hasChineseChars(heading)
              ? "font-xingkai mt-3 text-[clamp(2.4rem,5.4vw,4rem)] font-bold tracking-[0.06em] text-ink"
              : "font-display mt-3 text-[clamp(2.2rem,5vw,3.6rem)] font-bold tracking-[-0.025em] text-ink"
          }
        >
          {heading}
        </h2>
        <p className="mt-3 max-w-md text-[14px] leading-relaxed text-muted">
          此独立全屏页面不会默认读取画廊名人卡片。前往后台自由上传照片（横图全屏，竖图自动启用 3D 立体旋转）、撰写人物简介与自定义弹幕。
        </p>
        <Link
          href="/admin/profile"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-[13.5px] font-medium text-canvas transition-transform hover:scale-[1.03]"
        >
          <Plus className="size-4" strokeWidth={2} />
          <span>前往扉页设置添加每日人物</span>
        </Link>
      </section>
    );
  }

  const linkedEntry = current.link_slug ? entriesBySlug.get(current.link_slug) : undefined;
  const isChineseName = hasChineseChars(current.name);
  const metrics = metricsMap[current.id] ?? DEFAULT_METRICS;
  const isPortrait = metrics.isPortrait;
  const topIsDark = metrics.topTone === "dark-text";
  const nameIsDark = metrics.nameTone === "dark-text";
  const introIsDark = metrics.introTone === "dark-text";

  const lanePositions = isPortrait
    ? ["58%", "70%", "62%", "76%"]
    : ["54%", "66%", "46%", "72%"];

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
      <style>{SHOWCASE_CSS}</style>

      {/* 背景层：横屏直接全幅电影写真；竖屏则铺开同色调深柔焦氛围底图 + 中央 3D 立体旋转竖屏画框 */}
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
              src={current.photo_url}
              alt={current.name}
              crossOrigin="anonymous"
              decoding="async"
              onLoad={(e) => handleImageLoad(current.id, e.currentTarget)}
              className={
                isPortrait
                  ? "size-full scale-110 object-cover object-center opacity-45 blur-[42px] saturate-125"
                  : "size-full object-cover object-[center_20%]"
              }
            />
            {isPortrait && (
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(12,12,18,0.18)_0%,rgba(6,6,10,0.78)_100%)]" />
            )}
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
              : "linear-gradient(to top, rgba(8,8,12,0.8) 0%, rgba(8,8,12,0.28) 54%, transparent 100%)",
          }}
        />
      </motion.div>

      {/* 竖屏照片专属：中央 3D 立体缓慢转动悬浮艺术画框（无边框、带立体光影与流光） */}
      {isPortrait && (
        <motion.div
          style={{ opacity: bgOpacity, scale: bgScale }}
          className="luminaire-3d-stage pointer-events-none absolute inset-0 z-[4] flex items-center justify-center px-6 pb-20 pt-20 sm:pb-16 sm:pt-16"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`portrait-3d-${current.id}`}
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -18 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="luminaire-3d-card relative h-[52vh] max-h-[580px] w-fit max-w-[84vw] sm:h-[60vh] md:h-[64vh]"
            >
              {/* 立体纵深柔影 */}
              <div
                aria-hidden
                className="absolute -inset-6 -z-10 rounded-[36px] bg-[radial-gradient(circle_at_50%_50%,color-mix(in_srgb,var(--accent)_28%,rgba(255,255,255,0.12)),transparent_70%)] blur-2xl"
                style={{ transform: "translateZ(-60px)" }}
              />

              {/* 无边框竖屏写真主体（按原图真实比例完整展示，永不截断） */}
              <div className="relative h-full w-fit overflow-hidden rounded-[20px] shadow-[0_42px_96px_-20px_rgba(0,0,0,0.78),0_0_0_1px_rgba(255,255,255,0.12)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.photo_url}
                  alt={current.name}
                  decoding="async"
                  className="block h-full w-auto max-w-[84vw] object-contain"
                />
                {/* 随 3D 转动掠过画面的柔和镜面流光 */}
                <div
                  aria-hidden
                  className="luminaire-3d-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-[75%] bg-gradient-to-r from-transparent via-white/30 to-transparent"
                />
                {/* 底部极细景深暗角 */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/5" />
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}

      {/* 下一屏升起时的柔和暗幕压深 */}
      <motion.div
        aria-hidden
        style={{ opacity: curtainScrimOpacity }}
        className="pointer-events-none absolute inset-0 z-[6] bg-[#06060A]"
      />

      {/* 精致上浮弹幕层 */}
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
                      : "rgba(12, 12, 16, 0.36)",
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

      {/* 顶部区域：Apple 风格居中英文大标题 */}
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
          {todayLabel ? `${todayLabel} · ` : ""}
          {isPortrait ? "3D PORTRAIT STAGE" : "TRACKPAD SWIPE TO EXPLORE"}
        </p>

        <div className="mt-2 inline-flex items-center gap-2.5">
          <h2
            className={
              hasChineseChars(heading)
                ? "font-xingkai text-[clamp(2.35rem,5.2vw,3.9rem)] font-bold leading-[1.08] tracking-[0.06em] transition-colors duration-500"
                : "font-display text-[clamp(2rem,4.5vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.025em] transition-colors duration-500"
            }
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
              title="自定义每日人物内容与照片"
              aria-label="自定义每日人物内容与照片"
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
            onClick={() => {
              if (linkedEntry) onSelectEntry(linkedEntry);
            }}
            role={linkedEntry ? "button" : undefined}
            tabIndex={linkedEntry ? 0 : undefined}
            onKeyDown={(e) => {
              if (linkedEntry && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onSelectEntry(linkedEntry);
              }
            }}
            className={linkedEntry ? "group cursor-pointer" : "group"}
          >
            <h3
              className={
                isChineseName
                  ? "font-xingkai max-w-[85%] text-[clamp(3.4rem,9vw,7.2rem)] font-bold leading-[1.03] tracking-[0.04em] transition-colors duration-500"
                  : "font-script max-w-[85%] text-[clamp(3.8rem,9.5vw,8rem)] font-normal leading-[1.02] tracking-[0.02em] transition-colors duration-500"
              }
              style={{
                color: nameIsDark ? "#111216" : "#FAF8F4",
                textShadow: nameIsDark
                  ? "0 2px 30px rgba(255,255,255,0.65), 0 1px 4px rgba(255,255,255,0.45)"
                  : "0 8px 40px rgba(0,0,0,0.62), 0 2px 10px rgba(0,0,0,0.45)",
              }}
            >
              {current.name}
            </h3>

            {/* 底部无边框介绍区 */}
            <div className="mt-4 flex flex-col gap-3 sm:mt-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-2.5 sm:max-w-[74%] sm:flex-row sm:items-center sm:gap-4">
                {linkedEntry && (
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
                )}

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
                  {current.subtitle?.trim() && (
                    <>
                      <strong className="font-semibold">{current.subtitle.trim()}</strong>
                      <span className="mx-2 opacity-65">·</span>
                    </>
                  )}
                  <span>{current.intro}</span>
                </p>
              </div>

              {/* 右下角：弹幕开关 + 左右切换按钮 */}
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
                  aria-label={`切换到 ${item.name}`}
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
