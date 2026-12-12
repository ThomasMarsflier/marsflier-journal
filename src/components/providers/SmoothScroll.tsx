"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ReactLenis } from "lenis/react";

/**
 * 全局惯性平滑滚动：
 * - 桌面端启用 Lenis 丝滑滚轮惯性；
 * - 移动端（触屏设备）自动关闭 Lenis，交给 iOS / Android 原生 120Hz 硬件惯性滚动，
 *   彻底避免与浏览器底边栏显隐抢占滚动帧率导致的卡顿。
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [enableLenis, setEnableLenis] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const isFinePointer = window.matchMedia("(pointer: fine) and (min-width: 768px)").matches;
      setEnableLenis(isFinePointer);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  if (!enableLenis) {
    return <>{children}</>;
  }

  return (
    <ReactLenis
      root
      options={{
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 0.95,
        touchMultiplier: 1.15,
        anchors: true,
        autoRaf: true,
      }}
    >
      {children}
    </ReactLenis>
  );
}
