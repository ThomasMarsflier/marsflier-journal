"use client";

import { ChevronLeft, ChevronRight, PenLine } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { resolveEntryCollection } from "@/lib/collections";
import type { Entry, Profile } from "@/lib/types";

interface DailyLuminaireShowcaseProps {
  entries: Entry[];
  profile: Profile;
  onSelectEntry: (entry: Entry) => void;
}

type ContrastTone = "light-text" | "dark-text";

interface ContrastState {
  nameTone: ContrastTone;
  introTone: ContrastTone;
}

const DEFAULT_CONTRAST: ContrastState = {
  nameTone: "light-text",
  introTone: "light-text",
};

function hasChineseChars(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

/** 按当天本地日期稳定轮换每日人物索引 */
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

/**
 * 采样照片指定区域的 Rec. 709 平均亮度，自动决定该区域文字用深墨还是象牙白
 */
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

    // 姓名区域：照片中左偏下区域
    const nameLum = avgLumInBox(1, 14, 7, 13);
    // 底部文字介绍区域：照片底部横带
    const introLum = avgLumInBox(1, 21, 12, 16);

    return {
      nameTone: nameLum > 0.56 ? "dark-text" : "light-text",
      introTone: introLum > 0.56 ? "dark-text" : "light-text",
    };
  } catch {
    // 跨域图片未返回 CORS 头时安全回退为高对比象牙白
    return DEFAULT_CONTRAST;
  }
}

/**
 * 第 1 屏与第 2 屏之间的「每日人物 · Daily Luminaire」电影级无边框展映区：
 * - 顶部居中大气自定义标题（Apple TV+ 风格，可在后台 /admin/profile 自定义）
 * - 主画面极简无边框全幅肖像（支持桌面端左右邻片微露与无缝切换）
 * - 人物姓名自动选用大号粗体行楷（中文）或花体（英文），无任何边框与底框
 * - 底部无边框人物文字介绍区 + 点击直达人物小传
 * - 姓名区与底部介绍区各自独立采样照片背景亮度，自动切换深墨/象牙白高对比度
 */
export function DailyLuminaireShowcase({
  entries,
  profile,
  onSelectEntry,
}: DailyLuminaireShowcaseProps) {
  const { isAdmin } = useReaderAuth();

  const luminaires = useMemo(() => {
    const figures = entries.filter(
      (item) => resolveEntryCollection(item) === "figures" && Boolean(item.cover_url),
    );
    if (figures.length > 0) return figures;
    // 若尚未录入带封面的人物档案，则优雅回退至任意带封面作品，确保展映区始终大气完整
    return entries.filter((item) => Boolean(item.cover_url)).slice(0, 6);
  }, [entries]);

  const [offset, setOffset] = useState(0);
  const [contrastMap, setContrastMap] = useState<Record<string, ContrastState>>({});

  const baseIdx = useMemo(() => getDailySeedIndex(luminaires.length), [luminaires.length]);
  const activeIndex =
    luminaires.length > 0
      ? ((baseIdx + offset) % luminaires.length + luminaires.length) % luminaires.length
      : 0;

  const current = luminaires[activeIndex];
  const prevItem =
    luminaires.length > 1
      ? luminaires[(activeIndex - 1 + luminaires.length) % luminaires.length]
      : null;
  const nextItem =
    luminaires.length > 1 ? luminaires[(activeIndex + 1) % luminaires.length] : null;

  const handleImageLoad = useCallback(
    (entryId: string, img: HTMLImageElement) => {
      const sampled = sampleImageContrast(img);
      setContrastMap((prev) => {
        const existing = prev[entryId];
        if (
          existing &&
          existing.nameTone === sampled.nameTone &&
          existing.introTone === sampled.introTone
        ) {
          return prev;
        }
        return { ...prev, [entryId]: sampled };
      });
    },
    [],
  );

  if (!current || !current.cover_url) return null;

  const heading = profile.daily_figure_heading?.trim() || "每日人物。";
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
  const nameIsDark = contrast.nameTone === "dark-text";
  const introIsDark = contrast.introTone === "dark-text";

  return (
    <section
      aria-label="每日人物"
      className="relative z-[5] w-full overflow-hidden bg-canvas py-14 sm:py-20"
    >
      {/* 顶部 Apple 风格居中大标题（支持后台自定义） */}
      <div className="mx-auto mb-7 flex max-w-[1160px] flex-col items-center px-5 text-center sm:mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-muted">
          DAILY LUMINAIRE · {todayLabel}
        </p>
        <div className="relative mt-2.5 inline-flex items-center gap-3">
          <h2 className="font-display text-[clamp(2rem,4.6vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.025em] text-ink">
            {heading}
          </h2>
          {isAdmin && (
            <Link
              href="/admin/profile"
              title="自定义每日人物顶部文字"
              aria-label="自定义每日人物顶部文字"
              className="grid size-7 place-items-center rounded-full text-muted opacity-55 transition-opacity hover:text-accent hover:opacity-100"
            >
              <PenLine className="size-3.5" strokeWidth={1.7} />
            </Link>
          )}
        </div>
      </div>

      {/* 电影级无边框宽画幅舞台 + 桌面端左右邻片微露 */}
      <div className="relative flex w-full items-center justify-center">
        {/* 左侧邻片微露（仅桌面大屏显示） */}
        {prevItem?.cover_url && (
          <button
            type="button"
            onClick={() => setOffset((o) => o - 1)}
            aria-label={`查看上一位人物：${prevItem.title}`}
            className="group relative mr-4 hidden h-[440px] w-[14vw] max-w-[200px] shrink-0 overflow-hidden opacity-45 transition-opacity duration-500 hover:opacity-80 xl:block"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={prevItem.cover_url}
              alt={prevItem.title}
              loading="lazy"
              decoding="async"
              className="size-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-canvas/80 via-transparent to-transparent" />
          </button>
        )}

        {/* 主人物全幅无边框照片 */}
        <div className="group/stage relative w-[94vw] max-w-[1140px] shrink-0 overflow-hidden bg-black/5">
          <div
            onClick={() => onSelectEntry(current)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectEntry(current);
              }
            }}
            className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden sm:aspect-[16/9]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={current.id}
              src={current.cover_url}
              alt={current.title}
              crossOrigin="anonymous"
              loading="lazy"
              decoding="async"
              onLoad={(e) => handleImageLoad(current.id, e.currentTarget)}
              className="size-full object-cover object-[center_22%] transition-transform duration-1000 ease-out group-hover/stage:scale-[1.025]"
            />

            {/* 极轻无边框自适应底雾：仅在文字背后提供自然过渡，完全没有框线感 */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] transition-colors duration-700"
              style={{
                background: introIsDark
                  ? "linear-gradient(to top, rgba(250,248,244,0.68) 0%, rgba(250,248,244,0.28) 46%, transparent 100%)"
                  : "linear-gradient(to top, rgba(8,8,12,0.72) 0%, rgba(8,8,12,0.26) 52%, transparent 100%)",
              }}
            />

            {/* 大气无边框行楷/花体人物姓名（自动根据照片背景调整对比度） */}
            <div className="pointer-events-none absolute inset-x-6 bottom-[112px] sm:inset-x-12 sm:bottom-[104px] md:inset-x-14 md:bottom-[112px]">
              <h3
                className={
                  isChineseName
                    ? "font-xingkai max-w-[85%] text-[clamp(3.1rem,8.2vw,6.4rem)] font-bold leading-[1.05] tracking-[0.04em] transition-colors duration-500"
                    : "font-script max-w-[85%] text-[clamp(3.6rem,9vw,7.4rem)] font-normal leading-[1.02] tracking-[0.02em] transition-colors duration-500"
                }
                style={{
                  color: nameIsDark ? "#111216" : "#FAF8F4",
                  textShadow: nameIsDark
                    ? "0 2px 28px rgba(255,255,255,0.62), 0 1px 4px rgba(255,255,255,0.45)"
                    : "0 6px 36px rgba(0,0,0,0.58), 0 2px 10px rgba(0,0,0,0.42)",
                }}
              >
                {current.title}
              </h3>
            </div>

            {/* 底部无边框人物文字介绍区（独立自适应对比度） */}
            <div className="absolute inset-x-6 bottom-6 flex flex-col gap-2.5 sm:inset-x-12 sm:bottom-8 sm:flex-row sm:items-end sm:justify-between md:inset-x-14">
              <div className="flex flex-col gap-2 sm:max-w-[78%] sm:flex-row sm:items-center sm:gap-4">
                <span
                  className="inline-flex w-fit shrink-0 items-center rounded-full px-4 py-1.5 text-[12.5px] font-medium tracking-wide transition-all duration-300 group-hover/stage:scale-[1.03]"
                  style={{
                    backgroundColor: introIsDark
                      ? "rgba(17,18,22,0.88)"
                      : "rgba(250,248,244,0.92)",
                    color: introIsDark ? "#FAF8F4" : "#111216",
                  }}
                >
                  阅读小传
                </span>

                <p
                  className="line-clamp-2 text-[13.5px] leading-relaxed transition-colors duration-500 sm:text-[15px]"
                  style={{
                    color: introIsDark
                      ? "rgba(17,18,22,0.9)"
                      : "rgba(250,248,244,0.92)",
                    textShadow: introIsDark
                      ? "0 1px 16px rgba(255,255,255,0.55)"
                      : "0 2px 18px rgba(0,0,0,0.6)",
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

              {/* 右下极简切换箭头（仅在多位人物时出现） */}
              {luminaires.length > 1 && (
                <div
                  className="hidden shrink-0 items-center gap-1.5 sm:flex"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setOffset((o) => o - 1)}
                    aria-label="上一位人物"
                    className="grid size-8 place-items-center rounded-full transition-colors"
                    style={{
                      backgroundColor: introIsDark
                        ? "rgba(17,18,22,0.14)"
                        : "rgba(255,255,255,0.18)",
                      color: introIsDark ? "#111216" : "#FAF8F4",
                    }}
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOffset((o) => o + 1)}
                    aria-label="下一位人物"
                    className="grid size-8 place-items-center rounded-full transition-colors"
                    style={{
                      backgroundColor: introIsDark
                        ? "rgba(17,18,22,0.14)"
                        : "rgba(255,255,255,0.18)",
                      color: introIsDark ? "#111216" : "#FAF8F4",
                    }}
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 右侧邻片微露（仅桌面大屏显示） */}
        {nextItem?.cover_url && (
          <button
            type="button"
            onClick={() => setOffset((o) => o + 1)}
            aria-label={`查看下一位人物：${nextItem.title}`}
            className="group relative ml-4 hidden h-[440px] w-[14vw] max-w-[200px] shrink-0 overflow-hidden opacity-45 transition-opacity duration-500 hover:opacity-80 xl:block"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={nextItem.cover_url}
              alt={nextItem.title}
              loading="lazy"
              decoding="async"
              className="size-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-canvas/80 via-transparent to-transparent" />
          </button>
        )}
      </div>

      {/* 底部极简圆点指示器（多人物时支持点击切换，移动端同样便捷） */}
      {luminaires.length > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          {luminaires.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`切换到 ${item.title}`}
                onClick={() => setOffset(idx - baseIdx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active
                    ? "w-6 bg-ink"
                    : "w-1.5 bg-ink/25 hover:bg-ink/50"
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
