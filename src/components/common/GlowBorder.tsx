"use client";

import type { PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * 保留导出签名以兼容全站卡片调用；视觉上回归克制的 1px 报刊细线框，不再渲染炫彩流光扫光。
 */
export function handleGlowPointerMove(_e: PointerEvent<HTMLElement>) {
  void _e;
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
        "glow-card__overlay pointer-events-none absolute inset-0 z-20 rounded-[inherit] transition-shadow duration-300",
        variant === "inverted" && "glow-card__overlay--inverted",
        className,
      )}
    />
  );
}
