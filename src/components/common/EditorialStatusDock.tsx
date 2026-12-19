"use client";

import { Moon, Search, Sparkles, Sun, Volume2, VolumeX } from "lucide-react";
import { useLenis } from "lenis/react";
import { useEffect, useState } from "react";
import { useSensory } from "@/components/providers/SensoryProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";

interface DockSection {
  id: string;
  code: string;
  label: string;
}

const SECTIONS: DockSection[] = [
  { id: "colophon", code: "01", label: "扉页" },
  { id: "accordion-portal", code: "02", label: "栏目索引" },
  { id: "gallery", code: "03", label: "作品画廊" },
];

/**
 * 桌面端专属纤薄刊物底栏（移动端隐藏，避免与 MobileNavigation 双底栏重叠）：
 * 集中承载章节定位、阅读进度、⌘K 搜索、Motion/Sound 开关与昼夜版切换。
 */
export function EditorialStatusDock({
  onOpenSearch,
}: {
  onOpenSearch?: () => void;
}) {
  const lenis = useLenis();
  const { theme, toggleTheme } = useTheme();
  const { motionEnabled, soundEnabled, toggleMotion, toggleSound, playSound } = useSensory();
  const [progress, setProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<DockSection>(SECTIONS[0]);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
      setProgress(pct);

      const probeY = window.innerHeight * 0.42;
      let current = SECTIONS[0];
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          current = sec;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpTo = (sec: DockSection) => {
    playSound("click");
    const el = document.getElementById(sec.id);
    if (!el) return;
    if (lenis) {
      lenis.scrollTo(el, {
        duration: 1.2,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <aside
      aria-label="刊物底部状态坞"
      className="fixed inset-x-0 bottom-0 z-30 hidden border-t border-subtle bg-canvas/94 backdrop-blur-md md:block"
    >
      {/* 顶部 1px 实时阅读进度细线 */}
      <div aria-hidden className="h-[1px] w-full bg-subtle/70">
        <div
          className="h-full bg-accent transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between gap-3 px-6 font-mono text-[10.5px] tracking-[0.14em] text-ink/75">
        {/* 左侧：刊物名 + 当前章节 + 进度 */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => jumpTo(SECTIONS[0])}
            className="inline-flex shrink-0 items-center gap-1.5 font-semibold uppercase tracking-[0.2em] text-ink transition-colors hover:text-accent"
          >
            <span>MARSFLIER</span>
          </button>

          <span className="opacity-35">/</span>

          <div className="flex items-center gap-1.5 truncate">
            <span className="font-semibold text-accent">{activeSection.code}</span>
            <span className="truncate font-serif text-[11.5px] font-medium tracking-wide text-ink">
              {activeSection.label}
            </span>
          </div>

          <span className="opacity-35">·</span>

          <span className="shrink-0 tabular-nums text-[10px] text-ink/70">
            {String(progress).padStart(2, "0")}%
          </span>
        </div>

        {/* 中间：极简章节快跳 */}
        <nav aria-label="章节快速跳转" className="flex items-center gap-1">
          {SECTIONS.map((sec) => {
            const active = activeSection.id === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec)}
                onMouseEnter={() => playSound("hover")}
                className={cn(
                  "rounded-full px-3 py-0.5 text-[10.5px] transition-colors",
                  active
                    ? "bg-ink font-medium text-canvas"
                    : "text-ink/70 hover:bg-subtle/60 hover:text-ink",
                )}
              >
                {sec.label}
              </button>
            );
          })}
        </nav>

        {/* 右侧：⌘K 搜索 + Motion + Sound + 昼夜版切换 */}
        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenSearch && (
            <button
              type="button"
              onClick={() => {
                playSound("click");
                onOpenSearch();
              }}
              title="全站搜索 (⌘K)"
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] text-ink/80 transition-colors hover:bg-subtle/60 hover:text-ink"
            >
              <Search className="size-3" />
              <span>⌘K</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleMotion}
            title={motionEnabled ? "当前已开启动效，点击减弱动效" : "当前已减弱动效，点击恢复"}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase transition-colors",
              motionEnabled
                ? "text-ink/85 hover:bg-subtle/60"
                : "bg-subtle/70 text-ink/60 hover:text-ink",
            )}
          >
            <Sparkles className={cn("size-3", motionEnabled && "text-accent")} />
            <span>Motion</span>
            <span className={motionEnabled ? "font-semibold text-accent" : "opacity-70"}>
              {motionEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? "关闭微弱纸页音效" : "开启微弱纸页与快门音效"}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase text-ink/85 transition-colors hover:bg-subtle/60"
          >
            {soundEnabled ? (
              <Volume2 className="size-3 text-accent" />
            ) : (
              <VolumeX className="size-3 opacity-70" />
            )}
            <span>Sound</span>
            <span className={soundEnabled ? "font-semibold text-accent" : "opacity-70"}>
              {soundEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <span className="opacity-30">|</span>

          <button
            type="button"
            onClick={(e) => {
              playSound("theme");
              toggleTheme(e);
            }}
            title={theme === "dark" ? "切换到日间暖纸版" : "切换到暗夜炭墨版"}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase text-ink transition-colors hover:text-accent"
          >
            {theme === "dark" ? (
              <>
                <Sun className="size-3 text-accent" />
                <span>DAY</span>
              </>
            ) : (
              <>
                <Moon className="size-3 text-accent" />
                <span>NIGHT</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
