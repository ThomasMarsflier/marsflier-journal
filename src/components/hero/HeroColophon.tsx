"use client";

import { motion, useMotionValue, useScroll, useTransform } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  AtSign,
  Bookmark,
  Globe,
  KeyRound,
  Mail,
  Moon,
  PenLine,
  Rss,
  Sun,
} from "lucide-react";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { SubscribeInline } from "@/components/common/SubscribeInline";
import { HeroDissolveParticles } from "@/components/hero/HeroDissolveParticles";
import { HeroIntroCurtain } from "@/components/hero/HeroIntroCurtain";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import type { Profile, SocialLink } from "@/lib/types";
import { EASE } from "@/lib/motion";

interface HeroColophonProps {
  profile: Profile;
  stats: { label: string; value: number }[];
  /** 第 2 屏容器，用于计算退场进度 */
  galleryRef: RefObject<HTMLElement | null>;
  /** 打开访客通行证与登录抽屉 */
  onOpenReaderPass: () => void;
  /** 直达访客主页与创作广场 */
  onEnterCommunity: () => void;
}

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

const SOCIAL_ICON: Record<SocialLink["icon"], (p: { className?: string }) => React.ReactNode> = {
  github: GithubIcon,
  mail: (p) => <Mail strokeWidth={1.5} {...p} />,
  rss: (p) => <Rss strokeWidth={1.5} {...p} />,
  globe: (p) => <Globe strokeWidth={1.5} {...p} />,
  at: (p) => <AtSign strokeWidth={1.5} {...p} />,
};

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: EASE },
});

export function HeroColophon({
  profile,
  stats,
  galleryRef,
  onOpenReaderPass,
  onEnterCommunity,
}: HeroColophonProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [introDone, setIntroDone] = useState(false);
  const handleIntroFinish = useCallback(() => setIntroDone(true), []);
  const lenis = useLenis();
  const { theme, toggleTheme } = useTheme();

  // 直接基于窗口 scrollY / 视口高度计算第 1 屏消散进度（0 → 1），完全不受 sticky 定位影响
  const { scrollY } = useScroll();
  const dissolveProgress = useMotionValue(0);

  useEffect(() => {
    const sync = (latestY: number) => {
      const vh = Math.max(1, window.innerHeight);
      dissolveProgress.set(Math.max(0, Math.min(1, latestY / vh)));
    };
    sync(window.scrollY);
    const unsub = scrollY.on("change", sync);
    const onResize = () => sync(window.scrollY);
    window.addEventListener("resize", onResize);
    return () => {
      unsub();
      window.removeEventListener("resize", onResize);
    };
  }, [dissolveProgress, scrollY]);

  // 外层辅助元素柔和退场；主体文字与肖像在 0.02 → 0.11 迅速归零交棒给粒子画布，彻底消除残影
  const chromeOpacity = useTransform(dissolveProgress, [0, 0.05, 0.28], [1, 0.85, 0]);
  const dissolveTargetOpacity = useTransform(dissolveProgress, [0, 0.02, 0.11], [1, 0.9, 0]);

  const scrollToGallery = () => {
    const el = galleryRef.current;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <HeroIntroCurtain name={profile.name} onFinish={handleIntroFinish} />

      <section
        ref={sectionRef}
        id="colophon"
        className="sticky top-0 z-0 h-[100svh] overflow-hidden"
        aria-label="个人扉页"
      >
      {/* 沉浸式高清视觉底图：暗夜呈现曜石展厅电影感，暖纸保持极淡纸韵 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <motion.img
          src={profile.hero_backdrop_url}
          alt=""
          fetchPriority="high"
          decoding="async"
          initial={{ scale: 1.07, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.6, ease: EASE }}
          className="size-full object-cover object-center opacity-[0.07] transition-opacity duration-700 dark:opacity-[0.58]"
        />
        {/* 暗夜左侧文字阅读暗角与底部融黑过渡 */}
        <div className="absolute inset-0 hidden bg-gradient-to-r from-[#07070A] via-[#07070A]/75 to-[#07070A]/25 dark:block" />
        <div className="absolute inset-0 hidden bg-gradient-to-t from-[#07070A] via-transparent to-[#07070A]/55 dark:block" />
        {/* 暖纸柔雾蒙层 */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#F6F4EF] via-[#F6F4EF]/88 to-[#F6F4EF]/65 dark:hidden" />
      </div>

      <div className="relative z-10 mx-auto flex h-full max-w-[1320px] flex-col px-6 pb-8 pt-6 md:px-12 md:pt-8">
        {/* 顶栏：印章 + 实时状态 + 主题切换 */}
        <motion.header
          {...rise(0.05)}
          style={{ opacity: chromeOpacity }}
          className="flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3.5">
            <BrandEmblem className="size-12 shrink-0 transition-transform duration-700 hover:rotate-6" />
            <div className="hidden leading-tight sm:block">
              <div
                style={{ fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive' }}
                className="font-script text-[22px] leading-none tracking-[0.03em]"
              >
                {profile.name}
              </div>
              <div className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.26em] text-muted">
                Digital Garden
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <StatusPill label={profile.status.label} detail={profile.status.detail} />
            <HeroReaderPassButton onClick={onOpenReaderPass} />
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={theme === "dark" ? "切换到暖纸模式" : "切换到暗夜模式"}
              title={theme === "dark" ? "切换到暖纸模式" : "切换到暗夜模式"}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-subtle bg-glass text-muted backdrop-blur-xl transition-colors hover:border-accent/50 hover:text-ink"
            >
              {theme === "dark" ? (
                <Sun className="size-4" strokeWidth={1.6} />
              ) : (
                <Moon className="size-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </motion.header>

        {/* 主体 */}
        <div className="grid flex-1 items-center gap-10 py-6 md:grid-cols-[1.3fr_0.7fr] md:gap-16 lg:gap-24">
          <div className="max-w-2xl">
            <motion.p
              {...rise(0.15)}
              style={{ opacity: chromeOpacity }}
              className="mb-6 font-mono text-[11px] uppercase tracking-[0.32em] text-muted"
            >
              No.01 — Personal Colophon — 2026
            </motion.p>

            {/* 粒子化交棒区：滚动时 DOM 文字迅速隐去，由同坐标像素粒子接管并随风消散/回滚聚合 */}
            <motion.div style={{ opacity: dissolveTargetOpacity }}>
              <motion.h1
                data-dissolve="title"
                {...rise(0.25)}
                style={{ fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive' }}
                className="font-script text-[clamp(4.4rem,10.5vw,9.2rem)] font-normal leading-[1.08] tracking-[0.02em]"
              >
                {profile.name}
                <span className="ml-1 font-serif text-[0.72em] text-accent">.</span>
              </motion.h1>

              <motion.p {...rise(0.35)} className="mt-4 text-[13px] tracking-[0.24em] text-muted">
                {profile.name_en}
              </motion.p>

              <motion.p
                data-dissolve="slogan"
                {...rise(0.45)}
                className="mt-8 font-serif text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug"
              >
                {profile.slogan}
              </motion.p>

              <motion.div
                data-dissolve="bio"
                {...rise(0.55)}
                className="mt-6 space-y-1.5 border-l border-subtle pl-5 text-[15px] leading-7 text-muted"
              >
                {profile.bio.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </motion.div>
            </motion.div>

            <motion.div
              data-dissolve="stats"
              {...rise(0.65)}
              style={{ opacity: chromeOpacity }}
              className="mt-8 space-y-5 sm:mt-10"
            >
              {/* 显眼主行动入口：直达访客广场与个人主页创作区（浅色主题使用实心主题墨蓝 #1D2E4A） */}
              <div className="flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  onClick={onEnterCommunity}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="group inline-flex items-center gap-2.5 rounded-full border border-[#1D2E4A] bg-[#1D2E4A] px-5 py-2.5 text-[13.5px] font-medium text-[#F6F7F4] shadow-[0_14px_32px_-10px_rgba(29,46,74,0.5)] transition-all hover:bg-[#16243B] hover:shadow-[0_18px_38px_-10px_rgba(29,46,74,0.62)] dark:border-accent/60 dark:bg-accent dark:text-[#151311] dark:shadow-[0_14px_32px_-10px_rgba(234,91,28,0.4)] dark:hover:brightness-110"
                >
                  <PenLine className="size-4 text-[#EA5B1C] transition-transform duration-300 group-hover:-rotate-12 dark:text-[#151311]" strokeWidth={2} />
                  <span className="tracking-wide">访客广场 · 创作我的作品</span>
                  <span className="hidden rounded-full bg-white/15 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#F6F7F4]/90 sm:inline-block dark:bg-black/15 dark:text-[#151311]">
                    GUEST STUDIO
                  </span>
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </motion.button>
              </div>

              <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
                <dl className="flex gap-8">
                  {stats.map((s) => (
                    <div key={s.label} className="flex flex-col-reverse">
                      <dt className="mt-1 text-xs tracking-wider text-muted">{s.label}</dt>
                      <dd className="font-mono text-3xl font-medium tabular-nums">{String(s.value).padStart(2, "0")}</dd>
                    </div>
                  ))}
                </dl>
                <div className="h-10 w-px bg-[var(--border-subtle)] max-sm:hidden" />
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
                          className="liquid-glass-surface liquid-glass-btn grid size-10 place-items-center rounded-full text-muted hover:text-ink"
                        >
                          <Icon className="size-[18px]" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
                <SubscribeInline source="colophon" variant="compact" />
              </div>
            </motion.div>
          </div>

          <motion.div style={{ opacity: dissolveTargetOpacity }}>
            <PortraitCard src={profile.portrait_url} name={profile.name} ready={introDone} />
          </motion.div>
        </div>

        {/* 下滑提示 */}
        <motion.button
          type="button"
          onClick={scrollToGallery}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{ opacity: chromeOpacity }}
          transition={{ duration: 1, delay: 1.1, ease: EASE }}
          className="group mx-auto flex flex-col items-center gap-2 text-muted transition-colors hover:text-ink"
        >
          <motion.span
            animate={{ y: [0, 6, 0], opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            className="liquid-glass-surface liquid-glass-btn grid size-9 place-items-center rounded-full"
          >
            <ArrowDown className="size-4" strokeWidth={1.5} />
          </motion.span>
          <span className="text-xs tracking-[0.2em]">向下滑动，推开数字门厅</span>
        </motion.button>
      </div>

      {/* 随滚动同步触发的字形与肖像粒子化消散/聚合画布 */}
      <HeroDissolveParticles
        sectionRef={sectionRef}
        progress={dissolveProgress}
        portraitSrc={profile.portrait_url}
        displayName={profile.name}
        ready={introDone}
      />
    </section>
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
      className="liquid-glass-surface liquid-glass-btn group relative flex items-center gap-2 rounded-full border border-accent/35 py-1.5 pl-1.5 pr-3.5 text-ink transition-all hover:border-accent/70 hover:shadow-[0_0_24px_rgba(234,91,28,0.18)]"
    >
      {/* 极细高光流光环 */}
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
          <span className="relative max-w-[84px] truncate text-[12.5px] font-medium tracking-wide sm:max-w-[110px]">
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
          <span className="relative text-[12.5px] font-medium tracking-wide">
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
    <div className="liquid-glass-surface flex items-center gap-2 rounded-full py-2 pl-3 pr-3.5 sm:gap-2.5 sm:pr-4">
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
      <span className="text-[12.5px] sm:text-[13px]">
        <span className="font-medium">{label}</span>
        <span className="mx-1.5 hidden text-muted sm:inline">·</span>
        <span className="hidden text-muted sm:inline">{detail}</span>
      </span>
    </div>
  );
}

/** 手撕锯齿边缘半透明和纸胶带 */
const WASHI_CLIP =
  "polygon(3% 0%, 97% 0%, 100% 18%, 97% 36%, 100% 54%, 97% 72%, 100% 90%, 97% 100%, 3% 100%, 0% 84%, 3% 66%, 0% 48%, 3% 30%, 0% 12%)";

function WashiTape({
  ready,
  delay,
  className,
}: {
  ready: boolean;
  delay: number;
  className: string;
}) {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, scaleX: 0.15, scaleY: 1.18, y: -12 }}
      animate={
        ready
          ? { opacity: 1, scaleX: [0.15, 1.03, 1], scaleY: [1.18, 0.96, 1], y: [-12, 1, 0] }
          : { opacity: 0, scaleX: 0.15, scaleY: 1.18, y: -12 }
      }
      transition={{ duration: 0.52, delay, ease: EASE }}
      style={{ clipPath: WASHI_CLIP }}
      className={`pointer-events-none absolute z-30 h-7 w-28 origin-left border-y border-white/25 bg-[#EAE0CE]/72 shadow-[0_4px_14px_rgba(28,25,23,0.16)] backdrop-blur-[3px] dark:border-white/15 dark:bg-[#E8D5BA]/28 dark:shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${className}`}
    >
      {/* 极淡和纸斜向纤维质感 */}
      <div
        className="size-full opacity-35"
        style={{
          backgroundImage:
            "repeating-linear-gradient(125deg, transparent 0px, transparent 5px, rgba(255,255,255,0.22) 5px, rgba(255,255,255,0.22) 6px)",
        }}
      />
    </motion.div>
  );
}

function PortraitCard({
  src,
  name,
  ready,
}: {
  src: string;
  name: string;
  ready: boolean;
}) {
  return (
    <motion.figure
      initial={{ opacity: 0, y: -44, scale: 1.07, rotate: -3.4 }}
      animate={
        ready
          ? { opacity: 1, y: 0, scale: 1, rotate: 1.4 }
          : { opacity: 0, y: -44, scale: 1.07, rotate: -3.4 }
      }
      transition={{ duration: 0.78, delay: 0.08, ease: EASE }}
      className="relative hidden w-full max-w-[400px] justify-self-end md:block"
    >
      {/* 左上与右下两条半透明手撕和纸胶带，随照片落定后依次轻贴固定 */}
      <WashiTape ready={ready} delay={0.56} className="-left-6 -top-3.5 -rotate-[28deg]" />
      <WashiTape ready={ready} delay={0.78} className="-bottom-3 -right-6 -rotate-[24deg]" />

      {/* 暗夜背光展厅光环 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-6 hidden rounded-[38px] bg-[radial-gradient(circle_at_30%_20%,rgba(139,109,248,0.24),transparent_60%),radial-gradient(circle_at_80%_85%,rgba(232,131,92,0.24),transparent_60%)] blur-2xl dark:block"
      />
      <div
        onPointerMove={handleGlowPointerMove}
        className="glow-card relative overflow-hidden rounded-[26px] bg-glass p-3 shadow-card backdrop-blur-2xl"
      >
        <GlowBorder />
        <div
          data-dissolve="portrait"
          className="relative aspect-[3/4] overflow-hidden rounded-[18px] bg-[var(--border-subtle)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`${name} 的视觉肖像`}
            fetchPriority="high"
            decoding="async"
            className="size-full object-cover transition-transform duration-700 hover:scale-[1.03] [filter:contrast(1.03)]"
          />
          {/* 电影感暗角 */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_50%,rgba(7,7,10,0.52)_100%)]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          <span className="absolute left-3.5 top-3.5 rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.2em] text-white/85 backdrop-blur-md">
            ▲ 12A · NOCTURNE
          </span>
        </div>
        <figcaption className="flex items-center justify-between px-1.5 pb-0.5 pt-3 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          <span>Visual Study · 35mm</span>
          <span>Portra 400</span>
        </figcaption>
      </div>
    </motion.figure>
  );
}
