/* ------------------------------------------------------------------
 * 抖音分享口令 / 链接解析工具（纯函数，前后端通用）
 * ------------------------------------------------------------------ */

const ALLOWED_DOUYIN_HOSTS = [
  "v.douyin.com",
  "www.douyin.com",
  "douyin.com",
  "www.iesdouyin.com",
  "iesdouyin.com",
];

export function isAllowedDouyinUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    return ALLOWED_DOUYIN_HOSTS.includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function extractDouyinUrl(input: string): string | null {
  const matches = input.match(/https?:\/\/[^\s"'<>]+/g);
  if (!matches) return null;
  for (const m of matches) {
    const cleaned = m.replace(/[，。！？、；：）》】」]+$/, "");
    if (isAllowedDouyinUrl(cleaned)) return cleaned;
  }
  return null;
}

export interface ParsedDouyinContent {
  title: string;
  excerpt: string;
  contentMd: string;
  tags: string[];
  coverUrl: string;
  sourceUrl: string | null;
  warning?: string;
}

/**
 * 从抖音复制的分享口令或长文案中提取正文、标题与 #标签。
 * 示例口令：
 * "6.15 复制打开抖音，看看【Marsflier的作品】把生活过成一篇随笔 #慢阅读 #随笔 https://v.douyin.com/xxxx/ 05/12 ..."
 */
export function parseDouyinText(raw: string): ParsedDouyinContent {
  const sourceUrl = extractDouyinUrl(raw);
  let text = raw.trim();

  // 去掉开头的随机版本号与提示语
  text = text.replace(/^\d+(?:\.\d+)?\s*/, "");
  text = text.replace(/复制打开抖音[，,\s]*看看【[^】]*】\s*/g, "");
  text = text.replace(/长按复制此条消息[，,\s]*打开抖音搜索[，,\s]*查看TA的更多作品[!！。.\s]*/g, "");

  // 去掉 URL 及其后面的抖音口令尾码（如 "05/12 G@V.lP ..."）
  if (sourceUrl) {
    const urlIndex = text.indexOf(sourceUrl);
    if (urlIndex !== -1) {
      const before = text.slice(0, urlIndex).trim();
      const after = text
        .slice(urlIndex + sourceUrl.length)
        .replace(/^\s*\d{2}\/\d{2}\s+[A-Za-z0-9@./:_-]+.*$/gm, "")
        .trim();
      text = [before, after].filter(Boolean).join("\n\n");
    }
  }

  // 提取 #标签
  const tagSet = new Set<string>();
  const tagRegex = /#([^\s#，。！？,.!?;；:：]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(text)) !== null) {
    const t = match[1].trim();
    if (t && t.length <= 20) tagSet.add(t);
  }
  const tags = Array.from(tagSet).slice(0, 6);

  // 清理正文中的尾部纯标签串，保留自然段落
  const cleanBody = text
    .replace(/(?:\s*#[^\s#，。！？,.!?;；:：]+)+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const lines = cleanBody
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const firstLine = lines[0] || "抖音随笔";
  const title = firstLine.length > 26 ? firstLine.slice(0, 26) : firstLine;
  const excerpt =
    lines.length > 1
      ? lines[1].slice(0, 90)
      : firstLine.slice(0, 90);

  // 将单换行段落自动整理为标准双换行，方便在编辑器里直接阅读和微调
  const formattedBody = lines.join("\n\n");

  return {
    title,
    excerpt,
    contentMd: formattedBody || firstLine,
    tags,
    coverUrl: "",
    sourceUrl,
  };
}
