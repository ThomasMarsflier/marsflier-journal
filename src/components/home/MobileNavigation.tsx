"use client";

import { Home, LayoutGrid, Network, Search, UserRound } from "lucide-react";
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
  </nav>;
}
