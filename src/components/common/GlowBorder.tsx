"use client";

import type { PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * 零重渲染指针追踪：将光标在卡片内的坐标 (x, y) 与相对中心的方向角写入 CSS 变量，
 * 同时驱动「边缘近场微光」与「跟随鼠标方向旋转的流光弧线」。
 */
export function handleGlowPointerMove(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const dx = x - rect.width / 2;
  const dy = y - rect.height / 2;
  const dist = Math.hypot(dx, dy);

  el.style.setProperty("--glow-x", `${x.toFixed(1)}px`);
  el.style.setProperty("--glow-y", `${y.toFixed(1)}px`);
  if (dist > 4) {
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    el.style.setProperty("--glow-angle", `${angle.toFixed(1)}deg`);
  }
  el.style.setProperty("--glow-dir", Math.min(0.9, dist / 48).toFixed(2));
}

export function GlowBorder({
  variant = "default",
  className,
}: {
  variant?: "default" | "inverted";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "glow-card__overlay pointer-events-none absolute inset-0 z-20 rounded-[inherit]",
        variant === "inverted" && "glow-card__overlay--inverted",
        className,
      )}
    >
      <span className="glow-card__veil" />
      <span className="glow-card__arc" />
      <span className="glow-card__ring" />
    </span>
  );
}
