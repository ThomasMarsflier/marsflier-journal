import type { Entry } from "@/lib/types";

export interface BacklinkItem {
  entry: Entry;
  snippet: string;
}

/**
 * 将 Markdown 中的 [[文章标题]] 或 [[文章标题|自定义显示文字]] 转为站内链接，
 * 以便 MarkdownViewer 渲染为精致的燕麦色双向链接胶囊。
 */
export function preprocessWikiLinks(md: string, allEntries: Entry[]): string {
  if (!md || !md.includes("[[")) return md;

  const byTitle = new Map<string, Entry>();
  const bySlug = new Map<string, Entry>();
  for (const e of allEntries) {
    byTitle.set(e.title.trim().toLowerCase(), e);
    bySlug.set(e.slug.trim().toLowerCase(), e);
  }

  return md.replace(/\[\[([^[\]]+)\]\]/g, (raw, inner: string) => {
    const [targetRaw, aliasRaw] = inner.split("|").map((s) => s.trim());
    if (!targetRaw) return raw;
    const key = targetRaw.toLowerCase();
    const matched = byTitle.get(key) ?? bySlug.get(key);
    const label = aliasRaw || targetRaw;
    if (matched) {
      return `[${label}](/entry/${matched.slug})`;
    }
    return `\`[[${label}]]\``;
  });
}

/** 提取某篇文章正文中通过 [[...]] 或 /entry/... 引用到的目标 slug 列表 */
export function extractLinkedSlugs(entry: Entry, allEntries: Entry[]): string[] {
  const text = `${entry.excerpt ?? ""}\n${entry.content ?? ""}`;
  const found = new Set<string>();

  const byTitle = new Map<string, string>();
  const slugSet = new Set<string>();
  for (const e of allEntries) {
    byTitle.set(e.title.trim().toLowerCase(), e.slug);
    slugSet.add(e.slug.toLowerCase());
  }

  // 1. 匹配 [[...]]
  for (const m of text.matchAll(/\[\[([^[\]]+)\]\]/g)) {
    const target = (m[1].split("|")[0] ?? "").trim().toLowerCase();
    if (!target) continue;
    const slug = byTitle.get(target) ?? (slugSet.has(target) ? target : undefined);
    if (slug && slug !== entry.slug) found.add(slug);
  }

  // 2. 匹配显式 /entry/slug 链接
  for (const m of text.matchAll(/\/entry\/([a-zA-Z0-9\u4e00-\u9fa5-_]+)/g)) {
    const slug = m[1];
    if (slug && slug !== entry.slug && slugSet.has(slug.toLowerCase())) {
      found.add(slug);
    }
  }

  return Array.from(found);
}

/** 查找全站中引用了当前文章的所有反向链接（Backlinks） */
export function findBacklinks(target: Entry, allEntries: Entry[]): BacklinkItem[] {
  const results: BacklinkItem[] = [];
  const needleTitle = target.title.trim().toLowerCase();
  const needleSlug = target.slug.trim().toLowerCase();

  for (const candidate of allEntries) {
    if (candidate.id === target.id || candidate.slug === target.slug) continue;
    const linked = extractLinkedSlugs(candidate, allEntries);
    if (!linked.includes(target.slug)) continue;

    // 截取包含引用的上下文片段
    const lines = (candidate.content || candidate.excerpt || "").split("\n");
    const matchedLine =
      lines.find((line) => {
        const lower = line.toLowerCase();
        return (
          lower.includes(`[[${needleTitle}`) ||
          lower.includes(`[[${needleSlug}`) ||
          lower.includes(`/entry/${needleSlug}`)
        );
      }) ?? candidate.excerpt;

    const snippet = matchedLine
      .replace(/\[\[([^[\]|]+)(?:\|([^[\]]+))?\]\]/g, (_, a, b) => b || a)
      .replace(/[#*`>]/g, "")
      .trim()
      .slice(0, 110);

    results.push({ entry: candidate, snippet });
  }

  return results;
}
