"use client";

import { Moon, Sparkles, Sun, Volume2, VolumeX } from "lucide-react";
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
  { id: "daily-luminaire", code: "02", label: "今日精选" },
  { id: "portal", code: "03", label: "数字门厅" },
  { id: "accordion-portal", code: "04", label: "栏目索引" },
  { id: "gallery", code: "05", label: "作品画廊" },
];

/**
 * 参考 The Fold 报刊底部控制坞：
 * 纤薄、克制的常驻刊物状态条，实时显示当前章节、阅读百分比、动效开关、微音效开关与昼夜版切换。
 */
export function EditorialStatusDock() {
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
      lenis.scrollTo(el, { duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4) });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <aside
      aria-label="刊物底部状态坞"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-subtle bg-glass/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      {/* 顶部 1.5px 实时进度细线 */}
      <div aria-hidden className="h-[1.5px] w-full bg-subtle/60">
        <div
          className="h-full bg-accent transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between gap-3 px-4 font-mono text-[10.5px] tracking-[0.14em] text-muted sm:px-6">
        {/* 左侧：刊物名 + 当前章节 + 进度 */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => jumpTo(SECTIONS[0])}
            className="hidden shrink-0 items-center gap-1.5 font-semibold uppercase tracking-[0.2em] text-ink hover:text-accent sm:inline-flex"
          >
            <span className="size-1.5 rounded-full bg-accent" />
            <span>MARSFLIER</span>
          </button>

          <span className="hidden opacity-30 sm:inline">|</span>

          <div className="flex items-center gap-1.5 truncate">
            <span className="text-accent">{activeSection.code}</span>
            <span className="truncate font-serif text-[11.5px] font-medium tracking-wide text-ink">
              {activeSection.label}
            </span>
          </div>

          <span className="opacity-30">·</span>

          <span className="shrink-0 tabular-nums text-[10px]">
            {String(progress).padStart(2, "0")}% READ
          </span>
        </div>

        {/* 中间：极简章节圆点快跳（仅大屏显示） */}
        <nav aria-label="章节快速跳转" className="hidden items-center gap-1.5 lg:flex">
          {SECTIONS.map((sec) => {
            const active = activeSection.id === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec)}
                onMouseEnter={() => playSound("hover")}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] transition-colors",
                  active
                    ? "bg-ink text-canvas"
                    : "text-muted hover:bg-subtle/60 hover:text-ink",
                )}
              >
                {sec.label}
              </button>
            );
          })}
        </nav>

        {/* 右侧：Motion 开关 + Sound 开关 + 昼夜版切换 */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={toggleMotion}
            title={motionEnabled ? "当前已开启动效，点击减弱动效" : "当前已减弱动效，点击恢复"}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase transition-colors",
              motionEnabled
                ? "text-ink hover:bg-subtle/60"
                : "bg-subtle/70 text-muted hover:text-ink",
            )}
          >
            <Sparkles className={cn("size-3", motionEnabled && "text-accent")} />
            <span className="hidden sm:inline">Motion</span>
            <span className={motionEnabled ? "text-accent" : "opacity-60"}>
              {motionEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? "关闭微弱纸页音效" : "开启微弱纸页与快门音效"}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase transition-colors",
              soundEnabled
                ? "text-ink hover:bg-subtle/60"
                : "text-muted hover:bg-subtle/60 hover:text-ink",
            )}
          >
            {soundEnabled ? (
              <Volume2 className="size-3 text-accent" />
            ) : (
              <VolumeX className="size-3 opacity-70" />
            )}
            <span className="hidden sm:inline">Sound</span>
            <span className={soundEnabled ? "text-accent" : "opacity-60"}>
              {soundEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <span className="opacity-25">|</span>

          <button
            type="button"
            onClick={(e) => {
              playSound("theme");
              toggleTheme(e);
            }}
            title={theme === "dark" ? "切换到日间暖纸版" : "切换到暗夜炭墨版"}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase text-ink transition-colors hover:bg-subtle/60 hover:text-accent"
          >
            {theme === "dark" ? (
              <>
                <Sun className="size-3 text-accent" />
                <span className="hidden sm:inline">DAY EDITION</span>
              </>
            ) : (
              <>
                <Moon className="size-3 text-accent" />
                <span className="hidden sm:inline">NIGHT EDITION</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
