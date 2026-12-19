"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BroadsheetPaperProps {
  children: ReactNode;
  className?: string;
}

/**
 * 现代编辑部刊物主舞台容器：
 * 去除会造成边框歪斜与移动端卡顿的 3D 透视折页形变，保留纯净的 1px 细线纸面质感与克制的阴影层次。
 */
export function BroadsheetPaper({ children, className }: BroadsheetPaperProps) {
  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-[1440px] px-0 py-0 sm:px-5 sm:py-4 md:px-7 md:py-5",
        className,
      )}
    >
      <div className="broadsheet-paper relative z-10 w-full bg-canvas sm:border sm:border-subtle sm:shadow-[0_24px_80px_-28px_rgba(0,0,0,0.45)]">
        {children}
      </div>
    </div>
  );
}

interface BroadsheetFrontRollProps {
  children: ReactNode;
  className?: string;
}

export function BroadsheetFrontRoll({ children, className }: BroadsheetFrontRollProps) {
  return <div className={cn("relative z-10 w-full bg-canvas", className)}>{children}</div>;
}

/**
 * 极简编辑部双细线分栏装饰线（取代旧版扭曲的 3D 圆柱折痕与冗余按钮）
 */
export function BroadsheetTableEdgeBend() {
  return (
    <div
      id="broadsheet-fold-crease"
      aria-hidden
      className="relative z-20 mx-auto w-full bg-canvas px-4 py-3 sm:px-8"
    >
      <div className="flex items-center gap-4">
        <div className="h-[1px] flex-1 bg-[var(--ink-rule)]" />
        <span className="font-mono text-[9.5px] uppercase tracking-[0.28em] text-[var(--ink-meta)]">
          SECTION II · ARCHIVE &amp; GALLERY
        </span>
        <div className="h-[1px] flex-1 bg-[var(--ink-rule)]" />
      </div>
    </div>
  );
}

interface BroadsheetLowerRollProps {
  children: ReactNode;
  className?: string;
}

export function BroadsheetLowerRoll({ children, className }: BroadsheetLowerRollProps) {
  return <div className={cn("relative z-20 w-full bg-canvas", className)}>{children}</div>;
}
