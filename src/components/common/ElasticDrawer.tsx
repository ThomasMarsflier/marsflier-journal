"use client";

import { motion } from "framer-motion";
import { useSensory } from "@/components/providers/SensoryProvider";

/**
 * 参考 Monument TV 的弹性纸帘边缘曲线：
 * 抽屉滑出/关闭瞬间，左侧边缘通过 SVG 二次贝塞尔路径产生柔韧弯曲并迅速绷直。
 */
export function ElasticDrawerCurve({ fillClassName = "fill-card" }: { fillClassName?: string }) {
  const { motionEnabled } = useSensory();
  if (!motionEnabled) return null;

  const initialPath = "M 100 0 L 100 1000 L 100 1000 Q -24 500 100 0 Z";
  const targetPath = "M 100 0 L 100 1000 L 100 1000 Q 100 500 100 0 Z";

  return (
    <svg
      aria-hidden
      viewBox="0 0 100 1000"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-y-0 -left-[68px] z-0 h-full w-[69px] overflow-visible"
    >
      <motion.path
        initial={{ d: initialPath }}
        animate={{ d: targetPath }}
        exit={{ d: initialPath }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className={fillClassName}
      />
    </svg>
  );
}
