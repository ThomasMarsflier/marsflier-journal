"use client";

import { motion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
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
    <div
      className={cn(
        "relative mx-auto w-full max-w-[1460px] px-2 py-2 sm:px-5 sm:py-4 md:px-7 md:py-5",
        className,
      )}
    >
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
 * 静置时平铺桌面；当用户向下滚动把报纸往上推时，
 * 头版底部轻柔地向桌内微拱滑动，配合圆柱面柔和过渡阴影，与下方圆弧桌沿无缝咬合。
 */
export function BroadsheetFrontRoll({ children, className }: BroadsheetFrontRollProps) {
  const { motionEnabled } = useSensory();
  const stageRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 28,
    mass: 0.48,
  });

  const rotateX = useTransform(smooth, [0, 0.4, 1], [0, 2, 7.5]);
  const scale = useTransform(smooth, [0, 0.45, 1], [1, 0.997, 0.984]);
  const rollShadeOpacity = useTransform(smooth, [0, 0.35, 0.85, 1], [0, 0.08, 0.24, 0.34]);

  return (
    <div
      ref={stageRef}
      className={cn("relative z-10 w-full", className)}
      style={{ perspective: "1800px", perspectiveOrigin: "50% 100%" }}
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

        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: rollShadeOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-44 bg-gradient-to-t from-black/36 via-black/10 to-transparent"
          />
        )}
      </motion.div>
    </div>
  );
}

/**
 * 7 层嵌套 3D 圆柱弯曲纸条（数学上构成真正的光滑圆弧曲面，而非锐利直折角）：
 * 每一条纸片都嵌套在上一条纸片内，并以顶部为轴心微弯一个递进角度；
 * 顶部纸条承接圆润桌沿的暖色高光脊线，中段自然过渡，底部平滑落入垂落阴影；
 * 随着用户向下滚动将报纸拉上桌面，7 段弯曲角同时从圆弧展开为 0° 平直纸面。
 */
const CYLINDER_RIBS = [
  { angle: -4.5, light: "rgba(255, 250, 240, 0.26)", shade: "transparent" },
  { angle: -6.5, light: "rgba(255, 248, 236, 0.16)", shade: "transparent" },
  { angle: -7.5, light: "rgba(255, 248, 236, 0.05)", shade: "rgba(0, 0, 0, 0.06)" },
  { angle: -8.0, light: "transparent", shade: "rgba(0, 0, 0, 0.16)" },
  { angle: -7.5, light: "transparent", shade: "rgba(0, 0, 0, 0.28)" },
  { angle: -6.5, light: "transparent", shade: "rgba(0, 0, 0, 0.38)" },
  { angle: -5.0, light: "transparent", shade: "rgba(0, 0, 0, 0.44)" },
] as const;

function NestedCylinderRib({
  index,
  bendProgress,
}: {
  index: number;
  bendProgress: MotionValue<number>;
}) {
  const rib = CYLINDER_RIBS[index];
  // bendProgress: 1 = 完整圆弧垂挂在桌沿，0 = 完全拉上桌面展平
  const rotateX = useTransform(bendProgress, [0, 1], [0, rib.angle]);
  const lightingOpacity = useTransform(bendProgress, [0, 0.25, 1], [0, 0.35, 1]);

  return (
    <motion.div
      style={{ rotateX }}
      className="broadsheet-cylinder-rib relative h-[8px] w-full bg-canvas will-change-transform"
    >
      {/* 纸面连续微纹理与左右竖栏导引线，让圆弧带与上下报面融为同一张纸 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 border-x border-[var(--ink-rule)]/45"
      />

      {/* 圆弧中线处压印极细的版面折脊微标，随纸面展平显现 */}
      {index === 3 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[1px] w-full bg-[var(--ink-rule)]/70" />
        </div>
      )}

      {/* 圆柱漫反射光影层：上方圆弧脊高光 + 下方垂落渐变暗部 */}
      <motion.div
        aria-hidden
        style={{
          opacity: lightingOpacity,
          background:
            rib.light !== "transparent" && rib.shade !== "transparent"
              ? `linear-gradient(180deg, ${rib.light} 0%, ${rib.shade} 100%)`
              : rib.light !== "transparent"
                ? rib.light
                : rib.shade,
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* 递归嵌套下一条纸片，形成连续光滑的 3D 圆柱弧面 */}
      {index < CYLINDER_RIBS.length - 1 && (
        <div className="absolute inset-x-0 top-full" style={{ transformStyle: "preserve-3d" }}>
          <NestedCylinderRib index={index + 1} bendProgress={bendProgress} />
        </div>
      )}
    </motion.div>
  );
}

/**
 * 报纸绕过圆润桌沿的 3D 圆柱弯曲过渡带：
 * 放置在头版与下半幅之间，利用 7 层嵌套 3D 纸片构造真实的圆弧弯曲表面（总弧度约 45.5°），
 * 随着用户向下滚动将下半幅拉上桌面，圆弧丝滑地展开成完全平直的报页中缝。
 */
export function BroadsheetTableEdgeBend() {
  const { motionEnabled } = useSensory();
  const bendRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: bendRef,
    offset: ["start 98%", "start 26%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 115,
    damping: 26,
    mass: 0.48,
  });

  // 1 = 垂在圆润桌沿形成 3D 圆弧；0 = 已经完全拉上桌面展平
  const bendProgress = useTransform(smooth, [0, 0.85, 1], [1, 0.12, 0]);
  const undersideCastOpacity = useTransform(bendProgress, [0, 1], [0, 0.55]);
  const labelOpacity = useTransform(bendProgress, [0, 0.6, 1], [0.55, 0.85, 1]);

  if (!motionEnabled) {
    return (
      <div className="relative z-20 border-y border-[var(--ink-rule)] bg-canvas px-4 py-2 text-center font-mono text-[9px] uppercase tracking-[0.28em] text-[var(--ink-meta)]">
        PAGE A2 · SECTION INDEX &amp; FULL BROADSHEET
      </div>
    );
  }

  return (
    <div
      ref={bendRef}
      aria-hidden
      className="broadsheet-3d-stage relative z-30 h-[56px] w-full select-none overflow-visible bg-canvas"
      style={{ perspective: "1350px", perspectiveOrigin: "50% 0%" }}
    >
      {/* 桌沿圆弧接触面底部的柔和环境投影（随纸张拉平自然消散） */}
      <motion.div
        style={{ opacity: undersideCastOpacity }}
        className="pointer-events-none absolute inset-x-2 -bottom-4 z-0 h-8 rounded-b-full bg-black/45 blur-md"
      />

      {/* 7 层嵌套 3D 圆弧纸面 */}
      <div className="relative z-10 w-full" style={{ transformStyle: "preserve-3d" }}>
        <NestedCylinderRib index={0} bendProgress={bendProgress} />
      </div>

      {/* 居中极简版面续页提示（贴合圆弧纸面） */}
      <motion.div
        style={{ opacity: labelOpacity }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-between px-4 font-mono text-[8.5px] uppercase tracking-[0.24em] text-[var(--ink-meta)] sm:px-6"
      >
        <span className="text-[var(--ink-ochre)]">FOLD OVER DESK EDGE</span>
        <span className="hidden sm:inline text-[var(--ink-indigo)]">
          PAGE A2 · PULLING SHEET ONTO TABLE
        </span>
        <span className="text-[var(--ink-vermilion)]">↓</span>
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
 * 紧接 3D 圆弧弯曲带下方。未拉上来前自然顺着圆弧切线微微垂在桌沿之外（-26deg），
 * 随着用户向下滚动慢慢往上推，纸面绕过圆润桌沿顺滑转动并完全展平在桌面上，
 * 顶部圆柱高光与垂落阴影同步消融为零。
 */
export function BroadsheetLowerRoll({ children, className }: BroadsheetLowerRollProps) {
  const { motionEnabled } = useSensory();
  const sheetRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: sheetRef,
    offset: ["start 98%", "start 20%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 115,
    damping: 26,
    mass: 0.48,
  });

  // 垂在圆润桌沿下方 (-26deg) → 沿圆弧切线转动 → 完全平铺桌面 (0deg)
  const rotateX = useTransform(smooth, [0, 0.45, 0.85, 1], [-26, -12, -2, 0]);
  const scaleX = useTransform(smooth, [0, 0.7, 1], [0.988, 0.997, 1]);
  const translateY = useTransform(smooth, [0, 1], [-10, 0]);
  const drapeShadowOpacity = useTransform(smooth, [0, 0.6, 1], [0.46, 0.16, 0]);
  const crestHighlightOpacity = useTransform(smooth, [0, 0.45, 1], [0.28, 0.14, 0]);

  return (
    <div
      ref={sheetRef}
      className={cn("relative z-20 w-full", className)}
      style={{ perspective: "1500px", perspectiveOrigin: "50% 0%" }}
    >
      <motion.div
        style={
          motionEnabled
            ? {
                rotateX,
                scaleX,
                y: translateY,
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="relative bg-canvas will-change-transform"
      >
        {/* 模拟报纸绕过圆润桌沿时的柔和高光脊线 + 垂落漫反射阴影 */}
        {motionEnabled && (
          <>
            <motion.div
              aria-hidden
              style={{ opacity: crestHighlightOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-14 bg-gradient-to-b from-white/24 via-white/8 to-transparent"
            />
            <motion.div
              aria-hidden
              style={{ opacity: drapeShadowOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-44 bg-gradient-to-b from-black/38 via-black/14 to-transparent"
            />
          </>
        )}

        {children}
      </motion.div>
    </div>
  );
}
