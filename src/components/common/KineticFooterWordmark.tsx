"use client";

import { ArrowUp } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import type { GalleryFilter } from "@/lib/types";

interface KineticFooterWordmarkProps {
  name: string;
  onScrollToTop: () => void;
  onJumpSection?: (filter: GalleryFilter) => void;
}

/**
 * 参考 Monument TV 底部互动巨型品牌字标 + The Fold 报刊版权底栏：
 * 鼠标掠过 MARSFLIER 巨型字母时，每个字母依据光标距离产生细腻的物理上浮、微倾与墨金高亮。
 */
export function KineticFooterWordmark({
  name,
  onScrollToTop,
  onJumpSection,
}: KineticFooterWordmarkProps) {
  const { motionEnabled, playSound } = useSensory();
  const letters = (name || "MARSFLIER").toUpperCase().split("");
  const containerRef = useRef<HTMLDivElement>(null);
  const [pointerRatio, setPointerRatio] = useState<number | null>(null);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!motionEnabled || e.pointerType !== "mouse") return;
      const box = containerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const ratio = (e.clientX - box.left) / box.width;
      setPointerRatio(Math.max(0, Math.min(1, ratio)));
    },
    [motionEnabled],
  );

  const quickLinks: { label: string; filter: GalleryFilter }[] = [
    { label: "随笔", filter: "essay" },
    { label: "胶片", filter: "photo" },
    { label: "书架", filter: "bookshelf" },
    { label: "黑胶", filter: "music" },
    { label: "归档", filter: "archive" },
  ];

  return (
    <footer className="mt-20 border-t border-subtle pt-10 pb-20 md:mt-24 md:pb-12">
      {/* 顶部报刊式版权与快捷索引行 */}
      <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
          <span className="font-semibold text-ink">{name}</span>
          <span className="opacity-35">/</span>
          <span>INK JOURNAL · EDITION 2026</span>
          <span className="hidden opacity-35 md:inline">/</span>
          <span className="hidden md:inline">WRITTEN BEYOND THE ALGORITHM</span>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
          {onJumpSection && (
            <div className="flex flex-wrap items-center gap-1">
              {quickLinks.map((item) => (
                <button
                  key={item.filter}
                  type="button"
                  onClick={() => {
                    playSound("click");
                    onJumpSection(item.filter);
                  }}
                  onMouseEnter={() => playSound("hover")}
                  className="rounded-full px-2.5 py-1 font-serif text-[12px] text-muted transition-colors hover:bg-subtle/60 hover:text-ink"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* 磁吸分离回顶按钮 */}
          <button
            type="button"
            onClick={() => {
              playSound("click");
              onScrollToTop();
            }}
            onMouseEnter={() => playSound("hover")}
            className="magnetic-pill group inline-flex shrink-0 items-center gap-2 rounded-full border border-subtle bg-card py-1.5 pl-4 pr-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:border-accent/55 hover:text-ink"
          >
            <span>回到扉页</span>
            <span className="magnetic-pill__badge grid size-6 place-items-center rounded-full bg-ink text-canvas">
              <ArrowUp className="size-3.5" strokeWidth={1.8} />
            </span>
          </button>
        </div>
      </div>

      {/* 巨型物理互动字标 */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setPointerRatio(null)}
        aria-label={name}
        className="mt-8 flex w-full select-none items-baseline justify-between overflow-hidden py-3"
      >
        {letters.map((ch, idx) => {
          const center = letters.length > 1 ? idx / (letters.length - 1) : 0.5;
          const dist = pointerRatio === null ? 99 : Math.abs(pointerRatio - center);
          const influence = pointerRatio === null ? 0 : Math.max(0, 1 - dist * 3.4);
          const dir = pointerRatio === null ? 0 : center >= pointerRatio ? 1 : -1;

          const translateY = -influence * 18;
          const rotate = dir * influence * 5.5;
          const scale = 1 + influence * 0.08;

          return (
            <span
              key={`${ch}-${idx}`}
              onMouseEnter={() => playSound("hover")}
              style={{
                transform:
                  motionEnabled && influence > 0.01
                    ? `translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${rotate.toFixed(1)}deg) scale(${scale.toFixed(3)})`
                    : "translate3d(0, 0, 0) rotate(0deg) scale(1)",
                color:
                  influence > 0.45
                    ? "var(--accent)"
                    : "color-mix(in srgb, var(--text-primary) 88%, transparent)",
              }}
              className="font-display inline-block text-[clamp(2.8rem,11.8vw,10.5rem)] font-black leading-[0.88] tracking-[-0.03em] transition-[transform,color] duration-300 ease-out will-change-transform"
            >
              {ch}
            </span>
          );
        })}
      </div>
    </footer>
  );
}
