"use client";

import Link from "next/link";
import { Home, LayoutGrid, Network, Search, UserRound, MoreHorizontal } from "lucide-react";
import type { GalleryFilter } from "@/lib/types";

export function MobileNavigation({ onSection, onSearch, onAccount }: {
  onSection: (filter: GalleryFilter) => void;
  onSearch: () => void;
  onAccount: () => void;
}) {
  return <nav aria-label="手机快捷导航" className="mobile-navigation fixed inset-x-4 bottom-[calc(10px+env(safe-area-inset-bottom))] z-30 flex justify-around rounded-2xl border border-subtle bg-card/95 p-1 shadow-xl backdrop-blur-md md:hidden">
    {[
      { label: "首页", icon: Home, action: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
      { label: "画廊", icon: LayoutGrid, action: () => onSection("all") },
      { label: "星空", icon: Network, action: () => onSection("graph") },
      { label: "搜索", icon: Search, action: onSearch },
      { label: "访客", icon: UserRound, action: onAccount },
    ].map(({label, icon: Icon, action}) => <button key={label} onClick={action} className="flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] text-muted hover:bg-accent/10 hover:text-ink"><Icon size={17}/>{label}</button>)}
    <details className="relative">
      <summary className="flex min-h-12 min-w-12 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-xl text-[10px] text-muted"><MoreHorizontal size={17}/>更多</summary>
      <div aria-label="全部分区" className="absolute bottom-16 right-0 grid max-h-[60dvh] w-64 grid-cols-2 gap-1 overflow-y-auto rounded-2xl border border-subtle bg-card p-3 shadow-xl">
        <Link href="/studio" className="col-span-2 p-2 text-center font-serif text-sm text-[var(--ink-vermilion)]">读者副刊 · 编排我的主页 ↗</Link>
        {([
          ["essay","随笔"],["thought","闪念"],["photo","影像"],["media","书影音"],["figures","人物"],["politics","政见"],["prompts","提示词"],["tech","工程"],["study","学习笔记"],["music","黑胶"],["bookshelf","书架"],["archive","时间归档"],["now","此刻的我"],["annual","年度回顾"],["community","访客广场"],
        ] as [GalleryFilter,string][]).map(([value,label])=><button key={value} onClick={e=>{const details=e.currentTarget.closest("details");if(details)details.open=false;onSection(value)}} className="min-h-11 rounded-xl px-3 text-left text-xs text-muted hover:bg-accent/10 hover:text-ink">{label}</button>)}
      </div>
    </details>
  </nav>;
}
