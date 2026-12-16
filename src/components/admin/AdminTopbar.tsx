"use client";

import {
  ArrowUpRight,
  Feather,
  LayoutGrid,
  LogOut,
  MessageSquareHeart,
  Music2,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/admin/actions";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { DARK_PALETTES, LIGHT_PALETTES, useTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "内容管理", icon: LayoutGrid, exact: true },
  { href: "/admin/editor", label: "写作台", icon: Feather, exact: false },
  { href: "/admin/music", label: "私藏音乐", icon: Music2, exact: true },
  { href: "/admin/interactions", label: "互动与订阅", icon: MessageSquareHeart, exact: true },
  { href: "/admin/users", label: "访客名册", icon: Users, exact: true },
  { href: "/admin/profile", label: "报刊与头版", icon: UserRound, exact: true },
];

export function AdminTopbar({ userEmail }: { userEmail?: string | null }) {
  const pathname = usePathname();
  const { theme, palette, lightPalette, setPalette, setLightPalette } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-subtle bg-glass backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-8">
        {/* 左侧：印章 + 导航 */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-6">
          <Link href="/admin" className="flex shrink-0 items-center gap-2.5">
            <BrandEmblem className="size-9 shrink-0 sm:size-10" />
            <div className="hidden leading-tight sm:block">
              <div className="font-serif text-sm font-semibold tracking-[0.14em]">Marsflier</div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-muted">
                Creator Studio
              </div>
            </div>
          </Link>

          <nav
            aria-label="后台导航"
            className="mobile-scroll-x flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] transition-colors sm:px-3.5 sm:text-[13px]",
                    active
                      ? "bg-card font-medium text-ink shadow-sm ring-1 ring-[var(--border-subtle)]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <Icon className="size-3.5" strokeWidth={1.6} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* 右侧：邮箱、前台预览、切主题、退出 */}
        <div className="flex items-center gap-2">
          {userEmail && (
            <span className="hidden font-mono text-[11px] text-muted lg:inline">
              {userEmail}
            </span>
          )}

          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            <span className="hidden sm:inline">前台报刊</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.6} />
          </Link>

          {/* 4 套暗黑配色 + 暖纸亮色快速切换胶囊 */}
          <div className="hidden items-center gap-1 rounded-full border border-subtle bg-card px-2 py-1 sm:flex">
            {DARK_PALETTES.map((p) => {
              const active = theme === "dark" && palette === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  title={`${p.en} · ${p.zh}`}
                  aria-label={`切换到 ${p.zh}`}
                  onClick={(e) => setPalette(p.key, e)}
                  className={cn(
                    "size-4 rounded-full border transition-transform hover:scale-115",
                    active ? "scale-115 border-ink ring-2 ring-accent/50" : "border-white/25",
                  )}
                  style={{
                    background: `linear-gradient(135deg, ${p.swatchAccent} 0%, ${p.swatchAccent2} 55%, ${p.swatchAccent3} 100%)`,
                  }}
                />
              );
            })}
            <span className="mx-0.5 h-3 w-px bg-[var(--border-subtle)]" />
            {LIGHT_PALETTES.map((lp) => {
              const active = theme === "light" && lightPalette === lp.key;
              return (
                <button
                  key={lp.key}
                  type="button"
                  title={`${lp.en} · ${lp.zh}`}
                  aria-label={`切换到 ${lp.zh}`}
                  onClick={(e) => setLightPalette(lp.key, e)}
                  className={cn(
                    "size-4 rounded-full border transition-transform hover:scale-115",
                    active ? "scale-115 border-ink ring-2 ring-accent/50" : "border-black/20",
                  )}
                  style={{
                    background: `linear-gradient(135deg, ${lp.swatchCanvas} 20%, ${lp.swatchInk} 58%, ${lp.swatchAccent} 100%)`,
                  }}
                />
              );
            })}
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              aria-label="退出登录"
              title="退出登录"
              className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
            >
              <LogOut className="size-3.5" strokeWidth={1.6} />
              <span className="hidden sm:inline">退出</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
