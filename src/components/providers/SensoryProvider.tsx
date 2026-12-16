"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { playTactileSound, type TactileSoundKind } from "@/lib/sensory";

interface SensoryContextValue {
  motionEnabled: boolean;
  soundEnabled: boolean;
  toggleMotion: () => void;
  toggleSound: () => void;
  playSound: (kind: TactileSoundKind) => void;
}

const MOTION_KEY = "marsflier:motion-enabled";
const SOUND_KEY = "marsflier:sound-enabled";

const SensoryContext = createContext<SensoryContextValue>({
  motionEnabled: true,
  soundEnabled: false,
  toggleMotion: () => {},
  toggleSound: () => {},
  playSound: () => {},
});

export function SensoryProvider({ children }: { children: ReactNode }) {
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const savedMotion = window.localStorage.getItem(MOTION_KEY);
        if (savedMotion === "0") {
          setMotionEnabled(false);
        } else if (
          savedMotion === null &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          setMotionEnabled(false);
        }

        const savedSound = window.localStorage.getItem(SOUND_KEY);
        if (savedSound === "1") {
          setSoundEnabled(true);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion = motionEnabled ? "on" : "off";
  }, [motionEnabled]);

  const toggleMotion = useCallback(() => {
    setMotionEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MOTION_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (soundEnabled) playTactileSound("click");
      return next;
    });
  }, [soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (next) {
        playTactileSound("theme");
      }
      return next;
    });
  }, []);

  const playSound = useCallback(
    (kind: TactileSoundKind) => {
      if (!soundEnabled) return;
      playTactileSound(kind);
    },
    [soundEnabled],
  );

  const value = useMemo(
    () => ({ motionEnabled, soundEnabled, toggleMotion, toggleSound, playSound }),
    [motionEnabled, soundEnabled, toggleMotion, toggleSound, playSound],
  );

  return <SensoryContext.Provider value={value}>{children}</SensoryContext.Provider>;
}

export function useSensory() {
  return useContext(SensoryContext);
}
