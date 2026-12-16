import type { ContentCollection } from "@/lib/types";

export interface EditorialInkSet {
  /** 栏眉 / 眉标 / 首字下沉主色 */
  kicker: string;
  /** 差异化微染色标题色 */
  headline: string;
  /** 柔和正文色 */
  body: string;
  /** 顶栏装饰线或边框强调色 */
  rule: string;
}

/**
 * 报刊套色油墨映射表：
 * 让不同栏目（随笔、闪念、光影、书影音、人物、政见、提示词、工程、学科笔记）
 * 在同一张报纸上呈现克制而鲜明的油墨色差，类似复古多色凸版印刷。
 */
export const COLLECTION_INK_MAP: Record<ContentCollection, EditorialInkSet> = {
  essay: {
    kicker: "var(--ink-vermilion)",
    headline: "var(--ink-headline-warm)",
    body: "var(--ink-body-warm)",
    rule: "var(--ink-vermilion)",
  },
  thought: {
    kicker: "var(--ink-ochre)",
    headline: "var(--ink-headline-ochre)",
    body: "var(--ink-body)",
    rule: "var(--ink-ochre)",
  },
  photo: {
    kicker: "var(--ink-plum)",
    headline: "var(--ink-headline-plum)",
    body: "var(--ink-body)",
    rule: "var(--ink-plum)",
  },
  media: {
    kicker: "var(--ink-plum)",
    headline: "var(--ink-headline-plum)",
    body: "var(--ink-body-warm)",
    rule: "var(--ink-plum)",
  },
  figures: {
    kicker: "var(--ink-indigo)",
    headline: "var(--ink-headline-indigo)",
    body: "var(--ink-body-cool)",
    rule: "var(--ink-indigo)",
  },
  politics: {
    kicker: "var(--ink-indigo)",
    headline: "var(--ink-headline-indigo)",
    body: "var(--ink-body-cool)",
    rule: "var(--ink-indigo)",
  },
  prompts: {
    kicker: "var(--ink-teal)",
    headline: "var(--ink-headline-sage)",
    body: "var(--ink-body-cool)",
    rule: "var(--ink-teal)",
  },
  tech: {
    kicker: "var(--ink-sage)",
    headline: "var(--ink-headline-sage)",
    body: "var(--ink-body-cool)",
    rule: "var(--ink-sage)",
  },
  study: {
    kicker: "var(--ink-sage)",
    headline: "var(--ink-headline-sage)",
    body: "var(--ink-body)",
    rule: "var(--ink-sage)",
  },
};

export function getCollectionInk(collection: ContentCollection): EditorialInkSet {
  return COLLECTION_INK_MAP[collection] ?? COLLECTION_INK_MAP.essay;
}
