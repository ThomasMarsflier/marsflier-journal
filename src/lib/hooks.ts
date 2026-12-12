"use client";

import { useSyncExternalStore } from "react";

/**
 * 响应式断点 Hook。
 * 服务端与水合阶段返回 serverValue，随后无缝切换为真实值（不会触发水合报错）。
 */
export function useMediaQuery(query: string, serverValue = false) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** 画廊列数：桌面 4 / 平板 2 / 手机 1 */
export function useColumnCount() {
  const lg = useMediaQuery("(min-width: 1024px)", true);
  const md = useMediaQuery("(min-width: 640px)", true);
  return lg ? 4 : md ? 2 : 1;
}
