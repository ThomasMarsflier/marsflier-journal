"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";
export type DarkPalette = "obsidian" | "bordeaux" | "aurora" | "absinthe";
export type LightPalette = "warm" | "moonmist";

export interface DarkPaletteMeta {
  key: DarkPalette;
  en: string;
  zh: string;
  swatchCanvas: string;
  swatchAccent: string;
  swatchAccent2: string;
  swatchAccent3: string;
}

export interface LightPaletteMeta {
  key: LightPalette;
  en: string;
  zh: string;
  swatchCanvas: string;
  swatchInk: string;
  swatchAccent: string;
}

export const DARK_PALETTES: DarkPaletteMeta[] = [
  {
    key: "obsidian",
    en: "OBSIDIAN CHAMPAGNE",
    zh: "黑曜香槟 · 原版",
    swatchCanvas: "#07070A",
    swatchAccent: "#D8C5A8",
    swatchAccent2: "#C99B72",
    swatchAccent3: "#8FA4B8",
  },
  {
    key: "bordeaux",
    en: "NOCTURNE BORDEAUX",
    zh: "丝绒红 × 玫瑰金 × 古铜青",
    swatchCanvas: "#0A0608",
    swatchAccent: "#D63354",
    swatchAccent2: "#F2C29B",
    swatchAccent3: "#38B2AC",
  },
  {
    key: "aurora",
    en: "AURORA AMETHYST",
    zh: "紫晶 × 冰川青 × 霓虹品红",
    swatchCanvas: "#07060E",
    swatchAccent: "#A87CFF",
    swatchAccent2: "#2EE6D6",
    swatchAccent3: "#FF6B9D",
  },
  {
    key: "absinthe",
    en: "NOIR ABSINTHE",
    zh: "苦艾绿 × 国际朱红 × 冰钴蓝",
    swatchCanvas: "#060806",
    swatchAccent: "#C9F042",
    swatchAccent2: "#FF5E3A",
    swatchAccent3: "#6EA8FF",
  },
];

export const LIGHT_PALETTES: LightPaletteMeta[] = [
  {
    key: "moonmist",
    en: "MOONMIST & PERSIMMON",
    zh: "月雾灰 × 墨夜蓝 × 柿红橙",
    swatchCanvas: "#D4D7D0",
    swatchInk: "#1D2E4A",
    swatchAccent: "#EA5B1C",
  },
  {
    key: "warm",
    en: "WARM PAPER",
    zh: "暖棉纸 · 经典亮色",
    swatchCanvas: "#F6F4EF",
    swatchInk: "#1C1917",
    swatchAccent: "#8F7A5E",
  },
];

export const THEME_STORAGE_KEY = "ink-theme";
export const PALETTE_STORAGE_KEY = "ink-dark-palette";
export const LIGHT_PALETTE_STORAGE_KEY = "ink-light-palette";

function isValidPalette(v: string | null): v is DarkPalette {
  return v === "obsidian" || v === "bordeaux" || v === "aurora" || v === "absinthe";
}

function isValidLightPalette(v: string | null): v is LightPalette {
  return v === "warm" || v === "moonmist";
}

/**
 * 在 <head> 中同步执行，首帧绘制前读取 localStorage / 系统偏好并写入 .dark、data-palette 与 data-light-palette，
 * 避免闪烁（FOUC）。
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}var p=localStorage.getItem("${PALETTE_STORAGE_KEY}");if(p!=="obsidian"&&p!=="bordeaux"&&p!=="aurora"&&p!=="absinthe"){p="obsidian"}var lp=localStorage.getItem("${LIGHT_PALETTE_STORAGE_KEY}");if(lp!=="warm"&&lp!=="moonmist"){lp="moonmist"}var d=document.documentElement;d.classList.toggle("dark",t==="dark");d.dataset.palette=p;d.dataset.lightPalette=lp;d.style.colorScheme=t}catch(e){}})()`;

/* ------------------------------------------------------------------
 * 以 <html> 为唯一事实来源的外部 store
 * ------------------------------------------------------------------ */
type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
};

const listeners = new Set<() => void>();
let activeViewTransition: ViewTransitionLike | null = null;

function notifyListeners() {
  listeners.forEach((l) => l());
}

function readTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function readPalette(): DarkPalette {
  const raw = document.documentElement.dataset.palette ?? null;
  return isValidPalette(raw) ? raw : "obsidian";
}

function readLightPalette(): LightPalette {
  const raw = document.documentElement.dataset.lightPalette ?? null;
  return isValidLightPalette(raw) ? raw : "moonmist";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("mars-theme", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("mars-theme", listener);
  };
}

function applyThemeDom(theme: Theme, palette?: DarkPalette, lightPalette?: LightPalette) {
  const root = document.documentElement;
  delete root.dataset.hourTone;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  if (palette) root.dataset.palette = palette;
  if (lightPalette) root.dataset.lightPalette = lightPalette;

  try {
    if (localStorage.getItem("mars-clock") === "on") {
      localStorage.removeItem("mars-clock");
      window.dispatchEvent(new Event("mars-clock"));
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    if (palette) localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    if (lightPalette) localStorage.setItem(LIGHT_PALETTE_STORAGE_KEY, lightPalette);
  } catch {
    /* 隐私模式等场景下忽略 */
  }
}

export type ThemeEventLike =
  | { clientX: number; clientY: number; currentTarget?: EventTarget | null }
  | null
  | undefined;

function resolveOrigin(event: ThemeEventLike) {
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (event) {
    const { clientX, clientY } = event;
    if ((clientX !== 0 || clientY !== 0) && Number.isFinite(clientX)) {
      return { x: clientX, y: clientY };
    }
    const target = event.currentTarget;
    if (target instanceof Element) {
      const r = target.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
  }
  return { x: w / 2, y: h / 2 };
}

/**
 * 墨水晕染全屏切换动效：
 * 1. 直接在 ViewTransition 回调内同步更新 <html> 属性（<1ms），不调用 flushSync 阻塞主线程
 * 2. 通过 Web Animations API 将具体像素坐标交给合成线程驱动 ::view-transition-new(root) 的圆形扩散，
 *    避免 CSS 变量在伪元素 keyframes 中失效或掉帧
 * 3. 在快照捕获完成后再通知 React 订阅者更新按钮图标状态，彻底消除主题切换卡顿
 */
export function runWithInkTransition(
  event: ThemeEventLike,
  commitDom: () => void,
  afterSnapshot?: () => void,
) {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof document.startViewTransition === "function" && !reduceMotion) {
    if (activeViewTransition) {
      try {
        activeViewTransition.skipTransition?.();
      } catch {
        /* ignore */
      }
      activeViewTransition = null;
    }

    const { x, y } = resolveOrigin(event);
    const radius = Math.ceil(
      Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)),
    );

    root.style.setProperty("--ink-x", `${x}px`);
    root.style.setProperty("--ink-y", `${y}px`);
    root.style.setProperty("--ink-r", `${radius}px`);
    root.classList.add("theme-transitioning");

    const transition = document.startViewTransition(() => {
      commitDom();
    });
    activeViewTransition = transition;

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 580,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
        if (afterSnapshot) {
          window.requestAnimationFrame(afterSnapshot);
        }
      })
      .catch(() => {
        afterSnapshot?.();
      });

    transition.finished
      .finally(() => {
        if (activeViewTransition === transition) {
          activeViewTransition = null;
        }
        root.classList.remove("theme-transitioning");
      })
      .catch(() => {
        /* noop */
      });

    return;
  }

  if (!reduceMotion) {
    root.classList.add("theme-fallback-transition");
    window.setTimeout(() => root.classList.remove("theme-fallback-transition"), 440);
  }
  commitDom();
  afterSnapshot?.();
}

interface ThemeContextValue {
  theme: Theme;
  palette: DarkPalette;
  lightPalette: LightPalette;
  setTheme: (theme: Theme, event?: ThemeEventLike) => void;
  setPalette: (palette: DarkPalette, event?: ThemeEventLike) => void;
  setLightPalette: (lightPalette: LightPalette, event?: ThemeEventLike) => void;
  toggleTheme: (event?: ThemeEventLike) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");
  const palette = useSyncExternalStore<DarkPalette>(subscribe, readPalette, () => "obsidian");
  const lightPalette = useSyncExternalStore<LightPalette>(
    subscribe,
    readLightPalette,
    () => "moonmist",
  );

  useLayoutEffect(() => {
    try {
      const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const storedPalette = localStorage.getItem(PALETTE_STORAGE_KEY);
      const storedLight = localStorage.getItem(LIGHT_PALETTE_STORAGE_KEY);
      const root = document.documentElement;
      if (storedTheme === "light" || storedTheme === "dark") {
        root.classList.toggle("dark", storedTheme === "dark");
        root.style.colorScheme = storedTheme;
      }
      if (isValidPalette(storedPalette)) {
        root.dataset.palette = storedPalette;
      } else if (!root.dataset.palette) {
        root.dataset.palette = "obsidian";
      }
      if (isValidLightPalette(storedLight)) {
        root.dataset.lightPalette = storedLight;
      } else if (!root.dataset.lightPalette) {
        root.dataset.lightPalette = "moonmist";
      }
      notifyListeners();
    } catch {
      /* noop */
    }
  }, []);

  const setTheme = useCallback((next: Theme, event?: ThemeEventLike) => {
    if (next === readTheme() && !document.documentElement.dataset.hourTone) return;
    runWithInkTransition(
      event,
      () => applyThemeDom(next),
      () => notifyListeners(),
    );
  }, []);

  const setPalette = useCallback((next: DarkPalette, event?: ThemeEventLike) => {
    if (readTheme() === "dark" && next === readPalette() && !document.documentElement.dataset.hourTone) {
      return;
    }
    runWithInkTransition(
      event,
      () => applyThemeDom("dark", next, undefined),
      () => notifyListeners(),
    );
  }, []);

  const setLightPalette = useCallback((next: LightPalette, event?: ThemeEventLike) => {
    if (
      readTheme() === "light" &&
      next === readLightPalette() &&
      !document.documentElement.dataset.hourTone
    ) {
      return;
    }
    runWithInkTransition(
      event,
      () => applyThemeDom("light", undefined, next),
      () => notifyListeners(),
    );
  }, []);

  const toggleTheme = useCallback(
    (event?: ThemeEventLike) => setTheme(readTheme() === "dark" ? "light" : "dark", event),
    [setTheme],
  );

  const value = useMemo(
    () => ({ theme, palette, lightPalette, setTheme, setPalette, setLightPalette, toggleTheme }),
    [theme, palette, lightPalette, setTheme, setPalette, setLightPalette, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme 必须在 <ThemeProvider> 内使用");
  return ctx;
}
