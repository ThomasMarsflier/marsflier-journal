"use client";

import Link from "next/link";
import { Home, LayoutGrid, Network, Search, UserRound, MoreHorizontal } from "lucide-react";
import type { GalleryFilter } from "@/lib/types";

export function MobileNavigation({ onSection, onSearch, onAccount }: {
  onSection: (filter: GalleryFilter) => void;
  onSearch: () => void;
  onAccount: () => void;
}) {
  return (
    <nav
      aria-label="手机快捷导航"
      className="mobile-navigation fixed inset-x-3 bottom-[calc(8px+env(safe-area-inset-bottom))] z-30 flex items-center justify-around rounded-2xl border border-subtle bg-canvas/94 px-1 py-1 shadow-[0_12px_40px_-10px_rgba(0,0,0,0.45)] backdrop-blur-xl md:hidden"
    >
      {[
        { label: "首页", icon: Home, action: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
        { label: "画廊", icon: LayoutGrid, action: () => onSection("all") },
        { label: "星图", icon: Network, action: () => onSection("graph") },
        { label: "搜索", icon: Search, action: onSearch },
        { label: "访客", icon: UserRound, action: onAccount },
      ].map(({ label, icon: Icon, action }) => (
        <button
          key={label}
          type="button"
          onClick={action}
          className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] text-ink/75 transition-colors hover:bg-accent/10 hover:text-ink"
        >
          <Icon size={17} strokeWidth={1.7} />
          <span>{label}</span>
        </button>
      ))}
      <details className="relative">
        <summary className="flex min-h-11 min-w-11 cursor-pointer list-none flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] text-ink/75">
          <MoreHorizontal size={17} strokeWidth={1.7} />
          <span>更多</span>
        </summary>
        <div
          aria-label="全部分区"
          className="absolute bottom-14 right-0 grid max-h-[60dvh] w-64 grid-cols-2 gap-1 overflow-y-auto rounded-2xl border border-subtle bg-card/98 p-3 shadow-2xl backdrop-blur-xl"
        >
          <Link
            href="/studio"
            className="col-span-2 rounded-xl border border-subtle/70 bg-canvas/60 p-2 text-center font-serif text-sm text-[var(--ink-vermilion)]"
          >
            读者副刊 · 编排我的主页 ↗
          </Link>
          {(
            [
              ["essay", "随笔"],
              ["thought", "闪念"],
              ["photo", "影像"],
              ["media", "书影音"],
              ["figures", "人物"],
              ["politics", "政见"],
              ["prompts", "提示词"],
              ["tech", "工程"],
              ["study", "学习笔记"],
              ["music", "黑胶"],
              ["bookshelf", "书架"],
              ["archive", "时间归档"],
              ["now", "此刻的我"],
              ["annual", "年度回顾"],
              ["community", "访客广场"],
            ] as [GalleryFilter, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={(e) => {
                const details = e.currentTarget.closest("details");
                if (details) details.open = false;
                onSection(value);
              }}
              className="min-h-10 rounded-xl px-3 text-left text-xs text-ink/80 hover:bg-accent/10 hover:text-ink"
            >
              {label}
            </button>
          ))}
        </div>
      </details>
    </nav>
  );
}
