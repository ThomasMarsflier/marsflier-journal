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

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toBeijingParts(iso: string) {
  if (!iso) return null;
  // 纯日期字符串（如 "2026-11-28"）直接原样拆分，不做时区偏移
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    const [y, m, d] = iso.trim().split("-");
    return { y, m, d, hh: "00", mm: "00" };
  }
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const shifted = new Date(ms + BEIJING_OFFSET_MS);
  return {
    y: String(shifted.getUTCFullYear()),
    m: pad2(shifted.getUTCMonth() + 1),
    d: pad2(shifted.getUTCDate()),
    hh: pad2(shifted.getUTCHours()),
    mm: pad2(shifted.getUTCMinutes()),
  };
}

/** 统一转换为北京时间（UTC+8）输出 YYYY.MM.DD，纯数学偏移确保 SSR 与客户端零水合差异 */
export function formatDate(iso: string) {
  const parts = toBeijingParts(iso);
  if (!parts) return iso.slice(0, 10).replaceAll("-", ".");
  return `${parts.y}.${parts.m}.${parts.d}`;
}

/** 统一转换为北京时间（UTC+8）输出 YYYY.MM.DD HH:mm */
export function formatDateTime(iso: string) {
  const parts = toBeijingParts(iso);
  if (!parts) return `${iso.slice(0, 10).replaceAll("-", ".")} ${iso.slice(11, 16)}`;
  return `${parts.y}.${parts.m}.${parts.d} ${parts.hh}:${parts.mm}`;
}

/** 获取指定时间戳在北京时间（UTC+8）下的 YYYY-MM-DD 日期键，用于“今日访问”统计 */
export function getBeijingDateKey(input: string | number | Date) {
  const ms =
    typeof input === "number"
      ? input
      : input instanceof Date
        ? input.getTime()
        : Date.parse(input);
  if (Number.isNaN(ms)) return "";
  const shifted = new Date(ms + BEIJING_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}
