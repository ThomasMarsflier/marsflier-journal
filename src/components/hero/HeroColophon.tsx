"use client";

import { motion } from "framer-motion";
import {
  AtSign,
  Bookmark,
  Globe,
  KeyRound,
  Mail,
  Moon,
  Palette,
  Rss,
  Sun,
} from "lucide-react";
import { useLenis } from "lenis/react";
import { useCallback, useMemo, useState, type RefObject } from "react";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { SubscribeInline } from "@/components/common/SubscribeInline";
import { HeroIntroCurtain } from "@/components/hero/HeroIntroCurtain";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import {
  DARK_PALETTES,
  LIGHT_PALETTES,
  useTheme,
} from "@/components/providers/ThemeProvider";
import { OrbitHero, type OrbitCardItem } from "@/components/ui/orbit-cards-hero";
import type { Entry, GalleryFilter, Profile, SocialLink } from "@/lib/types";

interface HeroColophonProps {
  profile: Profile;
  entries?: Entry[];
  stats: { label: string; value: number }[];
  /** 第 2 屏容器，用于下滑按钮定位 */
  galleryRef: RefObject<HTMLElement | null>;
  /** 打开访客通行证与登录抽屉 */
  onOpenReaderPass: () => void;
  /** 直达访客主页与创作广场 */
  onEnterCommunity: () => void;
  /** 顶部胶囊导航快捷直达某个画廊分区 */
  onJumpSection?: (filter: GalleryFilter) => void;
}

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

const SOCIAL_ICON: Record<
  SocialLink["icon"],
  (p: { className?: string }) => React.ReactNode
> = {
  github: GithubIcon,
  mail: (p) => <Mail strokeWidth={1.5} {...p} />,
  rss: (p) => <Rss strokeWidth={1.5} {...p} />,
  globe: (p) => <Globe strokeWidth={1.5} {...p} />,
  at: (p) => <AtSign strokeWidth={1.5} {...p} />,
};

const ORBIT_COLLECTIONS: OrbitCardItem[] = [
  { title: "Essays", subtitle: "慢读随笔 · 深度思考", accentClass: "ic-g" },
  { title: "Fragments", subtitle: "灵感闪念 · 只言片语", accentClass: "ic-p" },
  { title: "Frames", subtitle: "35mm 光影 · 胶片暗房", accentClass: "ic-o" },
  { title: "Bookshelf", subtitle: "微信读书 · 藏书笔记", accentClass: "ic-b" },
  { title: "Vinyl", subtitle: "私藏黑胶 · 访客歌单", accentClass: "ic-k" },
  { title: "Studio", subtitle: "访客广场 · 自由创作", accentClass: "ic-t" },
];

export function HeroColophon({
  profile,
  entries = [],
  stats,
  galleryRef,
  onOpenReaderPass,
  onEnterCommunity,
  onJumpSection,
}: HeroColophonProps) {
  const [, setIntroDone] = useState(false);
  const handleIntroFinish = useCallback(() => setIntroDone(true), []);
  const lenis = useLenis();
  const { theme, palette, lightPalette, toggleTheme, setPalette, setLightPalette } = useTheme();

  const scrollToPortal = useCallback(() => {
    const el = galleryRef.current;
    if (!el) return;
    if (lenis) {
      lenis.scrollTo(el, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, [galleryRef, lenis]);

  // 快捷循环切换当前明/暗模式下的色板，方便在扉页直接体验全部 6 套主题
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

  // 从已发布作品中挑选真实封面图作为 3D 环绕画廊的视觉切片
  const tileImages = useMemo(() => {
    const covers: string[] = [];
    for (const item of entries) {
      if (item.cover_url && !covers.includes(item.cover_url)) {
        covers.push(item.cover_url);
      }
      if (covers.length >= 6) break;
    }
    if (covers.length === 0) {
      if (profile.hero_backdrop_url) covers.push(profile.hero_backdrop_url);
      if (profile.portrait_url) covers.push(profile.portrait_url);
    }
    return covers;
  }, [entries, profile.hero_backdrop_url, profile.portrait_url]);

  const rightCardAvatars = useMemo(() => {
    const list: string[] = [];
    if (profile.avatar_url) list.push(profile.avatar_url);
    for (const img of tileImages) {
      if (!list.includes(img)) list.push(img);
      if (list.length >= 3) break;
    }
    return list;
  }, [profile.avatar_url, tileImages]);

  const subtitle = useMemo(() => {
    if (profile.bio.length >= 2) {
      return `${profile.bio[0]}\n${profile.bio[1]}`;
    }
    return profile.bio[0] || "在安静的文字、光影与旋律里，记录不必迎合算法的慢生活。";
  }, [profile.bio]);

  const navItems = useMemo(
    () => [
      {
        label: "探索画廊",
        active: true,
        onClick: () => (onJumpSection ? onJumpSection("all") : scrollToPortal()),
      },
      {
        label: "光影胶片",
        onClick: () => (onJumpSection ? onJumpSection("photo") : scrollToPortal()),
      },
      {
        label: "私藏黑胶",
        onClick: () => (onJumpSection ? onJumpSection("music") : scrollToPortal()),
      },
      {
        label: "访客广场",
        onClick: onEnterCommunity,
      },
    ],
    [onJumpSection, onEnterCommunity, scrollToPortal],
  );

  return (
    <>
      <HeroIntroCurtain name={profile.name} onFinish={handleIntroFinish} />

      <OrbitHero
        brand={profile.name}
        eyebrow="NO.01 — PERSONAL DIGITAL GARDEN — 2026"
        titleLine1={profile.name}
        titleLine2={profile.slogan}
        subtitle={subtitle}
        primaryCta="访客广场 · 创作我的作品"
        onPrimaryCta={onEnterCommunity}
        secondaryCta="推开数字门厅"
        onSecondaryCta={scrollToPortal}
        portraitUrl={profile.portrait_url}
        portraitAlt={`${profile.name} 的视觉肖像`}
        orbitCards={ORBIT_COLLECTIONS}
        tileImages={tileImages}
        navItems={navItems}
        leftCardTitle="数字花园脉搏"
        leftCardSubtitle="持续生长的随笔、书架与黑胶"
        leftCardStats={stats}
        rightCardTitle="访客创作广场"
        rightCardSubtitle={"定制你的主页与歌单，\n分享属于你的作品。"}
        rightCardAvatars={rightCardAvatars}
        onRightCardClick={onEnterCommunity}
        badgeText="MARSFLIER DIGITAL GARDEN • SLOW READING •"
        bottomRightTitle="Less noise."
        bottomRightSubtitle="More clarity."
        onScrollDown={scrollToPortal}
        ringSeconds={48}
        brandSlot={
          <div className="flex items-center gap-3">
            <BrandEmblem className="size-10 shrink-0 transition-transform duration-700 hover:rotate-6 sm:size-11" />
            <div className="leading-tight">
              <div
                style={{
                  fontFamily:
                    'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
                }}
                className="font-script text-[21px] leading-none tracking-[0.03em] text-ink"
              >
                {profile.name}
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.26em] text-muted">
                Digital Garden
              </div>
            </div>
          </div>
        }
        rightHeaderSlot={
          <>
            <div className="hidden xl:block">
              <StatusPill label={profile.status.label} detail={profile.status.detail} />
            </div>
            <HeroReaderPassButton onClick={onOpenReaderPass} />
            <button
              type="button"
              onClick={cyclePalette}
              aria-label="切换当前配色方案"
              title="切换配色方案（支持 6 套主题）"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-subtle bg-glass text-muted backdrop-blur-xl transition-colors hover:border-accent/50 hover:text-ink"
            >
              <Palette className="size-4" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={theme === "dark" ? "切换到浅色主题" : "切换到暗夜主题"}
              title={theme === "dark" ? "切换到浅色主题" : "切换到暗夜主题"}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-subtle bg-glass text-muted backdrop-blur-xl transition-colors hover:border-accent/50 hover:text-ink"
            >
              {theme === "dark" ? (
                <Sun className="size-4" strokeWidth={1.6} />
              ) : (
                <Moon className="size-4" strokeWidth={1.6} />
              )}
            </button>
          </>
        }
        bottomLeftSlot={
          <div className="flex flex-wrap items-center gap-2">
            <ul className="flex items-center gap-1.5">
              {profile.socials.map((s) => {
                const Icon = SOCIAL_ICON[s.icon];
                return (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      aria-label={s.label}
                      target={s.href.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                      className="liquid-glass-surface liquid-glass-btn grid size-9 place-items-center rounded-full text-muted transition-colors hover:text-ink"
                    >
                      <Icon className="size-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
            <SubscribeInline source="colophon" variant="compact" />
          </div>
        }
      />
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
      className="liquid-glass-surface liquid-glass-btn group relative flex items-center gap-2 rounded-full border border-accent/35 py-1.5 pl-1.5 pr-3 text-ink transition-all hover:border-accent/70 sm:pr-3.5"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-r from-accent/[0.08] via-transparent to-accent/[0.06] opacity-70 transition-opacity group-hover:opacity-100"
      />

      {user ? (
        <>
          <span className="relative grid size-6 shrink-0 place-items-center rounded-full border border-accent/50 bg-accent/18 font-serif text-[11px] font-bold text-accent">
            {initial}
            <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-canvas bg-emerald-500" />
          </span>
          <span className="relative max-w-[80px] truncate text-[12px] font-medium tracking-wide sm:max-w-[104px] sm:text-[12.5px]">
            {displayName}
          </span>
          {bookmarks.length > 0 ? (
            <span className="relative inline-flex items-center gap-0.5 rounded-full border border-accent/30 bg-accent/12 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-accent">
              <Bookmark className="size-2.5 fill-accent/40" />
              {bookmarks.length}
            </span>
          ) : (
            <span className="relative hidden font-mono text-[9px] uppercase tracking-[0.2em] text-accent/90 sm:inline">
              {isAdmin ? "CREATOR" : "PASS"}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="relative grid size-6 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/14 text-accent transition-transform duration-300 group-hover:rotate-12 group-hover:bg-accent group-hover:text-[#171412]">
            <KeyRound className="size-3" strokeWidth={1.9} />
          </span>
          <span className="relative text-[12px] font-medium tracking-wide sm:text-[12.5px]">
            {loading ? "访客" : "访客登录"}
          </span>
          <span className="relative hidden h-3 w-px bg-[var(--border-subtle)] sm:inline-block" />
          <span className="relative hidden font-mono text-[9.5px] uppercase tracking-[0.22em] text-accent sm:inline">
            PASS
          </span>
        </>
      )}
    </motion.button>
  );
}

function StatusPill({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="liquid-glass-surface flex items-center gap-2 rounded-full py-2 pl-3 pr-3.5">
      <span className="relative flex size-2.5 shrink-0 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full bg-emerald-500/50"
          animate={{ scale: [1, 2.4], opacity: [0.6, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
        />
        <motion.span
          className="relative size-2 rounded-full bg-emerald-500"
          animate={{ opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </span>
      <span className="text-[12.5px]">
        <span className="font-medium">{label}</span>
        <span className="mx-1.5 text-muted">·</span>
        <span className="text-muted">{detail}</span>
      </span>
    </div>
  );
}
