"use client";

import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { cn } from "@/lib/utils";

interface BroadsheetPaperProps {
  children: ReactNode;
  className?: string;
}

/**
 * 整张连续大报容器（无断层、无中间缝隙）：
 * 像一张铺在书桌上的完整大报，两侧留出克制的深色书桌边缘，上下连成一张纸。
 */
export function BroadsheetPaper({ children, className }: BroadsheetPaperProps) {
  return (
    <div className={cn("relative mx-auto w-full max-w-[1460px] px-2 py-2 sm:px-5 sm:py-4 md:px-7 md:py-5", className)}>
      <div className="broadsheet-paper relative w-full border border-subtle bg-canvas shadow-[0_32px_100px_-24px_rgba(0,0,0,0.52)]">
        {children}
      </div>
    </div>
  );
}

interface BroadsheetFrontRollProps {
  children: ReactNode;
  className?: string;
}

/**
 * 大报上半幅（头版）：
 * 静置时平铺桌面；当用户慢慢把报纸往上推（向下滚动）时，
 * 纸面沿柔润弧面轻缓向后滚曲（无锐利折角），配合柔和的圆柱漫反射过渡光影。
 */
export function BroadsheetFrontRoll({ children, className }: BroadsheetFrontRollProps) {
  const { motionEnabled } = useSensory();
  const stageRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 32,
    mass: 0.45,
  });

  // 柔和的纸面卷曲弧度，拒绝生硬锐角折叠
  const rotateX = useTransform(smooth, [0, 0.35, 1], [0, 2.5, 11]);
  const scale = useTransform(smooth, [0, 0.4, 1], [1, 0.996, 0.972]);
  const rollShadeOpacity = useTransform(smooth, [0, 0.3, 0.85, 1], [0, 0.06, 0.24, 0.34]);

  return (
    <div
      ref={stageRef}
      className={cn("relative z-10 w-full", className)}
      style={{ perspective: "2400px", perspectiveOrigin: "50% 100%" }}
    >
      <motion.div
        style={
          motionEnabled
            ? {
                rotateX,
                scale,
                transformOrigin: "50% 100%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="relative bg-canvas will-change-transform"
      >
        {children}

        {/* 报纸向上推过桌沿时的柔和圆柱过渡阴影 */}
        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: rollShadeOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-gradient-to-t from-black/38 via-black/10 to-transparent"
          />
        )}
      </motion.div>
    </div>
  );
}

interface BroadsheetLowerRollProps {
  children: ReactNode;
  className?: string;
}

/**
 * 大报下半幅（目录与全部作品）：
 * 与头版同属一整张连续报纸。未推上来前自然微微向下垂在桌沿之外（-16deg），
 * 随着用户向下滚动慢慢往上推，纸面绕过圆润桌沿顺滑转动并完全展平在桌面上。
 */
export function BroadsheetLowerRoll({ children, className }: BroadsheetLowerRollProps) {
  const { motionEnabled } = useSensory();
  const sheetRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: sheetRef,
    offset: ["start 98%", "start 22%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 135,
    damping: 30,
    mass: 0.45,
  });

  // 垂在桌沿下方 (-16deg) → 绕圆润桌沿慢慢转动展平到桌面 (0deg)
  const rotateX = useTransform(smooth, [0, 0.55, 1], [-16, -5, 0]);
  const scale = useTransform(smooth, [0, 1], [0.986, 1]);
  const drapeShadowOpacity = useTransform(smooth, [0, 0.65, 1], [0.42, 0.14, 0]);
  const crestHighlightOpacity = useTransform(smooth, [0, 0.5, 1], [0.22, 0.12, 0]);

  return (
    <div
      ref={sheetRef}
      className={cn("relative z-20 w-full", className)}
      style={{ perspective: "2400px", perspectiveOrigin: "50% 0%" }}
    >
      <motion.div
        style={
          motionEnabled
            ? {
                rotateX,
                scale,
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="relative bg-canvas will-change-transform"
      >
        {/* 模拟报纸绕过圆润桌沿时的柔和高光脊线 + 垂落阴影（无锐利硬线） */}
        {motionEnabled && (
          <>
            <motion.div
              aria-hidden
              style={{ opacity: crestHighlightOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-10 bg-gradient-to-b from-white/25 to-transparent"
            />
            <motion.div
              aria-hidden
              style={{ opacity: drapeShadowOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-36 bg-gradient-to-b from-black/32 via-black/10 to-transparent"
            />
          </>
        )}

        {children}
      </motion.div>
    </div>
  );
}
