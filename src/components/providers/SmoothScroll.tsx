"use client";

import type { ReactNode } from "react";
import { ReactLenis } from "lenis/react";

/**
 * 全局惯性平滑滚动。
 * 后续组件可通过 `useLenis()`（from "lenis/react"）拿到实例，
 * 例如阅读浮层打开时调用 lenis.stop()，关闭时 lenis.start()。
 * 需要原生滚动的容器加上 data-lenis-prevent 即可。
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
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
