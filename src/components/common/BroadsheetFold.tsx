"use client";

import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { cn } from "@/lib/utils";

interface BroadsheetFrontFoldProps {
  children: ReactNode;
  className?: string;
}

/**
 * 报刊头版 3D 空间折纸容器（仿 The Fold 桌面推拉弯曲感）：
 * 报页静置在深色书桌之上；当用户向下滚动、把头版向上拉起时，
 * 纸面以底边为轴在 3D 透视空间中向后微曲并产生纸张折痕光影，下方作品顺势浮现。
 */
export function BroadsheetFrontFold({ children, className }: BroadsheetFrontFoldProps) {
  const { motionEnabled } = useSensory();
  const stageRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.35,
  });

  // 向上拉起报页时的空间弯曲：后仰 + 轻缩 + 上提
  const rotateX = useTransform(smooth, [0, 0.25, 1], [0, 4, 24]);
  const scale = useTransform(smooth, [0, 0.25, 1], [1, 0.992, 0.925]);
  const y = useTransform(smooth, [0, 1], [0, -28]);
  const creaseOpacity = useTransform(smooth, [0, 0.2, 0.85, 1], [0, 0.08, 0.42, 0.62]);
  const sheenOpacity = useTransform(smooth, [0, 0.3, 1], [0, 0.05, 0.16]);

  return (
    <div
      ref={stageRef}
      className={cn(
        "relative z-10 w-full px-2 pt-2 sm:px-5 sm:pt-4 md:px-7 md:pt-5",
        className,
      )}
      style={{ perspective: "1800px", perspectiveOrigin: "50% 85%" }}
    >
      <motion.div
        style={
          motionEnabled
            ? {
                rotateX,
                scale,
                y,
                transformOrigin: "50% 100%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="broadsheet-paper relative mx-auto max-w-[1440px] overflow-hidden border border-subtle bg-canvas shadow-[0_28px_80px_-24px_rgba(0,0,0,0.48)] will-change-transform"
      >
        {children}

        {/* 纸面弯曲时产生的柔和折痕投影 */}
        {motionEnabled && (
          <>
            <motion.div
              aria-hidden
              style={{ opacity: creaseOpacity }}
              className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-44 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
            />
            <motion.div
              aria-hidden
              style={{ opacity: sheenOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-32 bg-gradient-to-b from-white/25 to-transparent"
            />
          </>
        )}
      </motion.div>
    </div>
  );
}

interface BroadsheetEmergingSheetProps {
  children: ReactNode;
  className?: string;
}

/**
 * 下方作品承接报页：从弯曲头版的折痕下方平滑展平到桌面，
 * 带有由上页投射的顶部暗影，在抵达阅读区时完全铺平。
 */
export function BroadsheetEmergingSheet({ children, className }: BroadsheetEmergingSheetProps) {
  const { motionEnabled } = useSensory();
  const sheetRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: sheetRef,
    offset: ["start end", "start 18%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 28,
    mass: 0.35,
  });

  const rotateX = useTransform(smooth, [0, 1], [-12, 0]);
  const scale = useTransform(smooth, [0, 1], [0.968, 1]);
  const y = useTransform(smooth, [0, 1], [24, 0]);
  const castShadowOpacity = useTransform(smooth, [0, 0.75, 1], [0.5, 0.14, 0]);

  return (
    <div
      ref={sheetRef}
      className={cn(
        "relative z-20 w-full px-2 pb-4 pt-3 sm:px-5 sm:pb-6 sm:pt-4 md:px-7 md:pb-8",
        className,
      )}
      style={{ perspective: "1800px", perspectiveOrigin: "50% 0%" }}
    >
      <motion.div
        style={
          motionEnabled
            ? {
                rotateX,
                scale,
                y,
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="broadsheet-paper relative mx-auto max-w-[1440px] border border-subtle bg-canvas shadow-[0_32px_90px_-24px_rgba(0,0,0,0.52)] will-change-transform"
      >
        {/* 顶部受头版折纸遮挡的过渡阴影 */}
        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: castShadowOpacity }}
            className="pointer-events-none absolute inset-x-0 top-0 z-30 h-24 bg-gradient-to-b from-black/45 via-black/10 to-transparent"
          />
        )}

        {children}
      </motion.div>
    </div>
  );
}
