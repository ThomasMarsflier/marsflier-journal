"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  Aperture,
  Award,
  BookMarked,
  Clock,
  Code2,
  Compass,
  Disc3,
  Feather,
  GraduationCap,
  LayoutGrid,
  MessageSquareText,
  Music2,
  Network,
  Palette,
  PenLine,
  Quote,
  Scale,
  Search,
  Sparkles,
  Star,
  Terminal,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { DARK_PALETTES, LIGHT_PALETTES, useTheme } from "@/components/providers/ThemeProvider";
import type { GalleryFilter } from "@/lib/types";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** 第 2 屏光学转盘使用的 7 大核心分区 */
export const FILTERS: { key: GalleryFilter; label: string; icon: LucideIcon }[] = [
  { key: "all", label: "LIBRARY", icon: LayoutGrid },
  { key: "essay", label: "ESSAYS", icon: PenLine },
  { key: "thought", label: "FRAGMENTS", icon: Quote },
  { key: "photo", label: "FRAMES", icon: Aperture },
  { key: "media", label: "MEDIA", icon: Disc3 },
  { key: "music", label: "VINYL", icon: Music2 },
  { key: "bookshelf", label: "EX LIBRIS", icon: BookMarked },
];

/** 侧边栏完整作品集（包含后台新增 5 大集锦，支持鼠标滚轮丝滑滑动） */
const SIDEBAR_COLLECTIONS: { key: GalleryFilter; label: string; icon: LucideIcon }[] = [
  { key: "all", label: "LIBRARY", icon: LayoutGrid },
  { key: "essay", label: "ESSAYS", icon: PenLine },
  { key: "thought", label: "FRAGMENTS", icon: Quote },
  { key: "photo", label: "FRAMES", icon: Aperture },
  { key: "media", label: "MEDIA", icon: Disc3 },
  { key: "figures", label: "LUMINAIRES", icon: Star },
  { key: "politics", label: "DISCOURSE", icon: Scale },
  { key: "prompts", label: "VIBE PROMPTS", icon: Terminal },
  { key: "tech", label: "ENGINEERING", icon: Code2 },
  { key: "study", label: "STUDY NOTES", icon: GraduationCap },
  { key: "music", label: "VINYL", icon: Music2 },
  { key: "bookshelf", label: "EX LIBRIS", icon: BookMarked },
];

interface TooltipState {
  label: string;
  hint?: string;
  x: number;
  y: number;
}

interface FloatingSidebarProps {
  avatarUrl: string;
  name: string;
  filter: GalleryFilter;
  onFilterChange: (f: GalleryFilter) => void;
  onOpenSearch: () => void;
  onOpenQuickMemo?: () => void;
  onOpenAskGarden?: () => void;
  onOpenReaderPass?: () => void;
  galleryRef: RefObject<HTMLElement | null>;
}

export function FloatingSidebar({
  avatarUrl,
  name,
  filter,
  onFilterChange,
  onOpenSearch,
  onOpenQuickMemo,
  onOpenAskGarden,
  onOpenReaderPass,
  galleryRef,
}: FloatingSidebarProps) {
  const lenis = useLenis();
  const { user, isAdmin, displayName, avatarUrl: guestAvatarUrl } = useReaderAuth();
  const { theme, palette, lightPalette, setPalette, setLightPalette } = useTheme();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef(0);
  const [visible, setVisible] = useState(false);
  const [mobileDockHidden, setMobileDockHidden] = useState(false);
  const [hoveredFilter, setHoveredFilter] = useState<GalleryFilter | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [paletteMenu, setPaletteMenu] = useState<{ x: number; y: number } | null>(null);
  const [canScrollTop, setCanScrollTop] = useState(false);
  const [canScrollBottom, setCanScrollBottom] = useState(false);
  const { scrollY } = useScroll();

  // 进入内容画廊（第 3 屏）后才显现；移动端下滑阅读时自动藏起底部坞，上滑时轻盈浮现，
  // 彻底解决与手机浏览器底部工具栏显隐冲突和遮挡问题
  useMotionValueEvent(scrollY, "change", (latest) => {
    const el = galleryRef.current;
    const next = el ? el.getBoundingClientRect().top <= window.innerHeight * 0.35 : false;
    setVisible((prev) => (prev === next ? prev : next));

    if (typeof window !== "undefined" && window.innerWidth < 768) {
      const delta = latest - lastScrollYRef.current;
      if (delta > 12 && !paletteMenu) {
        setMobileDockHidden(true);
      } else if (delta < -10) {
        setMobileDockHidden(false);
      }
    } else if (mobileDockHidden) {
      setMobileDockHidden(false);
    }
    lastScrollYRef.current = latest;
  });

  // 监听侧边栏滚动位置，控制上下渐变提示与丝滑滚轮滑动
  useEffect(() => {
    if (!visible) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateEdges = () => {
      setCanScrollTop(el.scrollTop > 4);
      setCanScrollBottom(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    };

    const handleWheel = (e: WheelEvent) => {
      const isDesktop = window.innerWidth >= 768;
      if (isDesktop) {
        if (el.scrollHeight <= el.clientHeight) return;
        e.preventDefault();
        e.stopPropagation();
        el.scrollTop += e.deltaY * 0.85;
        setTooltip(null);
      } else {
        if (el.scrollWidth <= el.clientWidth) return;
        e.preventDefault();
        e.stopPropagation();
        el.scrollLeft += (e.deltaY || e.deltaX) * 0.85;
      }
      updateEdges();
    };

    updateEdges();
    el.addEventListener("scroll", updateEdges, { passive: true });
    el.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", updateEdges);
    return () => {
      el.removeEventListener("scroll", updateEdges);
      el.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", updateEdges);
    };
  }, [visible]);

  const selectFilter = (f: GalleryFilter) => {
    onFilterChange(f);
    const el = galleryRef.current;
    if (el && window.scrollY > el.offsetTop + 40) {
      if (lenis) lenis.scrollTo(el, { duration: 1.1 });
      else el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.nav
            key="sidebar"
            aria-label="画廊导航"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.55, ease: EASE }}
            className={cn(
              "liquid-glass-surface fixed z-30 overflow-hidden rounded-[22px] transition-transform duration-300 ease-out will-change-transform",
              // 移动端：贴合安全区的底部横向可滑动液态玻璃坞（下滑自动收起，避免与浏览器底边栏冲突）
              "bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 max-w-[calc(100vw-20px)] -translate-x-1/2",
              mobileDockHidden && "max-md:pointer-events-none max-md:translate-y-[140%] max-md:opacity-0",
              // 桌面端：左侧竖向紧凑排列，鼠标滚轮丝滑滑动
              "md:bottom-auto md:left-4 md:top-1/2 md:max-h-[78dvh] md:w-[54px] md:max-w-none md:translate-x-0 md:-translate-y-1/2 md:opacity-100",
            )}
            onMouseLeave={() => {
              setHoveredFilter(null);
              setTooltip(null);
            }}
          >
            {/* 顶部可滑动提示渐隐遮罩 */}
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 z-10 hidden h-6 bg-gradient-to-b from-card/90 to-transparent transition-opacity duration-300 md:block",
                canScrollTop ? "opacity-100" : "opacity-0",
              )}
            />

            <div
              ref={scrollContainerRef}
              data-lenis-prevent
              className="mobile-scroll-x flex items-center gap-1 overflow-x-auto overscroll-contain px-2 py-1.5 md:max-h-[78dvh] md:flex-col md:gap-0.5 md:overflow-x-hidden md:overflow-y-auto md:px-0 md:py-2"
            >
              {/* 顶部头像图标：进入 X 风格访客主页与独立访客广场 */}
              <SidebarItem
                label={user ? `${displayName} · 访客主页` : "VISITOR SPACE · 访客主页"}
                active={filter === "community"}
                lensActive={(hoveredFilter ?? filter) === "community"}
                onHoverChange={(isHover) => {
                  if (isHover) setHoveredFilter("community");
                }}
                onClick={() => selectFilter("community")}
                onTooltipChange={setTooltip}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={guestAvatarUrl || avatarUrl}
                  alt={user ? displayName : name}
                  className={cn(
                    "size-8 rounded-full object-cover transition-all",
                    filter === "community"
                      ? "ring-2 ring-accent ring-offset-2 ring-offset-card"
                      : "ring-1 ring-[var(--border-subtle)] [filter:sepia(0.12)]",
                  )}
                />
              </SidebarItem>

              <Divider className="max-md:hidden" />

              {SIDEBAR_COLLECTIONS.map(({ key, label, icon: Icon }) => (
                <SidebarItem
                  key={key}
                  label={label}
                  active={filter === key}
                  lensActive={(hoveredFilter ?? filter) === key}
                  onHoverChange={(isHover) => {
                    if (isHover) setHoveredFilter(key);
                  }}
                  onTooltipChange={setTooltip}
                  onClick={() => selectFilter(key)}
                >
                  <Icon className="size-[16.5px]" strokeWidth={1.55} />
                </SidebarItem>
              ))}

              <Divider />

              <SidebarItem
                label="SEARCH"
                hint="⌘K"
                onClick={onOpenSearch}
                onTooltipChange={setTooltip}
              >
                <Search className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              {onOpenQuickMemo && (
                <SidebarItem
                  label="QUICK MEMO"
                  hint="⌘J"
                  onClick={onOpenQuickMemo}
                  onTooltipChange={setTooltip}
                >
                  <Sparkles className="size-[16.5px]" strokeWidth={1.55} />
                </SidebarItem>
              )}

              {onOpenAskGarden && (
                <SidebarItem
                  label="ASK GARDEN"
                  onClick={onOpenAskGarden}
                  onTooltipChange={setTooltip}
                >
                  <MessageSquareText className="size-[16.5px]" strokeWidth={1.55} />
                </SidebarItem>
              )}

              <SidebarItem
                label="THEMES · 切换配色"
                active={Boolean(paletteMenu)}
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setTooltip(null);
                  setPaletteMenu((prev) =>
                    prev
                      ? null
                      : {
                          x: Math.min(rect.right + 14, window.innerWidth - 260),
                          y: Math.min(Math.max(rect.top + rect.height / 2, 160), window.innerHeight - 160),
                        },
                  );
                }}
                onTooltipChange={setTooltip}
              >
                <Palette className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              <Divider />

              <SidebarItem
                label="CHRONICLE"
                active={filter === "archive"}
                lensActive={(hoveredFilter ?? filter) === "archive"}
                onHoverChange={(isHover) => {
                  if (isHover) setHoveredFilter("archive");
                }}
                onTooltipChange={setTooltip}
                onClick={() => selectFilter("archive")}
              >
                <Clock className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              <SidebarItem
                label="NOW"
                active={filter === "now"}
                lensActive={(hoveredFilter ?? filter) === "now"}
                onHoverChange={(isHover) => {
                  if (isHover) setHoveredFilter("now");
                }}
                onTooltipChange={setTooltip}
                onClick={() => selectFilter("now")}
              >
                <Compass className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              <SidebarItem
                label="CONSTELLATION"
                active={filter === "graph"}
                lensActive={(hoveredFilter ?? filter) === "graph"}
                onHoverChange={(isHover) => {
                  if (isHover) setHoveredFilter("graph");
                }}
                onTooltipChange={setTooltip}
                onClick={() => selectFilter("graph")}
              >
                <Network className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              <SidebarItem
                label="ANNUAL"
                active={filter === "annual"}
                lensActive={(hoveredFilter ?? filter) === "annual"}
                onHoverChange={(isHover) => {
                  if (isHover) setHoveredFilter("annual");
                }}
                onTooltipChange={setTooltip}
                onClick={() => selectFilter("annual")}
              >
                <Award className="size-[16.5px]" strokeWidth={1.55} />
              </SidebarItem>

              {onOpenReaderPass && (
                <SidebarItem
                  label={user ? `${displayName} · 访客空间` : "READER PASS · 访客登录"}
                  onClick={onOpenReaderPass}
                  onTooltipChange={setTooltip}
                >
                  <span className="relative grid place-items-center">
                    <UserRound className="size-[16.5px]" strokeWidth={1.55} />
                    {user && (
                      <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-emerald-500 ring-2 ring-card" />
                    )}
                  </span>
                </SidebarItem>
              )}

              {isAdmin && (
                <SidebarItem label="STUDIO" href="/admin" onTooltipChange={setTooltip}>
                  <Feather className="size-[16.5px]" strokeWidth={1.55} />
                </SidebarItem>
              )}
            </div>

            {/* 底部可滑动提示渐隐遮罩 */}
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-6 bg-gradient-to-t from-card/90 to-transparent transition-opacity duration-300 md:block",
                canScrollBottom ? "opacity-100" : "opacity-0",
              )}
            />
          </motion.nav>
        )}
      </AnimatePresence>

      {/* 固定视口坐标的右侧胶囊 Tooltip（渲染在滚动容器之外，绝不被裁剪） */}
      <AnimatePresence>
        {visible && tooltip && !paletteMenu && (
          <motion.div
            key={`${tooltip.label}-${Math.round(tooltip.y)}`}
            role="tooltip"
            initial={{ opacity: 0, x: -6, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE }}
            style={{ left: tooltip.x, top: tooltip.y }}
            className="pointer-events-none fixed z-40 hidden -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-subtle bg-card/95 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink shadow-[0_8px_24px_rgba(28,25,23,0.16)] backdrop-blur-xl md:flex"
          >
            <span>{tooltip.label}</span>
            {tooltip.hint && <kbd className="font-mono text-[10px] text-accent">{tooltip.hint}</kbd>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 多主题配色悬浮面板（4 套暗夜系 + 暖棉纸） */}
      <AnimatePresence>
        {visible && paletteMenu && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setPaletteMenu(null)}
              aria-hidden
            />
            <motion.div
              role="menu"
              aria-label="切换网站主题配色"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE }}
              style={{
                ["--pm-x" as string]: `${paletteMenu.x}px`,
                ["--pm-y" as string]: `${paletteMenu.y}px`,
              }}
              className="liquid-glass-surface fixed bottom-[calc(max(12px,env(safe-area-inset-bottom))+62px)] left-1/2 z-40 w-[calc(100vw-28px)] max-w-[300px] -translate-x-1/2 rounded-[22px] p-2.5 shadow-2xl md:bottom-auto md:left-[var(--pm-x)] md:top-[var(--pm-y)] md:w-[244px] md:translate-x-0 md:-translate-y-1/2"
            >
              <p className="px-2.5 pb-2 pt-1 font-mono text-[9.5px] uppercase tracking-[0.24em] text-muted">
                COLOR THEMES · 主题配色
              </p>

              <div className="space-y-1">
                {DARK_PALETTES.map((item) => {
                  const isActive = theme === "dark" && palette === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      onClick={(e) => {
                        setPalette(item.key, e);
                        setPaletteMenu(null);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2.5 rounded-[13px] px-2.5 py-2 text-left transition-colors",
                        isActive
                          ? "bg-accent/15 text-ink ring-1 ring-accent/45"
                          : "text-muted hover:bg-card/80 hover:text-ink",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[10.5px] font-semibold tracking-[0.12em] text-ink">
                          {item.en}
                        </p>
                        <p className="text-[11px] text-muted">{item.zh}</p>
                      </div>
                      <span className="flex shrink-0 -space-x-1">
                        <span
                          className="size-4 rounded-full border border-white/25"
                          style={{ background: item.swatchAccent }}
                        />
                        <span
                          className="size-4 rounded-full border border-white/25"
                          style={{ background: item.swatchAccent2 }}
                        />
                        <span
                          className="size-4 rounded-full border border-white/25"
                          style={{ background: item.swatchAccent3 }}
                        />
                      </span>
                    </button>
                  );
                })}

                <div className="my-1.5 h-px bg-[var(--border-subtle)]" />

                <p className="px-2.5 pb-1 pt-0.5 font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
                  LIGHT THEMES · 亮色主题
                </p>

                {LIGHT_PALETTES.map((item) => {
                  const isActive = theme === "light" && lightPalette === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      onClick={(e) => {
                        setLightPalette(item.key, e);
                        setPaletteMenu(null);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2.5 rounded-[13px] px-2.5 py-2 text-left transition-colors",
                        isActive
                          ? "bg-accent/15 text-ink ring-1 ring-accent/45"
                          : "text-muted hover:bg-card/80 hover:text-ink",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[10.5px] font-semibold tracking-[0.12em] text-ink">
                          {item.en}
                        </p>
                        <p className="text-[11px] text-muted">{item.zh}</p>
                      </div>
                      <span className="flex shrink-0 -space-x-1">
                        <span
                          className="size-4 rounded-full border border-black/15"
                          style={{ background: item.swatchCanvas }}
                        />
                        <span
                          className="size-4 rounded-full border border-black/15"
                          style={{ background: item.swatchInk }}
                        />
                        <span
                          className="size-4 rounded-full border border-black/15"
                          style={{ background: item.swatchAccent }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Divider({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mx-0.5 h-5 w-px shrink-0 bg-[var(--border-subtle)] md:mx-0 md:my-1 md:h-px md:w-5",
        className,
      )}
    />
  );
}

interface SidebarItemProps {
  label: string;
  hint?: string;
  active?: boolean;
  lensActive?: boolean;
  onHoverChange?: (hovered: boolean) => void;
  onTooltipChange?: (next: TooltipState | null) => void;
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  className?: string;
  children: ReactNode;
}

/** 带磁吸微动、液态玻璃滑块与视口级右侧胶囊 Tooltip 的图标按钮 */
function SidebarItem({
  label,
  hint,
  active,
  lensActive,
  onHoverChange,
  onTooltipChange,
  href,
  onClick,
  className,
  children,
}: SidebarItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 320, damping: 18, mass: 0.35 });
  const y = useSpring(my, { stiffness: 320, damping: 18, mass: 0.35 });

  const handleMove = (e: React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    mx.set(Math.max(-4, Math.min(4, dx * 0.22)));
    my.set(Math.max(-4, Math.min(4, dy * 0.22)));
  };

  const reset = () => {
    mx.set(0);
    my.set(0);
  };

  const inner = (
    <>
      {lensActive && (
        <motion.span
          layoutId="sidebar-active"
          transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.65 }}
          className="liquid-glass-lens pointer-events-none absolute inset-0 rounded-[11px]"
        />
      )}
      <span
        className={cn(
          "relative grid place-items-center transition-colors",
          active && "text-accent",
        )}
      >
        {children}
      </span>
    </>
  );

  const itemClass = cn(
    "relative grid size-8 shrink-0 place-items-center rounded-[11px] outline-none transition-colors duration-300 md:size-9",
    "focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
    active ? "text-ink" : "text-muted hover:text-ink",
  );

  return (
    <div
      ref={ref}
      className={cn("relative shrink-0", className)}
      onMouseEnter={() => {
        onHoverChange?.(true);
        const rect = ref.current?.getBoundingClientRect();
        if (rect && onTooltipChange) {
          onTooltipChange({
            label,
            hint,
            x: rect.right + 14,
            y: rect.top + rect.height / 2,
          });
        }
      }}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        reset();
        onHoverChange?.(false);
        onTooltipChange?.(null);
      }}
    >
      <motion.div style={{ x, y }}>
        {href ? (
          <Link href={href} aria-label={label} className={itemClass}>
            {inner}
          </Link>
        ) : (
          <button
            type="button"
            aria-label={label}
            aria-pressed={active}
            onClick={onClick}
            className={itemClass}
          >
            {inner}
          </button>
        )}
      </motion.div>
    </div>
  );
}
