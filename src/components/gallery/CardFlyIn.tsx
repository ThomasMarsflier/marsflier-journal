"use client";

import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";

interface CardFlyInProps {
  colIndex: number;
  rowIndex: number;
  colCount: number;
  children: ReactNode;
}

/**
 * 确定性四散向量（无 Math.random，确保 SSR 水合完全一致）：
 * 根据卡片所在列与行，让卡片分别从左上、右上、左下、右下等不同方向与倾角飞入，
 * 并在进入视口阅读区（top 到达 72% 视口高度）时完全归零落位，保证每张卡片均可稳稳悬停与点击。
 */
function getScatterVector(colIndex: number, rowIndex: number, colCount: number) {
  const seed = (colIndex * 31 + rowIndex * 17) % 10;
  const jitterX = (seed - 4.5) * 8;
  const jitterRot = (seed - 4.5) * 0.9;

  if (colCount <= 1) {
    const dir = rowIndex % 2 === 0 ? -1 : 1;
    return {
      x: dir * (70 + (seed % 4) * 14),
      y: 90 + (seed % 3) * 18,
      rotate: dir * (6 + (seed % 4) * 1.4),
    };
  }

  // 归一化列位置：-1（最左）→ +1（最右）
  const norm = colCount > 1 ? (colIndex / (colCount - 1)) * 2 - 1 : 0;

  if (norm < -0.4) {
    // 最左列：从左侧 / 左下方斜飞入
    return {
      x: -125 + jitterX * 0.6,
      y: 85 + (rowIndex % 2) * 35,
      rotate: -9 + jitterRot * 0.6,
    };
  }
  if (norm > 0.4) {
    // 最右列：从右侧 / 右下方斜飞入
    return {
      x: 125 + jitterX * 0.6,
      y: 85 + ((rowIndex + 1) % 2) * 35,
      rotate: 9 + jitterRot * 0.6,
    };
  }
  // 中间列：交替从斜下 / 斜上方微错位飞入
  const side = (colIndex + rowIndex) % 2 === 0 ? -1 : 1;
  return {
    x: side * 52 + jitterX,
    y: 125 + (seed % 3) * 18,
    rotate: side * 6.5 + jitterRot,
  };
}

export function CardFlyIn({ colIndex, rowIndex, colCount, children }: CardFlyInProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  // 外层静止容器测算滚动进度：从刚进入视口下方 (106%) 到进入阅读区 (72%) 期间平滑归位
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 106%", "start 72%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 175,
    damping: 25,
    mass: 0.5,
  });

  const vector = getScatterVector(colIndex, rowIndex, colCount);

  const x = useTransform(smooth, [0, 1], [vector.x, 0]);
  const y = useTransform(smooth, [0, 1], [vector.y, 0]);
  const rotate = useTransform(smooth, [0, 1], [vector.rotate, 0]);
  const scale = useTransform(smooth, [0, 1], [0.88, 1]);
  const opacity = useTransform(smooth, [0, 0.28, 1], [0, 0.72, 1]);

  if (reduceMotion) {
    return <div>{children}</div>;
  }

  return (
    <div ref={containerRef} className="relative">
      <motion.div
        style={{ x, y, rotate, scale, opacity }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
