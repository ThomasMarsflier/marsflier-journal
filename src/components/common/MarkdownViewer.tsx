import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import { isValidElement, type ReactNode } from "react";
import { headingToSlug } from "@/lib/markdown-toc";
import { preprocessWikiLinks } from "@/lib/wikilinks";
import type { Entry } from "@/lib/types";
import { cn } from "@/lib/utils";

function extractNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

/**
 * 中文随笔自动分段预处理：
 * 标准 Markdown 会把「单次换行」合并成同一段。这里把普通正文行之间的单换行
 * 自动升级为标准段落（\n\n），同时完整保留代码块、公式块、表格、列表与引用语法。
 */
function normalizeEditorialParagraphs(raw: string): string {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];

  let inFence = false;
  let inMath = false;

  const isStructural = (line: string) => {
    const t = line.trim();
    if (!t) return true;
    return (
      /^#{1,6}\s/.test(t) ||
      /^([-*_])\1{2,}$/.test(t) ||
      /^[-*+]\s/.test(t) ||
      /^\d+\.\s/.test(t) ||
      /^>\s?/.test(t) ||
      /^\|/.test(t) ||
      /^!\[.*\]\(.*\)$/.test(t)
    );
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (!inFence && /^\$\$/.test(trimmed)) {
      // 单行 $$...$$ 不切换块状态；多行 $$ 切换块状态
      if (!/^\$\$.+\$\$$/.test(trimmed)) {
        inMath = !inMath;
      }
      out.push(line);
      continue;
    }

    out.push(line);

    if (inFence || inMath || i === lines.length - 1) continue;

    const next = lines[i + 1];
    const nextTrimmed = next.trim();

    // 当前行与下一行都是非空普通正文（或当前是引用/列表外围衔接），自动补一个空行形成段落
    if (trimmed && nextTrimmed) {
      const curIsQuote = /^>\s?/.test(trimmed);
      const nextIsQuote = /^>\s?/.test(nextTrimmed);
      if (curIsQuote && nextIsQuote) {
        // 引用块内单换行保留为硬换行
        out[out.length - 1] = `${line}  `;
        continue;
      }

      if (!isStructural(line) && !isStructural(next)) {
        out.push("");
      }
    }
  }

  return out.join("\n");
}

/**
 * 杂志感 Markdown 排版
 * - 中文首字下沉、自动分段、衬线标题、朱砂引文
 * - GFM 表格 / 任务列表，代码高亮（暖纸炭墨配色），KaTeX 公式
 * 样式见 globals.css 中的 .prose-ink
 */
export function MarkdownViewer({
  content,
  className,
  dropCap = true,
  allEntries,
  onSelectEntrySlug,
}: {
  content: string;
  className?: string;
  dropCap?: boolean;
  allEntries?: Entry[];
  onSelectEntrySlug?: (slug: string) => void;
}) {
  const withWiki = allEntries && allEntries.length > 0
    ? preprocessWikiLinks(content, allEntries)
    : content;
  const normalized = normalizeEditorialParagraphs(withWiki);
  const headingSeen = new Map<string, number>();

  const nextHeadingId = (children: ReactNode) => {
    const base = headingToSlug(extractNodeText(children));
    const count = headingSeen.get(base) ?? 0;
    headingSeen.set(base, count + 1);
    return count === 0 ? `h-${base}` : `h-${base}-${count}`;
  };

  return (
    <div className={cn("prose-ink", dropCap && "prose-ink--dropcap", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }]]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          h2: ({ node, children, ...props }) => {
            void node;
            const id = nextHeadingId(children);
            return (
              <h2 id={id} className="scroll-mt-24" {...props}>
                {children}
              </h2>
            );
          },
          h3: ({ node, children, ...props }) => {
            void node;
            const id = nextHeadingId(children);
            return (
              <h3 id={id} className="scroll-mt-24" {...props}>
                {children}
              </h3>
            );
          },
          a: ({ node, href, children, ...props }) => {
            void node;
            const isInternalEntry = typeof href === "string" && href.startsWith("/entry/");
            if (isInternalEntry && onSelectEntrySlug) {
              const targetSlug = decodeURIComponent(href.slice("/entry/".length));
              return (
                <a
                  {...props}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectEntrySlug(targetSlug);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-md bg-accent/12 px-1.5 py-0.5 text-accent no-underline transition-colors hover:bg-accent/22"
                >
                  {children}
                </a>
              );
            }
            return (
              <a
                {...props}
                href={href}
                target={href?.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className={
                  isInternalEntry
                    ? "inline-flex items-center gap-0.5 rounded-md bg-accent/12 px-1.5 py-0.5 text-accent no-underline transition-colors hover:bg-accent/22"
                    : undefined
                }
              >
                {children}
              </a>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
