"use client";

import { Daylight } from "./Daylight";
import { motion } from "framer-motion";
import {
  Bookmark,
  KeyRound,
  Moon,
  Palette,
  Sun,
} from "lucide-react";
import { useLenis } from "lenis/react";
import { useCallback, useState, type RefObject } from "react";
import { BroadsheetFrontPage } from "@/components/hero/BroadsheetFrontPage";
import { HeroIntroCurtain } from "@/components/hero/HeroIntroCurtain";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import {
  DARK_PALETTES,
  LIGHT_PALETTES,
  useTheme,
} from "@/components/providers/ThemeProvider";
import type { Entry, GalleryFilter, Profile } from "@/lib/types";

interface HeroColophonProps {
  profile: Profile;
  entries?: Entry[];
  stats: { label: string; value: number }[];
  /** 第 2 屏容器，用于下滑按钮定位 */
  galleryRef: RefObject<HTMLElement | null>;
  /** 打开访客通行证与登录抽屉 */
  onOpenSearch: () => void;
  onOpenReaderPass: () => void;
  /** 直达访客主页与创作广场 */
  onEnterCommunity: () => void;
  /** 头版导航快捷直达某个画廊分区 */
  onJumpSection?: (filter: GalleryFilter) => void;
  /** 点击头版头条文章或每日人物关联小传时直接展开阅读 */
  onSelectEntry?: (entry: Entry) => void;
}

export function HeroColophon({
  profile,
  entries,
  stats,
  galleryRef,
  onOpenReaderPass,
  onOpenSearch,
  onEnterCommunity,
  onJumpSection,
  onSelectEntry,
}: HeroColophonProps) {
  const [introDone, setIntroDone] = useState(false);
  const handleIntroFinish = useCallback(() => setIntroDone(true), []);
  const lenis = useLenis();
  const { theme, palette, lightPalette, toggleTheme, setPalette, setLightPalette } = useTheme();

  const scrollToPortal = useCallback(() => {
    const el = galleryRef.current;
    if (!el) return;
    if (lenis) {
      lenis.scrollTo(el, { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, [galleryRef, lenis]);

  const cyclePalette = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (theme === "dark") {
        const idx = DARK_PALETTES.findIndex((p) => p.key === palette);
        const next = DARK_PALETTES[(idx + 1) % DARK_PALETTES.length];
        setPalette(next.key, e);
      } else {
        const idx = LIGHT_PALETTES.findIndex((p) => p.key === lightPalette);
        const next = LIGHT_PALETTES[(idx + 1) % LIGHT_PALETTES.length];
        setLightPalette(next.key, e);
      }
    },
    [theme, palette, lightPalette, setPalette, setLightPalette],
  );

  return (
    <>
      <HeroIntroCurtain name={profile.name} onFinish={handleIntroFinish} />

      <motion.div
        initial={false}
        animate={
          introDone
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: 0.92, y: 14, scale: 0.992 }
        }
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="will-change-transform"
      >
      <BroadsheetFrontPage
        profile={profile}
        entries={entries}
        stats={stats}
        onOpenSearch={onOpenSearch}
        onScrollToPortal={scrollToPortal}
        onEnterCommunity={onEnterCommunity}
        onJumpSection={onJumpSection}
        onSelectEntry={onSelectEntry}
        rightHeaderSlot={
          <>
            <HeroReaderPassButton onClick={onOpenReaderPass} />
            <Daylight />
            <button
              type="button"
              onClick={cyclePalette}
              aria-label="切换当前配色方案"
              title="切换配色方案（支持 6 套主题）"
              className="grid size-8 shrink-0 place-items-center rounded-full border border-subtle bg-card text-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              <Palette className="size-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={theme === "dark" ? "切换到浅色主题" : "切换到暗夜主题"}
              title={theme === "dark" ? "切换到浅色主题" : "切换到暗夜主题"}
              className="grid size-8 shrink-0 place-items-center rounded-full border border-subtle bg-card text-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              {theme === "dark" ? (
                <Sun className="size-3.5" strokeWidth={1.6} />
              ) : (
                <Moon className="size-3.5" strokeWidth={1.6} />
              )}
            </button>
          </>
        }
      />
      </motion.div>
    </>
  );
}

function HeroReaderPassButton({ onClick }: { onClick: () => void }) {
  const { user, isAdmin, displayName, bookmarks, loading } = useReaderAuth();
  const initial = (displayName || "R").trim().slice(0, 1).toUpperCase();

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      aria-label={user ? `打开 ${displayName} 的访客空间` : "访客登录与通行证"}
      title={user ? `${displayName} · 点击查看收藏与足迹` : "用邮箱登录或注册访客通行证"}
      className="group relative flex items-center gap-2 rounded-full border border-subtle bg-card py-1 pl-1.5 pr-3 text-ink transition-colors hover:border-ink/45"
    >
      {user ? (
        <>
          <span className="relative grid size-5 shrink-0 place-items-center rounded-full border border-accent/50 bg-accent/15 font-serif text-[10.5px] font-bold text-accent">
            {initial}
            <span className="absolute -bottom-0.5 -right-0.5 size-1.5 rounded-full border border-canvas bg-emerald-500" />
          </span>
          <span className="max-w-[76px] truncate text-[11.5px] font-medium tracking-wide sm:max-w-[96px]">
            {displayName}
          </span>
          {bookmarks.length > 0 ? (
            <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] tabular-nums text-accent">
              <Bookmark className="size-2.5 fill-accent/40" />
              {bookmarks.length}
            </span>
          ) : (
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.18em] text-muted sm:inline">
              {isAdmin ? "EDITOR" : "PASS"}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="grid size-5 shrink-0 place-items-center rounded-full border border-subtle text-muted transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
            <KeyRound className="size-2.5" strokeWidth={1.9} />
          </span>
          <span className="text-[11.5px] font-medium tracking-wide">
            {loading ? "访客" : "访客登录"}
          </span>
        </>
      )}
    </motion.button>
  );
}
