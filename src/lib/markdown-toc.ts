import type { Entry } from "@/lib/types";

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

/** 将标题文本转为稳定的锚点 ID */
export function headingToSlug(text: string): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^\p{L}\p{N}\u4e00-\u9fa5]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "section";
}

/** 提取 Markdown 正文中的 H2 / H3 标题（跳过代码块） */
export function extractMarkdownHeadings(md: string): TocHeading[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: TocHeading[] = [];
  const seen = new Map<string, number>();
  let inFence = false;

  for (const line of lines) {
    const t = line.trim();
    if (/^(`{3,}|~{3,})/.test(t)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const m = /^(#{2,3})\s+(.+?)\s*#*$/.exec(t);
    if (!m) continue;
    const level = m[1].length as 2 | 3;
    const text = m[2].replace(/[*_`~]/g, "").trim();
    if (!text) continue;

    const base = headingToSlug(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const id = count === 0 ? `h-${base}` : `h-${base}-${count}`;

    out.push({ id, text, level });
  }

  return out;
}

/** 按标签重合度 + 同类型加权，为当前文章挑选 2 篇延伸阅读 */
export function pickRelatedEntries(current: Entry, all: Entry[], limit = 2): Entry[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));

  return all
    .filter((item) => item.id !== current.id && item.slug !== current.slug)
    .map((item) => {
      let score = 0;
      for (const t of item.tags) {
        if (currentTags.has(t.toLowerCase())) score += 3;
      }
      if (item.type === current.type) score += 1;
      return { item, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.item.created_at).getTime() - new Date(a.item.created_at).getTime();
    })
    .slice(0, limit)
    .map((x) => x.item);
}
