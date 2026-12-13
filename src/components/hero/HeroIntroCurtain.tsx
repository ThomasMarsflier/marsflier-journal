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
 * 1. 以 Great Vibes 铜版花体从左向右流淌写出 "Marsflier"（伴随笔尖微光与手绘花体下划尾饰）
 * 2. 落笔点出朱砂句点 "." 后，幕布轻盈消融，将舞台交给首页扉页与和纸胶带贴照片动效
 * 点击任意处或滚动可立即跳过。
 */
export function HeroIntroCurtain({ name, onFinish }: HeroIntroCurtainProps) {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (reduceMotion) {
      onFinish?.();
      return;
    }

    // 手机端跳过全屏开场幕布，首帧秒开不等待
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      const instantMobile = window.setTimeout(() => {
        setVisible(false);
        onFinish?.();
      }, 0);
      return () => window.clearTimeout(instantMobile);
    }

    try {
      if (window.sessionStorage.getItem("marsflier:intro-seen") === "1") {
        const instant = window.setTimeout(() => {
          setVisible(false);
          onFinish?.();
        }, 0);
        return () => window.clearTimeout(instant);
      }
      window.sessionStorage.setItem("marsflier:intro-seen", "1");
    } catch {
      /* ignore */
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, 1350);

    const skip = () => {
      window.clearTimeout(timer);
      setVisible(false);
      onFinish?.();
    };

    window.addEventListener("wheel", skip, { once: true, passive: true });
    window.addEventListener("touchstart", skip, { once: true, passive: true });

    return () => {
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
          exit={{ opacity: 0, transition: { duration: 0.65, ease: EASE } }}
          className="fixed inset-0 z-40 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-canvas px-6 select-none"
          aria-label="开场签名动画，点击可跳过"
        >
          {/* 柔和暗夜/暖纸中心光晕 */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-[46vh] w-[62vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EBC9A0]/20 blur-[120px] dark:bg-[#6A4CE0]/18"
          />

          <div className="relative flex flex-col items-center">
            {/* 花体手写主体 */}
            <div className="relative inline-flex items-baseline">
              {/* 底层极淡笔迹导引 */}
              <span
                aria-hidden
                style={{ fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive' }}
                className="font-script text-[clamp(4.4rem,12vw,8.8rem)] leading-[1.15] tracking-[0.02em] text-ink/[0.06]"
              >
                {name}
              </span>

              {/* 从左向右如钢笔墨水流淌般显现的花体字 */}
              <motion.span
                initial={{ clipPath: "inset(0 100% 0 0)" }}
                animate={{ clipPath: "inset(0 0% 0 0)" }}
                transition={{ duration: 1.32, delay: 0.12, ease: [0.37, 0, 0.2, 1] }}
                style={{ fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive' }}
                className="font-script absolute inset-0 text-[clamp(4.4rem,12vw,8.8rem)] leading-[1.15] tracking-[0.02em] text-ink"
              >
                {name}
              </motion.span>

              {/* 跟随书写前沿滑动的钢笔尖微光 */}
              <motion.span
                aria-hidden
                initial={{ left: "2%", opacity: 0 }}
                animate={{
                  left: ["2%", "98%"],
                  opacity: [0, 1, 1, 0],
                  y: [4, -6, 5, -2],
                }}
                transition={{ duration: 1.32, delay: 0.12, ease: [0.37, 0, 0.2, 1] }}
                className="pointer-events-none absolute top-1/2 size-3 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_22px_6px_rgba(232,131,92,0.75)]"
              />

              {/* 落笔朱砂句点 */}
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 18,
                  delay: 1.32,
                }}
                className="ml-1 inline-block font-serif text-[clamp(3.2rem,8vw,6rem)] leading-none text-accent"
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
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.72, delay: 0.92, ease: EASE }}
              />
            </svg>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 0.65, y: 0 }}
              transition={{ duration: 0.55, delay: 1.05, ease: EASE }}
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
