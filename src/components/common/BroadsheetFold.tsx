"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useLenis } from "lenis/react";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { cn } from "@/lib/utils";

interface BroadsheetFoldContextValue {
  foldAnchorRef: RefObject<HTMLDivElement | null>;
  smoothProgress: MotionValue<number>;
  inFoldZone: boolean;
  isFolded: boolean;
  isFlatBelow: boolean;
  scrollToUnfold: () => void;
  scrollToFold: () => void;
}

const BroadsheetFoldContext = createContext<BroadsheetFoldContextValue | null>(null);

function useBroadsheetFold() {
  const ctx = useContext(BroadsheetFoldContext);
  if (!ctx) {
    throw new Error("BroadsheetFold components must be rendered inside <BroadsheetPaper>");
  }
  return ctx;
}

interface BroadsheetPaperProps {
  children: ReactNode;
  className?: string;
}

/**
 * The Fold 风格 3D 立体报刊舞台容器：
 * - 静置在「上半版」或「下半版」阅读时完全平铺（transform: none，确保文字锐利且内部 fixed 浮层正常工作）；
 * - 滚动跨越中缝折线（或点击“展开下半版 / 折回上半版”）时，整张报纸平滑拉远并向侧面 3/4 倾斜，
 *   在深色书桌空间中完整展现纸面沿圆弧中缝 3D 展开与折起的立体动态。
 */
export function BroadsheetPaper({ children, className }: BroadsheetPaperProps) {
  const { motionEnabled, playSound } = useSensory();
  const lenis = useLenis();
  const foldAnchorRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: foldAnchorRef,
    offset: ["start 92%", "start 10%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 24,
    mass: 0.52,
  });

  const [inFoldZone, setInFoldZone] = useState(false);
  const [isFolded, setIsFolded] = useState(true);
  const [isFlatBelow, setIsFlatBelow] = useState(false);

  useMotionValueEvent(smoothProgress, "change", (v) => {
    const nextInZone = v > 0.004 && v < 0.996;
    const nextFolded = v < 0.5;
    const nextFlatBelow = v >= 0.996;
    setInFoldZone((prev) => (prev === nextInZone ? prev : nextInZone));
    setIsFolded((prev) => (prev === nextFolded ? prev : nextFolded));
    setIsFlatBelow((prev) => (prev === nextFlatBelow ? prev : nextFlatBelow));
  });

  // 整张大报在跨折线时的 3D 摄影机拉远 + 3/4 侧倾（复刻 thefold.news 立体展报瞬间）
  const paperScale = useTransform(smoothProgress, [0, 0.24, 0.5, 0.78, 1], [1, 0.87, 0.81, 0.89, 1]);
  const paperRotateY = useTransform(
    smoothProgress,
    [0, 0.24, 0.5, 0.78, 1],
    [0, -9.5, -12.5, -6.5, 0],
  );
  const paperRotateX = useTransform(
    smoothProgress,
    [0, 0.24, 0.5, 0.78, 1],
    [0, 4.2, 6, 3, 0],
  );
  const paperShiftX = useTransform(smoothProgress, [0, 0.5, 1], [0, -14, 0]);
  const studioGlowOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0, 1, 0]);

  const scrollToUnfold = useCallback(() => {
    playSound("drawer");
    const anchor = foldAnchorRef.current;
    if (!anchor) return;
    const targetY = anchor.getBoundingClientRect().top + window.scrollY - 24;
    if (lenis) {
      lenis.scrollTo(targetY, {
        duration: 1.45,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    } else {
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  }, [lenis, playSound]);

  const scrollToFold = useCallback(() => {
    playSound("drawer");
    if (lenis) {
      lenis.scrollTo(0, {
        duration: 1.45,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [lenis, playSound]);

  const active3D = motionEnabled && inFoldZone;

  return (
    <BroadsheetFoldContext.Provider
      value={{
        foldAnchorRef,
        smoothProgress,
        inFoldZone,
        isFolded,
        isFlatBelow,
        scrollToUnfold,
        scrollToFold,
      }}
    >
      <div
        className={cn(
          "relative mx-auto w-full max-w-[1460px] px-2 py-2 sm:px-5 sm:py-4 md:px-7 md:py-5",
          className,
        )}
        style={active3D ? { perspective: "1750px", perspectiveOrigin: "50% 42%" } : undefined}
      >
        {/* 3D 展报时的深色书桌环境暗晕，强化悬浮纸张的立体纵深感 */}
        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: studioGlowOpacity }}
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,transparent_35%,rgba(0,0,0,0.62)_100%)]"
          />
        )}

        <motion.div
          style={
            active3D
              ? {
                  scale: paperScale,
                  rotateY: paperRotateY,
                  rotateX: paperRotateX,
                  x: paperShiftX,
                  transformOrigin: "50% 42%",
                  transformStyle: "preserve-3d",
                }
              : undefined
          }
          className={cn(
            "broadsheet-paper relative z-10 w-full border border-subtle bg-canvas shadow-[0_32px_100px_-24px_rgba(0,0,0,0.58)]",
            active3D && "will-change-transform shadow-[0_48px_130px_-16px_rgba(0,0,0,0.85)]",
          )}
        >
          {children}
        </motion.div>
      </div>
    </BroadsheetFoldContext.Provider>
  );
}

interface BroadsheetFrontRollProps {
  children: ReactNode;
  className?: string;
}

/**
 * 大报上半幅（Above the fold · 头版）：
 * 静置时平铺桌面；在跨越中缝折线展开下半版时，上半幅沿底边轻柔向后微仰并落入柔和折影，
 * 与下半幅形成真实的两页纸张张开夹角。
 */
export function BroadsheetFrontRoll({ children, className }: BroadsheetFrontRollProps) {
  const { motionEnabled } = useSensory();
  const { smoothProgress, inFoldZone } = useBroadsheetFold();

  const rotateX = useTransform(smoothProgress, [0, 0.35, 0.78, 1], [0, 5.5, 13.5, 16]);
  const rollShadeOpacity = useTransform(smoothProgress, [0, 0.3, 0.75, 1], [0, 0.14, 0.34, 0.42]);
  const active3D = motionEnabled && inFoldZone;

  return (
    <div
      className={cn("relative z-10 w-full", className)}
      style={active3D ? { transformStyle: "preserve-3d" } : undefined}
    >
      <motion.div
        style={
          active3D
            ? {
                rotateX,
                transformOrigin: "50% 100%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className={cn("relative bg-canvas", active3D && "will-change-transform")}
      >
        {children}

        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: rollShadeOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-44 bg-gradient-to-t from-black/48 via-black/14 to-transparent"
          />
        )}
      </motion.div>
    </div>
  );
}

/**
 * 7 层嵌套 3D 圆柱弯曲纸条（构成光滑圆润的纸面折弧，而非锐利直折角）：
 * 顶部纸条承接暖色高光脊线，中段自然过渡，底部平滑落入折痕暗部；
 * 随着展开下半版，7 段弧度同时从 46° 圆弧顺滑展平至 0°。
 */
const CYLINDER_RIBS = [
  { angle: -4.5, light: "rgba(255, 250, 240, 0.28)", shade: "transparent" },
  { angle: -6.5, light: "rgba(255, 248, 236, 0.16)", shade: "transparent" },
  { angle: -7.5, light: "rgba(255, 248, 236, 0.06)", shade: "rgba(0, 0, 0, 0.08)" },
  { angle: -8.0, light: "transparent", shade: "rgba(0, 0, 0, 0.18)" },
  { angle: -7.5, light: "transparent", shade: "rgba(0, 0, 0, 0.30)" },
  { angle: -6.5, light: "transparent", shade: "rgba(0, 0, 0, 0.42)" },
  { angle: -5.5, light: "transparent", shade: "rgba(0, 0, 0, 0.50)" },
] as const;

function NestedCylinderRib({
  index,
  bendProgress,
}: {
  index: number;
  bendProgress: MotionValue<number>;
}) {
  const rib = CYLINDER_RIBS[index];
  const rotateX = useTransform(bendProgress, [0, 1], [0, rib.angle]);
  const lightingOpacity = useTransform(bendProgress, [0, 0.25, 1], [0, 0.35, 1]);

  return (
    <motion.div
      style={{ rotateX }}
      className="broadsheet-cylinder-rib relative h-[8px] w-full bg-canvas will-change-transform"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 border-x border-[var(--ink-rule)]/45"
      />

      {index === 3 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[1px] w-full border-t border-dashed border-[var(--ink-rule)]" />
        </div>
      )}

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

      {index < CYLINDER_RIBS.length - 1 && (
        <div className="absolute inset-x-0 top-full" style={{ transformStyle: "preserve-3d" }}>
          <NestedCylinderRib index={index + 1} bendProgress={bendProgress} />
        </div>
      )}
    </motion.div>
  );
}

/**
 * 报纸中缝折线（The Fold Crease）：
 * - 作为整套 3D 折叠过渡的滚动锚点（#broadsheet-fold-crease）；
 * - 兼具 7 层圆弧弯曲纸面与可点击的「展开下半版 / 折回上半版」交互提示条（复刻 thefold.news）。
 */
export function BroadsheetTableEdgeBend() {
  const { motionEnabled } = useSensory();
  const { foldAnchorRef, smoothProgress, isFolded, scrollToUnfold, scrollToFold } =
    useBroadsheetFold();

  // 1 = 完整圆弧折垂；0 = 完全展开平铺
  const bendProgress = useTransform(smoothProgress, [0, 0.84, 1], [1, 0.1, 0]);
  const undersideCastOpacity = useTransform(bendProgress, [0, 1], [0, 0.65]);

  if (!motionEnabled) {
    return (
      <div
        id="broadsheet-fold-crease"
        ref={foldAnchorRef}
        className="relative z-20 flex items-center justify-between border-y border-[var(--ink-rule)] bg-canvas px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.24em] text-[var(--ink-meta)] sm:px-6"
      >
        <span>THE FOLD · PAGE A2</span>
        <button
          type="button"
          onClick={scrollToUnfold}
          className="text-[var(--ink-kicker)] underline underline-offset-4 hover:opacity-80"
        >
          展开下半版 ↓
        </button>
      </div>
    );
  }

  return (
    <div
      id="broadsheet-fold-crease"
      ref={foldAnchorRef}
      className="broadsheet-3d-stage relative z-30 h-[56px] w-full select-none overflow-visible bg-canvas"
      style={{ transformStyle: "preserve-3d" }}
    >
      {/* 折线底部的柔和环境投影（随纸张完全展平自然消散） */}
      <motion.div
        aria-hidden
        style={{ opacity: undersideCastOpacity }}
        className="pointer-events-none absolute inset-x-2 -bottom-4 z-0 h-8 rounded-b-full bg-black/55 blur-md"
      />

      {/* 7 层嵌套 3D 圆弧折面 */}
      <div aria-hidden className="relative z-10 w-full" style={{ transformStyle: "preserve-3d" }}>
        <NestedCylinderRib index={0} bendProgress={bendProgress} />
      </div>

      {/* 中缝交互提示条：复刻 thefold.news “This newspaper, folded. Unfold to read it up” */}
      <div className="absolute inset-0 z-20 flex items-center justify-between px-4 font-mono text-[9px] uppercase tracking-[0.2em] text-[var(--ink-meta)] sm:px-6">
        <span className="flex items-center gap-2">
          <span className="inline-block size-1.5 rounded-full bg-[var(--ink-kicker)]" />
          <span className="text-[var(--ink-ochre)]">
            {isFolded ? "ABOVE THE FOLD · 折页中缝" : "BELOW THE FOLD · 已展平"}
          </span>
        </span>

        <button
          type="button"
          onClick={isFolded ? scrollToUnfold : scrollToFold}
          className="group inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--ink-rule)] bg-canvas/85 px-2.5 py-1 text-[10px] font-medium tracking-[0.14em] text-[var(--ink-headline)] backdrop-blur-sm transition-colors hover:border-[var(--ink-kicker)] hover:text-[var(--ink-kicker)]"
        >
          <span>{isFolded ? "展开下半版 · Unfold" : "折回上半版 · Fold"}</span>
          <span className="transition-transform duration-300 group-hover:translate-y-0.5">
            {isFolded ? "↓" : "↑"}
          </span>
        </button>
      </div>
    </div>
  );
}

interface BroadsheetLowerRollProps {
  children: ReactNode;
  className?: string;
}

/**
 * 大报下半幅（Below the fold · 栏目索引与作品画廊）：
 * - 未展开前沿折线向下折垂（-62deg）并处于较深的折下暗部；
 * - 随滚动（或点击展开）从折线下方顺滑向上翻展至 0deg，同时方向性投影消散、暖色折脊光带掠过；
 * - 完全展平后自动释放 transform（isFlatBelow），保证画廊内所有 fixed 浮层与排版 100% 锐利原生。
 */
export function BroadsheetLowerRoll({ children, className }: BroadsheetLowerRollProps) {
  const { motionEnabled } = useSensory();
  const { smoothProgress, isFlatBelow } = useBroadsheetFold();

  const rotateX = useTransform(smoothProgress, [0, 0.22, 0.58, 0.9, 1], [-62, -44, -15, -2, 0]);
  const translateY = useTransform(smoothProgress, [0, 0.6, 1], [-18, -6, 0]);
  const drapeShadowOpacity = useTransform(smoothProgress, [0, 0.35, 0.74, 1], [0.76, 0.42, 0.12, 0]);
  const crestHighlightOpacity = useTransform(
    smoothProgress,
    [0, 0.32, 0.68, 1],
    [0.2, 0.34, 0.14, 0],
  );

  // 一旦完全展平到下半版阅读，释放 transform 以免影响 GalleryZoomDial / PhotoLightbox 的 fixed 定位
  const active3D = motionEnabled && !isFlatBelow;

  return (
    <div
      className={cn("relative z-20 w-full", className)}
      style={active3D ? { transformStyle: "preserve-3d" } : undefined}
    >
      <motion.div
        style={
          active3D
            ? {
                rotateX,
                y: translateY,
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className={cn("relative bg-canvas", active3D && "will-change-transform")}
      >
        {motionEnabled && !isFlatBelow && (
          <>
            {/* 展开瞬间沿折线掠过的纸面漫反射高光脊 */}
            <motion.div
              aria-hidden
              style={{ opacity: crestHighlightOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-20 bg-gradient-to-b from-white/26 via-white/8 to-transparent"
            />
            {/* 折在下方的方向性深阴影：随纸张向上翻展逐渐被顶光照亮 */}
            <motion.div
              aria-hidden
              style={{ opacity: drapeShadowOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[420px] bg-gradient-to-b from-black/75 via-black/38 to-transparent"
            />
          </>
        )}

        {children}
      </motion.div>
    </div>
  );
}
