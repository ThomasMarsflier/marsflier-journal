"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { runWithInkTransition, THEME_STORAGE_KEY } from "@/components/providers/ThemeProvider";

function applyClockState(enabled: boolean) {
  const root = document.documentElement;
  if (!enabled) {
    delete root.dataset.hourTone;
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        root.classList.toggle("dark", saved === "dark");
        root.style.colorScheme = saved;
      }
    } catch {
      /* ignore */
    }
    return;
  }

  const h = new Date().getHours();
  const tone = h < 5 || h >= 23 ? "midnight" : h < 8 ? "dawn" : h < 16 ? "day" : h < 19 ? "gold" : "night";
  root.dataset.hourTone = tone;
  const dark = tone === "night" || tone === "midnight";
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

export function Daylight() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    function sync() {
      let enabled = false;
      try {
        enabled = localStorage.getItem("mars-clock") === "on";
      } catch {
        return;
      }
      setActive(enabled);
      if (enabled) {
        applyClockState(true);
        window.dispatchEvent(new Event("mars-theme"));
      } else {
        delete document.documentElement.dataset.hourTone;
      }
    }
    sync();
    const timer = setInterval(sync, 60000);
    window.addEventListener("mars-clock", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("mars-clock", sync);
    };
  }, []);

  return (
    <button
      type="button"
      className="grid size-9 shrink-0 place-items-center rounded-full border border-subtle bg-glass text-muted backdrop-blur-xl transition-colors hover:border-accent/50 hover:text-ink aria-pressed:border-accent/60 aria-pressed:bg-accent aria-pressed:text-canvas"
      aria-pressed={active}
      aria-label="跟随当地时间切换主题"
      title={active ? "关闭自动光影" : "跟随当地时间切换主题"}
      onClick={(e) => {
        const next = !active;
        try {
          if (next) localStorage.setItem("mars-clock", "on");
          else localStorage.removeItem("mars-clock");
        } catch {
          return;
        }
        runWithInkTransition(
          e,
          () => applyClockState(next),
          () => {
            setActive(next);
            window.dispatchEvent(new Event("mars-theme"));
          },
        );
      }}
    >
      <Clock3 size={16} />
    </button>
  );
}
