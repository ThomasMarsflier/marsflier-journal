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
  useEffect,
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
 * - 实时测量中缝折线（#broadsheet-fold-crease）在整张大报中的精确像素纵坐标 creaseY，
 *   将 perspectiveOrigin 与 transformOrigin 严格锁定在中缝正中心（50% ${creaseY}px），
 *   确保 3D 缩放与侧倾始终围绕折线原地发生，绝不把上下两版内容拉出视口造成黑屏空白；
 * - 静置在「上半版」或「下半版」阅读时自动释放 transform，保证排版锐利与 fixed 浮层正常定位。
 */
export function BroadsheetPaper({ children, className }: BroadsheetPaperProps) {
  const { motionEnabled, playSound } = useSensory();
  const lenis = useLenis();
  const paperRef = useRef<HTMLDivElement>(null);
  const foldAnchorRef = useRef<HTMLDivElement>(null);
  const [creaseY, setCreaseY] = useState(960);

  // 实时追踪中缝折线相对于整张大报顶部的精确像素位置，确保 3D 缩放/旋转轴心始终钉在折线上
  useEffect(() => {
    const updateCreaseY = () => {
      const anchor = foldAnchorRef.current;
      const paper = paperRef.current;
      if (!anchor || !paper) return;
      const paperRect = paper.getBoundingClientRect();
      const anchorRect = anchor.getBoundingClientRect();
      const nextY = Math.round(anchorRect.top - paperRect.top + anchorRect.height / 2);
      if (nextY > 120) {
        setCreaseY((prev) => (Math.abs(prev - nextY) > 4 ? nextY : prev));
      }
    };

    const raf = window.requestAnimationFrame(updateCreaseY);
    const ro = new ResizeObserver(updateCreaseY);
    if (paperRef.current) ro.observe(paperRef.current);
    window.addEventListener("resize", updateCreaseY, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", updateCreaseY);
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: foldAnchorRef,
    offset: ["start 90%", "start 14%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 115,
    damping: 26,
    mass: 0.48,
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

  // 克制自然的 3D 镜头拉远与 3/4 侧倾（围绕中缝原地展开，画面始终满载上下两版真实报刊内容）
  const paperScale = useTransform(
    smoothProgress,
    [0, 0.25, 0.5, 0.78, 1],
    [1, 0.91, 0.87, 0.92, 1],
  );
  const paperRotateY = useTransform(
    smoothProgress,
    [0, 0.25, 0.5, 0.78, 1],
    [0, -6.5, -8.5, -4.5, 0],
  );
  const paperRotateX = useTransform(
    smoothProgress,
    [0, 0.25, 0.5, 0.78, 1],
    [0, 2.5, 3.8, 2, 0],
  );
  const studioGlowOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0, 0.55, 0]);

  const scrollToUnfold = useCallback(() => {
    playSound("drawer");
    const anchor = foldAnchorRef.current;
    if (!anchor) return;
    const targetY = anchor.getBoundingClientRect().top + window.scrollY - 16;
    if (lenis) {
      lenis.scrollTo(targetY, {
        duration: 1.35,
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
        duration: 1.35,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [lenis, playSound]);

  const active3D = motionEnabled && inFoldZone;
  const originStr = `50% ${creaseY}px`;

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
        style={active3D ? { perspective: "1800px", perspectiveOrigin: originStr } : undefined}
      >
        {/* 轻微深色书桌暗晕，仅柔化边缘不遮挡任何报面内容 */}
        {motionEnabled && (
          <motion.div
            aria-hidden
            style={{ opacity: studioGlowOpacity }}
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_82%_75%_at_50%_50%,transparent_52%,rgba(0,0,0,0.48)_100%)]"
          />
        )}

        <motion.div
          ref={paperRef}
          style={
            active3D
              ? {
                  scale: paperScale,
                  rotateY: paperRotateY,
                  rotateX: paperRotateX,
                  transformOrigin: originStr,
                  transformStyle: "preserve-3d",
                }
              : undefined
          }
          className={cn(
            "broadsheet-paper relative z-10 w-full border border-subtle bg-canvas shadow-[0_32px_100px_-24px_rgba(0,0,0,0.52)]",
            active3D && "will-change-transform shadow-[0_44px_110px_-18px_rgba(0,0,0,0.78)]",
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
 * 跨越折线时沿底边轻柔向后微仰（0° → 8°），头版标题、配图与正文全程清晰可见。
 */
export function BroadsheetFrontRoll({ children, className }: BroadsheetFrontRollProps) {
  const { motionEnabled } = useSensory();
  const { smoothProgress, inFoldZone } = useBroadsheetFold();

  const rotateX = useTransform(smoothProgress, [0, 0.4, 0.85, 1], [0, 3.5, 7.5, 9]);
  const rollShadeOpacity = useTransform(smoothProgress, [0, 0.35, 0.85, 1], [0, 0.08, 0.2, 0.26]);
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
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-32 bg-gradient-to-t from-black/32 via-black/10 to-transparent"
          />
        )}
      </motion.div>
    </div>
  );
}

/**
 * 6 层嵌套 3D 圆柱弯曲纸条（总高 42px，紧凑贴合上下版内容，圆润折弧而非生硬锐角）：
 * 顶部承接暖色纸脊高光，底部微暗，随展开顺滑展平至 0°。
 */
const CYLINDER_RIBS = [
  { angle: -3.5, light: "rgba(255, 250, 240, 0.22)", shade: "transparent" },
  { angle: -5.0, light: "rgba(255, 248, 236, 0.12)", shade: "transparent" },
  { angle: -6.0, light: "rgba(255, 248, 236, 0.04)", shade: "rgba(0, 0, 0, 0.06)" },
  { angle: -6.0, light: "transparent", shade: "rgba(0, 0, 0, 0.14)" },
  { angle: -5.0, light: "transparent", shade: "rgba(0, 0, 0, 0.22)" },
  { angle: -3.5, light: "transparent", shade: "rgba(0, 0, 0, 0.28)" },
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
      className="broadsheet-cylinder-rib relative h-[7px] w-full bg-canvas will-change-transform"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 border-x border-[var(--ink-rule)]/45"
      />

      {index === 2 && (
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
 * 紧贴上下版内容之间，既充当 3D 圆弧折痕与滚动锚点，又提供一键展开/折回交互按钮。
 */
export function BroadsheetTableEdgeBend() {
  const { motionEnabled } = useSensory();
  const { foldAnchorRef, smoothProgress, isFolded, scrollToUnfold, scrollToFold } =
    useBroadsheetFold();

  const bendProgress = useTransform(smoothProgress, [0, 0.85, 1], [1, 0.1, 0]);
  const undersideCastOpacity = useTransform(bendProgress, [0, 1], [0, 0.42]);

  if (!motionEnabled) {
    return (
      <div
        id="broadsheet-fold-crease"
        ref={foldAnchorRef}
        className="relative z-20 flex items-center justify-between border-y border-[var(--ink-rule)] bg-canvas px-4 py-2 font-mono text-[9.5px] uppercase tracking-[0.24em] text-[var(--ink-meta)] sm:px-6"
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
      className="broadsheet-3d-stage relative z-30 h-[42px] w-full select-none overflow-visible bg-canvas"
      style={{ transformStyle: "preserve-3d" }}
    >
      <motion.div
        aria-hidden
        style={{ opacity: undersideCastOpacity }}
        className="pointer-events-none absolute inset-x-3 -bottom-3 z-0 h-6 rounded-b-full bg-black/40 blur-md"
      />

      <div aria-hidden className="relative z-10 w-full" style={{ transformStyle: "preserve-3d" }}>
        <NestedCylinderRib index={0} bendProgress={bendProgress} />
      </div>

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
 * - 初始沿折线微折 -34°（保持透视纵深的同时，栏目索引与画廊标题/图片始终清晰可见，绝不压扁变黑）；
 * - 随滚动平滑翻展至 0°，克制的折影（≤ 0.34）顺滑消散；
 * - 完全展平后自动释放 transform，保证画廊内所有 fixed 浮层与排版 100% 锐利原生。
 */
export function BroadsheetLowerRoll({ children, className }: BroadsheetLowerRollProps) {
  const { motionEnabled } = useSensory();
  const { smoothProgress, isFlatBelow } = useBroadsheetFold();

  const rotateX = useTransform(smoothProgress, [0, 0.28, 0.65, 0.92, 1], [-34, -22, -8, -1, 0]);
  const drapeShadowOpacity = useTransform(smoothProgress, [0, 0.4, 0.78, 1], [0.34, 0.2, 0.06, 0]);
  const crestHighlightOpacity = useTransform(
    smoothProgress,
    [0, 0.35, 0.72, 1],
    [0.16, 0.24, 0.1, 0],
  );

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
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className={cn("relative bg-canvas", active3D && "will-change-transform")}
      >
        {motionEnabled && !isFlatBelow && (
          <>
            <motion.div
              aria-hidden
              style={{ opacity: crestHighlightOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-14 bg-gradient-to-b from-white/20 via-white/6 to-transparent"
            />
            <motion.div
              aria-hidden
              style={{ opacity: drapeShadowOpacity }}
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-56 bg-gradient-to-b from-black/45 via-black/16 to-transparent"
            />
          </>
        )}

        {children}
      </motion.div>
    </div>
  );
}
