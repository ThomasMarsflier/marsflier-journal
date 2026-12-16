"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";

interface HeroIntroCurtainProps {
  name: string;
  onFinish?: () => void;
}

const SHEET_LIFT_EASE = [0.76, 0, 0.24, 1] as const;
const TYPE_REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * 报刊开场印刷校样过渡动画（60fps 纯 GPU 合成）：
 * 1. 报头双细线从中心向两侧顺滑拉开，大报字标自底线平稳升起并点亮朱砂句点；
 * 2. 底部印刷走纸进度条流过完成校样；
 * 3. 退场时整张校样纸幕如掀开新印好的报页般向上微弧掀起（带 3D 纸角微翘与柔和底影），
 *    无缝衔接到下方展平的真实头版，点击/滚轮/触屏可随时跳过。
 */
export function HeroIntroCurtain({ name, onFinish }: HeroIntroCurtainProps) {
  const reduceMotion = useReducedMotion();
  const { motionEnabled } = useSensory();
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);

  const disabled = Boolean(reduceMotion) || !motionEnabled;

  useEffect(() => {
    if (disabled) {
      const id = window.setTimeout(() => {
        setVisible(false);
        onFinish?.();
      }, 0);
      return () => window.clearTimeout(id);
    }

    const startRaf = window.requestAnimationFrame(() => {
      setReady(true);
    });

    // 约 1.15s 完成印刷校样亮相，随即丝滑掀起过渡到头版正文
    const timer = window.setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, 1180);

    const skip = () => {
      window.clearTimeout(timer);
      setVisible(false);
      onFinish?.();
    };

    window.addEventListener("wheel", skip, { once: true, passive: true });
    window.addEventListener("touchstart", skip, { once: true, passive: true });

    return () => {
      window.cancelAnimationFrame(startRaf);
      window.clearTimeout(timer);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchstart", skip);
    };
  }, [disabled, onFinish]);

  if (disabled) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="hero-intro-curtain"
          onClick={() => {
            setVisible(false);
            onFinish?.();
          }}
          initial={{ y: "0%", opacity: 1 }}
          exit={{
            y: "-104%",
            transition: { duration: 0.62, ease: SHEET_LIFT_EASE },
          }}
          style={{
            contain: "layout style paint",
            perspective: "1400px",
          }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-canvas px-6 select-none will-change-transform"
          aria-label="报刊开场过渡动画，点击可跳过"
        >
          {/* 轻柔的暖纸聚光氛围 */}
          <div
            aria-hidden
            style={{
              background:
                "radial-gradient(ellipse 52% 40% at 50% 48%, color-mix(in srgb, var(--ink-vermilion) 10%, transparent) 0%, transparent 72%)",
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* 退场时位于纸幕最底部的柔和卷边投影，营造“掀开一张报纸”的真实过渡感 */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/22 via-black/6 to-transparent"
          />

          <motion.div
            exit={{
              y: -26,
              opacity: 0,
              transition: { duration: 0.32, ease: SHEET_LIFT_EASE },
            }}
            className="relative flex w-full max-w-[640px] flex-col items-center"
          >
            {/* 顶部报眉细线自中心向外展开 */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={ready ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.52, ease: TYPE_REVEAL_EASE }}
              className="w-full origin-center border-t border-[var(--ink-rule)]"
            />

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.42, delay: 0.1, ease: TYPE_REVEAL_EASE }}
              className="mt-3 flex w-full items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.26em]"
            >
              <span className="text-[var(--ink-vermilion)]">VOL. I · PRESS PROOF</span>
              <span className="text-[var(--ink-ochre)]">EDITION 2026</span>
            </motion.div>

            {/* 遮罩剪裁升起的报刊主报头 */}
            <div className="my-5 overflow-hidden py-1 sm:my-6">
              <motion.div
                initial={{ y: "108%", opacity: 0 }}
                animate={ready ? { y: "0%", opacity: 1 } : { y: "108%", opacity: 0 }}
                transition={{ duration: 0.62, delay: 0.08, ease: TYPE_REVEAL_EASE }}
                className="flex items-baseline justify-center gap-1.5"
              >
                <span className="font-serif text-[clamp(2.9rem,9vw,6.2rem)] font-black uppercase leading-[0.88] tracking-[-0.03em] text-[var(--ink-headline)]">
                  {name}
                </span>
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={ready ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 22,
                    delay: 0.42,
                  }}
                  className="font-serif text-[clamp(2.4rem,7vw,4.8rem)] font-black leading-none text-[var(--ink-vermilion)]"
                >
                  .
                </motion.span>
              </motion.div>
            </div>

            {/* 底部双线与丝滑印刷走纸进线 */}
            <div className="relative h-[2px] w-full overflow-hidden bg-[var(--ink-rule)]">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={ready ? { scaleX: 1 } : { scaleX: 0 }}
                transition={{ duration: 0.92, delay: 0.12, ease: TYPE_REVEAL_EASE }}
                className="h-full w-full origin-left bg-gradient-to-r from-[var(--ink-vermilion)] via-[var(--ink-ochre)] to-[var(--ink-indigo)]"
              />
            </div>

            <motion.p
              initial={{ opacity: 0, y: 5 }}
              animate={ready ? { opacity: 0.85, y: 0 } : { opacity: 0, y: 5 }}
              transition={{ duration: 0.44, delay: 0.24, ease: TYPE_REVEAL_EASE }}
              className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.32em] text-[var(--ink-indigo)]"
            >
              THE PERSONAL BROADSHEET · UNFOLDING
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
