import type { AspectRatio } from "@/lib/types";

export const ASPECT_OPTIONS: {
  key: AspectRatio;
  label: string;
  hint: string;
  className: string;
}[] = [
  { key: "3:4", label: "3:4", hint: "杂志竖版 / 小红书", className: "aspect-[3/4]" },
  { key: "1:1", label: "1:1", hint: "正方形 / 唱片", className: "aspect-square" },
  { key: "4:3", label: "4:3", hint: "经典横版", className: "aspect-[4/3]" },
  { key: "2:3", label: "2:3", hint: "胶片竖幅", className: "aspect-[2/3]" },
  { key: "3:2", label: "3:2", hint: "胶片横幅", className: "aspect-[3/2]" },
  { key: "16:9", label: "16:9", hint: "宽屏电影", className: "aspect-video" },
  { key: "9:16", label: "9:16", hint: "竖屏全幅 / 抖音", className: "aspect-[9/16]" },
];

const ASPECT_CLASS_MAP: Record<AspectRatio, string> = {
  "3:4": "aspect-[3/4]",
  "1:1": "aspect-square",
  "4:3": "aspect-[4/3]",
  "2:3": "aspect-[2/3]",
  "3:2": "aspect-[3/2]",
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16]",
};

export function getAspectClass(ratio?: AspectRatio | null, fallback: AspectRatio = "3:4") {
  if (ratio && ratio in ASPECT_CLASS_MAP) {
    return ASPECT_CLASS_MAP[ratio];
  }
  return ASPECT_CLASS_MAP[fallback];
}

export function normalizeAspectRatio(raw: unknown, fallback: AspectRatio = "3:4"): AspectRatio {
  if (typeof raw === "string" && raw in ASPECT_CLASS_MAP) {
    return raw as AspectRatio;
  }
  return fallback;
}
