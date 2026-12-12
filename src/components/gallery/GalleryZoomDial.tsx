"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useEffect, useRef, useState, type RefObject } from "react";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type GalleryDensity = 2 | 3 | 4 | 5 | 6;

const LEVELS: { cols: GalleryDensity; short: string; label: string }[] = [
  { cols: 2, short: "2×", label: "LARGE" },
  { cols: 3, short: "3×", label: "STUDIO" },
  { cols: 4, short: "4×", label: "CURATED" },
  { cols: 5, short: "5×", label: "DENSE" },
  { cols: 6, short: "6×", label: "CONTACT" },
];

interface GalleryZoomDialProps {
  galleryRef: RefObject<HTMLElement | null>;
  density: GalleryDensity;
  onChange: (next: GalleryDensity) => void;
  enabled?: boolean;
}

/**
 * 画廊右侧竖向精密光学缩放转盘（2× ～ 6× 列数调节）
 * 支持鼠标滚轮转动、上下拖拽以及点击刻度直接切换，让同一视野内可自由缩放展示更多卡片。
 */
export function GalleryZoomDial({
  galleryRef,
  density,
  onChange,
  enabled = true,
}: GalleryZoomDialProps) {
  const dialRef = useRef<HTMLDivElement>(null);
  const wheelAccumRef = useRef(0);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartIdxRef = useRef<number>(2);

  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", () => {
    const el = galleryRef.current;
    const next = el ? el.getBoundingClientRect().top <= window.innerHeight * 0.35 : false;
    setVisible((prev) => (prev === next ? prev : next));
  });

  const activeIdx = Math.max(
    0,
    LEVELS.findIndex((l) => l.cols === density),
  );

  // 原生非 passive 滚轮监听：悬停在转盘上滚动鼠标即可旋转缩放卡片密度，不带动页面滚动
  useEffect(() => {
    if (!visible || !enabled) return;
    const el = dialRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      wheelAccumRef.current += e.deltaY;
      const threshold = 42;
      if (Math.abs(wheelAccumRef.current) >= threshold) {
        const step = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        const nextIdx = Math.min(LEVELS.length - 1, Math.max(0, activeIdx + step));
        if (nextIdx !== activeIdx) {
          onChange(LEVELS[nextIdx].cols);
        }
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [visible, enabled, activeIdx, onChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
    dragStartIdxRef.current = activeIdx;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    const steps = Math.round(delta / 28);
    const nextIdx = Math.min(LEVELS.length - 1, Math.max(0, dragStartIdxRef.current + steps));
    if (nextIdx !== activeIdx) {
      onChange(LEVELS[nextIdx].cols);
    }
  };

  const handlePointerUp = () => {
    dragStartYRef.current = null;
    setDragging(false);
  };

  const expanded = hovered || dragging;

  return (
    <AnimatePresence>
      {visible && enabled && (
        <motion.aside
          key="gallery-zoom-dial"
          aria-label="画廊卡片缩放转盘"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.45, ease: EASE }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 select-none md:flex md:items-center"
        >
          {/* 展开时的左侧微型读数提示 */}
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="pointer-events-none mr-2.5 flex flex-col items-end rounded-[14px] border border-subtle bg-card/90 px-3 py-2 text-right shadow-lg backdrop-blur-xl"
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[var(--accent-3)]">
                  GRID SCALE
                </span>
                <span
                  className="mt-0.5 font-mono text-[12px] font-semibold tracking-[0.14em]"
                  style={{ color: "var(--accent-2)" }}
                >
                  {LEVELS[activeIdx].short} · {LEVELS[activeIdx].label}
                </span>
                <span className="mt-0.5 text-[10px] text-muted/80">滚轮或拖拽旋转</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 竖向精密滚花转盘本体 */}
          <div
            ref={dialRef}
            data-lenis-prevent
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cn(
              "liquid-glass-surface relative flex flex-col items-center justify-between overflow-hidden rounded-full py-3 transition-all duration-300",
              dragging ? "cursor-grabbing" : "cursor-ns-resize",
              expanded ? "w-[46px] px-1.5 shadow-2xl" : "w-[32px] px-1 opacity-75 hover:opacity-100",
            )}
            style={{ height: 224 }}
          >
            {/* 顶部微标 */}
            <span className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-muted">
              {LEVELS[activeIdx].short}
            </span>

            {/* 旋转刻度轮盘（SVG 弧线 + 21 道精密光学刻度线，随 activeIdx 流畅滚动） */}
            <div className="relative my-1.5 flex h-[156px] w-full flex-col items-center justify-between">
              {/* 中心指示准星 */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 h-[22px] w-[calc(100%-4px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/45 bg-accent/12"
              />

              {/* 5 档可点击刻度 */}
              {LEVELS.map((lvl, idx) => {
                const dist = Math.abs(idx - activeIdx);
                const isCurrent = idx === activeIdx;
                return (
                  <button
                    key={lvl.cols}
                    type="button"
                    aria-label={`切换为 ${lvl.cols} 列视图（${lvl.label}）`}
                    aria-pressed={isCurrent}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(lvl.cols);
                    }}
                    className="group relative z-10 flex h-7 w-full items-center justify-center focus:outline-none"
                  >
                    <motion.span
                      animate={{
                        width: isCurrent ? (expanded ? 22 : 16) : dist === 1 ? 11 : 7,
                        opacity: isCurrent ? 1 : dist === 1 ? 0.65 : 0.32,
                      }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      style={
                        isCurrent
                          ? {
                              background: "var(--clash-gradient)",
                              boxShadow: "0 0 10px var(--accent-2)",
                            }
                          : undefined
                      }
                      className={cn(
                        "block h-[2.5px] rounded-full transition-colors",
                        !isCurrent && "bg-muted group-hover:bg-ink",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            {/* 底部档位指示点 */}
            <span className="font-mono text-[8px] tracking-[0.12em] text-muted/75">
              COL
            </span>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
