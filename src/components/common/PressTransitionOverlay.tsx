"use client";

import { AnimatePresence, motion } from "framer-motion";

export interface PressTransitionState {
  id: number;
  enLabel: string;
  zhLabel: string;
  phase: "in" | "out";
}

const PRESS_EASE = [0.76, 0, 0.24, 1] as const;

const PAPER_GRAIN_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>`;
const PAPER_GRAIN_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(PAPER_GRAIN_SVG)}")`;

/**
 * 参考 The Fold 的黑色报刊印刷机切页幕布：
 * 切换栏目或跳转画廊时，炭黑哑光纸幕从底部利落推入，在完全遮盖的瞬间完成板块切换与定位，
 * 再顺滑向上揭开，带来机械走纸般的流畅节奏，彻底消除跨屏滚动卡顿。
 */
export function PressTransitionOverlay({
  state,
}: {
  state: PressTransitionState | null;
}) {
  return (
    <AnimatePresence>
      {state && (
        <motion.div
          key={state.id}
          aria-hidden
          initial={{ y: "100%" }}
          animate={{ y: state.phase === "in" ? "0%" : "-100%" }}
          exit={{ y: "-100%" }}
          transition={{
            duration: state.phase === "in" ? 0.24 : 0.34,
            ease: PRESS_EASE,
          }}
          className="pointer-events-none fixed inset-0 z-[90] flex flex-col justify-between overflow-hidden bg-[#0B0A09] px-6 py-8 text-[#F4F1EA] sm:px-12 sm:py-10"
        >
          {/* 微颗粒报刊纸纹 */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-screen"
            style={{ backgroundImage: PAPER_GRAIN_URL, backgroundSize: "180px 180px" }}
          />

          {/* 顶部报头双细线 */}
          <div className="relative z-10 border-y border-white/20 py-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.28em] text-white/60">
              <span>MARSFLIER PRESS · EDITION 2026</span>
              <span>SETTING TYPE · NO.01</span>
            </div>
          </div>

          {/* 居中压印栏目标题 */}
          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.34em] text-[#D8C5A8]">
              NOW PRESSING
            </span>
            <p className="mt-3 font-display text-4xl font-bold uppercase tracking-[0.08em] text-[#F7F5F0] sm:text-6xl md:text-7xl">
              {state.enLabel}
            </p>
            <p className="mt-2 font-serif text-base tracking-[0.22em] text-white/65 sm:text-lg">
              {state.zhLabel}
            </p>

            {/* 印刷滚筒走纸细线 */}
            <div className="mt-6 h-[1px] w-48 overflow-hidden bg-white/15 sm:w-64">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                transition={{ duration: 0.24, ease: PRESS_EASE }}
                className="h-full w-full bg-[#D8C5A8]"
              />
            </div>
          </div>

          {/* 底部细线 */}
          <div className="relative z-10 border-t border-white/15 pt-3">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.24em] text-white/45">
              <span>WARM PAPER &amp; CHARCOAL INK</span>
              <span>SLOW READING</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
