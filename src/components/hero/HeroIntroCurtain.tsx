"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { EASE } from "@/lib/motion";

interface HeroIntroCurtainProps {
  name: string;
  onFinish?: () => void;
}

/**
 * 网页开场手写花体动画：
 * 1. 每次打开或刷新首页都会流畅播放钢笔墨水从左向右流淌写出 "Marsflier" 的过程
 * 2. 完整落笔画出花体尾饰下划线并点出朱砂句点 "."，短暂停顿后轻盈消融
 * 点击任意处、滚动或触屏可立即跳过。
 */
export function HeroIntroCurtain({ name, onFinish }: HeroIntroCurtainProps) {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      onFinish?.();
      return;
    }

    // 在客户端完成首帧绘制后立刻触发书写展开，确保每次刷新都能看到从 0% 到 100% 的完整笔迹流淌
    const startRaf = window.requestAnimationFrame(() => {
      setWriting(true);
    });

    // 等待书写(1.35s) + 下划线(1.65s) + 落笔句点(1.85s) + 优雅停顿后退场
    const timer = window.setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, 2450);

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
  }, [reduceMotion, onFinish]);

  if (reduceMotion) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="hero-intro-curtain"
          onClick={() => {
            setVisible(false);
            onFinish?.();
          }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55, ease: EASE } }}
          style={{ contain: "layout style paint" }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-canvas px-6 select-none will-change-[opacity]"
          aria-label="开场签名动画，点击可跳过"
        >
          {/* 用零成本 radial-gradient 替代 blur-[120px]，消除首屏合成卡顿 */}
          <div
            aria-hidden
            style={{
              background:
                "radial-gradient(ellipse 46% 36% at 50% 50%, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 72%)",
            }}
            className="pointer-events-none absolute inset-0"
          />

          <div className="relative flex flex-col items-center">
            {/* 花体手写主体：左右预留充足内边距，防止铜版花体斜笔首尾被裁剪 */}
            <div className="relative inline-flex items-baseline">
              <div className="relative px-5 py-2 sm:px-7">
                {/* 底层极淡笔迹导引 */}
                <span
                  aria-hidden
                  style={{
                    fontFamily:
                      'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
                  }}
                  className="font-script block whitespace-nowrap text-[clamp(3.6rem,10.5vw,8.2rem)] leading-[1.2] tracking-[0.02em] text-ink/[0.08]"
                >
                  {name}
                </span>

                {/* 从左向右如钢笔墨水流淌般显现的花体字 */}
                <motion.span
                  initial={{ clipPath: "inset(-15% 100% -15% 0%)" }}
                  animate={{
                    clipPath: writing
                      ? "inset(-15% 0% -15% 0%)"
                      : "inset(-15% 100% -15% 0%)",
                  }}
                  transition={{ duration: 1.35, delay: 0.08, ease: [0.37, 0, 0.2, 1] }}
                  style={{
                    fontFamily:
                      'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
                  }}
                  className="font-script absolute inset-0 px-5 py-2 whitespace-nowrap text-[clamp(3.6rem,10.5vw,8.2rem)] leading-[1.2] tracking-[0.02em] text-ink will-change-[clip-path] sm:px-7"
                >
                  {name}
                </motion.span>

                {/* 纯 GPU transform 驱动的钢笔尖微光 */}
                <motion.span
                  aria-hidden
                  initial={{ x: "0%", opacity: 0, scale: 0.7 }}
                  animate={
                    writing
                      ? {
                          x: ["0%", "100%"],
                          opacity: [0, 0.95, 0.95, 0],
                          scale: [0.7, 1, 1, 0.6],
                        }
                      : { x: "0%", opacity: 0, scale: 0.7 }
                  }
                  transition={{ duration: 1.35, delay: 0.08, ease: [0.37, 0, 0.2, 1] }}
                  className="pointer-events-none absolute inset-x-5 top-1/2 -translate-y-1/2 will-change-transform sm:inset-x-7"
                >
                  <span
                    className="block size-2.5 rounded-full bg-accent"
                    style={{
                      boxShadow:
                        "0 0 18px 4px color-mix(in srgb, var(--accent) 70%, transparent)",
                    }}
                  />
                </motion.span>
              </div>

              {/* 落笔朱砂句点 */}
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={writing ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 20,
                  delay: 1.38,
                }}
                className="-ml-3 inline-block font-serif text-[clamp(2.8rem,7.5vw,5.6rem)] leading-none text-accent will-change-transform sm:-ml-4"
              >
                .
              </motion.span>
            </div>

            {/* 花体手绘收尾花饰下划线 */}
            <svg
              viewBox="0 0 360 36"
              fill="none"
              className="-mt-3 w-[clamp(210px,36vw,340px)] text-accent/80"
              aria-hidden
            >
              <motion.path
                d="M12 22 C 95 28, 195 8, 285 16 C 318 19, 342 14, 350 9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={writing ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                transition={{ duration: 0.7, delay: 0.92, ease: EASE }}
              />
            </svg>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={writing ? { opacity: 0.72, y: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.5, delay: 1.05, ease: EASE }}
              className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.34em] text-muted"
            >
              Digital Garden · Opening
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
