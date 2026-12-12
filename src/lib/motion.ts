import type { Transition } from "framer-motion";

/** 全站统一缓动曲线：快出慢收，像纸张落定 */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const easeTransition = (duration = 0.6, delay = 0): Transition => ({
  duration,
  delay,
  ease: EASE,
});

/** 共享元素展开用的弹簧：略带阻尼，不回弹 */
export const LAYOUT_SPRING: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 32,
  mass: 0.9,
};

/** 2026-11-28T21:30:00+08:00 → 2026.11.28（纯字符串处理，避免时区导致水合不一致） */
export function formatDate(iso: string) {
  return iso.slice(0, 10).replaceAll("-", ".");
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso)} ${iso.slice(11, 16)}`;
}
