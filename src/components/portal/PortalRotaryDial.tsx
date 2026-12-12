"use client";

import { motion, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { FILTERS } from "@/components/gallery/FloatingSidebar";
import type { GalleryFilter } from "@/lib/types";

const SHORT_LABELS: Partial<Record<GalleryFilter, string>> = {
  all: "全部",
  essay: "随笔",
  thought: "闪念",
  photo: "影像",
  media: "书影音",
  music: "音乐",
  bookshelf: "书架",
};

const SUB_LABELS: Partial<Record<GalleryFilter, string>> = {
  all: "ARCHIVE",
  essay: "ESSAYS",
  thought: "MEMOS",
  photo: "VISUALS",
  media: "CINEMA",
  music: "VINYL",
  bookshelf: "EX LIBRIS",
};

const ITEM_COUNT = FILTERS.length; // 7
const STEP_DEG = 26;

interface PortalRotaryDialProps {
  activeFilter: GalleryFilter;
  onActiveChange: (filter: GalleryFilter) => void;
  onEnterSection: (filter: GalleryFilter) => void;
  exitOpacity: MotionValue<number>;
  exitScale: MotionValue<number>;
}

/** 计算循环最短有符号下标差 (-3 .. +3) */
function shortestOffset(index: number, activeFloat: number, total: number): number {
  let diff = index - activeFloat;
  while (diff > total / 2) diff -= total;
  while (diff < -total / 2) diff += total;
  return diff;
}

export function PortalRotaryDial({
  activeFilter,
  onActiveChange,
  onEnterSection,
  exitOpacity,
  exitScale,
}: PortalRotaryDialProps) {
  const initialIdx = Math.max(
    0,
    FILTERS.findIndex((f) => f.key === activeFilter),
  );
  // 连续虚拟步进值，支持无限循环顺滑旋转
  const [virtualStep, setVirtualStep] = useState(initialIdx);
  // 默认收起隐藏，鼠标靠近左侧边缘或悬停在转盘上时自动滑出显现
  const [isOpen, setIsOpen] = useState(false);

  const dialContainerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const wheelAccumRef = useRef(0);
  const wheelLockRef = useRef(0);

  const openDial = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsOpen(true);
  }, []);

  const scheduleCloseDial = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      closeTimerRef.current = null;
    }, 360);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // 驱动外圈刻度盘同步旋转的弹簧角度
  const dialAngle = useSpring(-virtualStep * STEP_DEG, {
    stiffness: 220,
    damping: 26,
    mass: 0.78,
  });

  useEffect(() => {
    dialAngle.set(-virtualStep * STEP_DEG);
  }, [dialAngle, virtualStep]);

  const activeIndex = ((virtualStep % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
  const ActiveIcon = FILTERS[activeIndex].icon;

  // 同步外部视频背景切换
  useEffect(() => {
    const currentKey = FILTERS[activeIndex]?.key;
    if (currentKey && currentKey !== activeFilter) {
      onActiveChange(currentKey);
    }
  }, [activeFilter, activeIndex, onActiveChange]);

  const stepBy = useCallback((delta: number) => {
    setVirtualStep((prev) => prev + delta);
  }, []);

  const rotateToIndex = useCallback(
    (targetIdx: number) => {
      const diff = shortestOffset(targetIdx, activeIndex, ITEM_COUNT);
      if (diff === 0) {
        onEnterSection(FILTERS[targetIdx].key);
      } else {
        setVirtualStep((prev) => prev + Math.round(diff));
      }
    },
    [activeIndex, onEnterSection],
  );

  // 原生非 passive wheel 监听：仅在转盘展开且光标位于转盘内时接管滚轮旋转，不触发页面翻页
  useEffect(() => {
    const el = dialContainerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!isOpen) return;
      e.preventDefault();
      e.stopPropagation();

      const now = performance.now();
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      wheelAccumRef.current += raw;

      const threshold = 42;
      if (Math.abs(wheelAccumRef.current) >= threshold && now - wheelLockRef.current > 95) {
        const dir = wheelAccumRef.current > 0 ? 1 : -1;
        stepBy(dir);
        wheelAccumRef.current = 0;
        wheelLockRef.current = now;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [isOpen, stepBy]);

  // 第 3 屏升起时向左轻盈收起
  const exitX = useTransform(exitOpacity, [0, 1], [-56, 0]);

  // 60 道精密表盘刻度
  const ticks = Array.from({ length: 60 }, (_, i) => i * 6);

  return (
    <>
      {/* 移动端专属底部横向视频门厅选择坞（触控丝滑切换视频，再点直达分区） */}
      <motion.div
        style={{ opacity: exitOpacity, scale: exitScale }}
        className="pointer-events-auto absolute inset-x-0 bottom-[calc(20px+env(safe-area-inset-bottom))] z-20 px-4 md:hidden"
      >
        <div className="liquid-glass-surface--dark mobile-scroll-x mx-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full p-1.5">
          {FILTERS.map((item, idx) => {
            const Icon = item.icon;
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => rotateToIndex(idx)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-all ${
                  isCurrent
                    ? "bg-[#D8C5A8] text-[#171412] shadow-md"
                    : "text-white/75 active:bg-white/10"
                }`}
              >
                <Icon className="size-3.5" strokeWidth={1.7} />
                <span>{SUB_LABELS[item.key] ?? item.label}</span>
                {isCurrent && <ArrowRight className="size-3" strokeWidth={2} />}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* 桌面端左侧光学半露大转盘 */}
      <motion.div
        style={{ opacity: exitOpacity, scale: exitScale, x: exitX }}
        className="pointer-events-none absolute left-0 top-1/2 z-20 hidden -translate-y-1/2 select-none md:block"
      >
      {/* 左侧边缘静默触发热区 + 极简燕麦色唤醒手柄（转盘收起时保持画面纯净） */}
      <div
        onMouseEnter={openDial}
        onClick={openDial}
        role="button"
        tabIndex={0}
        aria-label="展开左侧分区转盘"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") openDial();
        }}
        className={`pointer-events-auto absolute left-0 top-1/2 flex h-[380px] w-[72px] -translate-y-1/2 cursor-pointer items-center pl-3 transition-opacity duration-400 ${
          isOpen ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="liquid-glass-surface--dark flex flex-col items-center gap-2.5 rounded-full px-2 py-3.5 transition-transform duration-300 hover:translate-x-1">
          <span className="size-1.5 rotate-45 bg-[#D8C5A8] shadow-[0_0_10px_rgba(216,197,168,0.85)]" />
          <ActiveIcon className="size-4 text-[#D8C5A8]" strokeWidth={1.6} />
          <span className="h-7 w-[1.5px] rounded-full bg-gradient-to-b from-[#D8C5A8]/70 to-transparent" />
        </div>
      </div>

      {/* 悬停自动滑出的大尺寸半露出光学液态玻璃转盘 */}
      <motion.div
        ref={dialContainerRef}
        data-lenis-prevent={isOpen ? "" : undefined}
        onMouseEnter={openDial}
        onMouseLeave={scheduleCloseDial}
        aria-label="分区旋转拨盘（滚轮转动切换，点击进入）"
        initial={false}
        animate={{
          x: isOpen ? 0 : -260,
          opacity: isOpen ? 1 : 0,
          scale: isOpen ? 1 : 0.92,
        }}
        transition={{
          type: "spring",
          stiffness: 260,
          damping: 28,
          mass: 0.78,
        }}
        style={{
          pointerEvents: isOpen ? "auto" : "none",
        }}
        className="relative h-[440px] w-[300px] sm:h-[540px] sm:w-[370px] md:h-[600px] md:w-[410px]"
      >
        {/* 半露出玻璃圆盘主体 */}
        <div
          aria-hidden
          className="liquid-glass-surface--dark pointer-events-none absolute left-[-240px] top-1/2 size-[440px] -translate-y-1/2 rounded-full sm:left-[-285px] sm:size-[540px] md:left-[-310px] md:size-[600px]"
        >
          {/* 内层微光同心圆环 */}
          <div className="absolute inset-5 rounded-full border border-white/[0.08]" />
          <div className="absolute inset-14 rounded-full border border-dashed border-white/[0.06]" />

          {/* 随滚轮转动的 60 道精密光学镜头刻度盘（燕麦色主刻度） */}
          <motion.svg
            viewBox="0 0 600 600"
            style={{ rotate: dialAngle }}
            className="absolute inset-0 size-full"
          >
            <g transform="translate(300 300)">
              {ticks.map((deg) => {
                const isMajor = deg % 30 === 0;
                return (
                  <line
                    key={deg}
                    x1={0}
                    y1={-288}
                    x2={0}
                    y2={isMajor ? -270 : -280}
                    transform={`rotate(${deg})`}
                    stroke={isMajor ? "rgba(216,197,168,0.75)" : "rgba(255,255,255,0.2)"}
                    strokeWidth={isMajor ? 1.5 : 0.9}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          </motion.svg>
        </div>

        {/* 右侧 3 点钟方向固定聚焦准星（燕麦香槟色菱形光点） */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-[184px] top-1/2 z-10 flex -translate-y-1/2 items-center gap-1.5 sm:left-[238px] md:left-[274px]"
        >
          <span className="h-px w-6 bg-gradient-to-r from-[#D8C5A8]/85 to-transparent" />
          <span className="size-1.5 rotate-45 bg-[#D8C5A8] shadow-[0_0_12px_rgba(216,197,168,0.9)]" />
        </div>

        {/* 7 个分区节点：沿圆弧排布，按离 3 点钟焦点夹角实时缩放与景深渐变 */}
        {FILTERS.map(({ key, label, icon: Icon }, idx) => {
          const offset = shortestOffset(idx, activeIndex, ITEM_COUNT);
          const angleDeg = offset * STEP_DEG;
          const absAngle = Math.abs(angleDeg);
          const isActive = offset === 0;
          const isVisible = absAngle <= 68;

          const rad = (angleDeg * Math.PI) / 180;
          const radius = 216;
          const x = Math.cos(rad) * radius - 34;
          const y = Math.sin(rad) * radius;

          const scale = isActive ? 1.18 : Math.max(0.64, 1 - (absAngle / 78) * 0.44);
          const opacity = isVisible ? (isActive ? 1 : Math.max(0.24, 1 - absAngle / 74)) : 0;

          return (
            <motion.button
              key={key}
              type="button"
              onClick={() => rotateToIndex(idx)}
              aria-label={isActive ? `进入${label}` : `转动到${label}`}
              aria-current={isActive ? "true" : undefined}
              initial={false}
              animate={{
                x,
                y,
                scale,
                opacity,
              }}
              transition={{
                type: "spring",
                stiffness: 240,
                damping: 26,
                mass: 0.78,
              }}
              style={{
                pointerEvents: isOpen && isVisible ? "auto" : "none",
              }}
              className={`group absolute left-0 top-1/2 -mt-[24px] flex origin-left items-center gap-2.5 rounded-full px-3.5 py-2 text-left transition-colors duration-300 ${
                isActive
                  ? "liquid-glass-lens--dark z-20 pr-4 text-white"
                  : "z-10 text-white/75 hover:text-white"
              }`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
                  isActive
                    ? "bg-[#D8C5A8]/22 text-[#E5D5BC] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.35)]"
                    : "bg-white/[0.06] text-white/75 group-hover:bg-white/12 group-hover:text-white"
                }`}
              >
                <Icon className="size-[16px]" strokeWidth={1.6} />
              </span>

              <div className="flex flex-col leading-tight">
                <span className="font-display whitespace-nowrap text-[15px] font-black tracking-[0.1em]">
                  {SHORT_LABELS[key]}
                </span>
                <span
                  className={`font-display text-[9px] font-bold tracking-[0.22em] transition-opacity duration-300 ${
                    isActive ? "text-[#D8C5A8] opacity-100" : "text-white/45 opacity-80"
                  }`}
                >
                  {SUB_LABELS[key]}
                </span>
              </div>

              {isActive && (
                <ArrowRight
                  className="ml-1 size-3.5 text-[#D8C5A8] transition-transform duration-300 group-hover:translate-x-0.5"
                  strokeWidth={1.7}
                />
              )}
            </motion.button>
          );
        })}

        {/* 左下角极简滚轮提示 */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-3 left-5 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.24em] text-white/45"
        >
          <span className="h-3.5 w-2 rounded-full border border-white/35 p-[2px]">
            <motion.span
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="block size-1 rounded-full bg-[#D8C5A8]"
            />
          </span>
          <span>Scroll Dial</span>
        </div>
      </motion.div>
    </motion.div>
    </>
  );
}
