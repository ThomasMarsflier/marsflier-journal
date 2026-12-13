import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Flame,
  Info,
  Lightbulb,
  Quote,
  Sparkles,
} from "lucide-react";
import { Children, cloneElement, isValidElement, type ReactNode } from "react";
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
 * 局部自选 $ 公式渲染预处理器：
 * - 全局保持 singleDollarTextMath: false，确保 US$2,125亿 / $99 等货币绝不误触发 KaTeX
 * - 当作者用工具栏或手写 <!-- math:on --> ... <!-- math:off --> 包裹局部段落时，
 *   该区域内的单美元 $公式$ 会自动升级为 remark-math 行内公式，而 \$ 保持原样显示
 * - 同时原生支持 \(行内公式\) 与 \[块级公式\]，跳过代码块与行内代码
 */
function preprocessSelectiveMath(raw: string): string {
  // 按围栏代码块切分，确保代码块内部原封不动
  const fenceParts = raw.split(/(^```[\s\S]*?^```|^~~~[\s\S]*?^~~~)/gm);

  return fenceParts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // 代码块原样返回

      // 1) 处理 <!-- math:on --> ... <!-- math:off --> 局部开启单 $ 公式区
      const withLocalMath = part.replace(
        /<!--\s*math:on\s*-->([\s\S]*?)<!--\s*math:off\s*-->/gi,
        (_match, inner: string) => {
          // 跳过行内代码 `...`
          return inner
            .split(/(`[^`\n]+`)/g)
            .map((seg, sIdx) => {
              if (sIdx % 2 === 1) return seg;
              // 将未转义的单美元 $expr$（非 $$）转换为行内 $$expr$$
              return seg.replace(
                /(?<!\\)(?<!\$)\$(?!\$)([^\n$]+?)(?<!\\)(?<!\$)\$(?!\$)/g,
                (_m, expr: string) => `$$${expr.trim()}$$`,
              );
            })
            .join("");
        },
      );

      // 2) 处理 \( ... \) 行内公式与 \[ ... \] 块级公式（同样跳过行内代码）
      return withLocalMath
        .split(/(`[^`\n]+`)/g)
        .map((seg, sIdx) => {
          if (sIdx % 2 === 1) return seg;
          const withInlineParen = seg.replace(
            /\\\((.+?)\\\)/g,
            (_m, expr: string) => `$$${expr.trim()}$$`,
          );
          return withInlineParen.replace(
            /\\\[([\s\S]+?)\\\]/g,
            (_m, expr: string) => `\n$$\n${expr.trim()}\n$$\n`,
          );
        })
        .join("");
    })
    .join("");
}

/**
 * 轻量安全 Remark 插件：支持 Obsidian ==高亮文字== 语法，转换为 <mark class="obsidian-mark">
 * 不依赖 rehype-raw，零 XSS 风险，且自动跳过代码块与行内代码。
 */
interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  data?: Record<string, unknown>;
}

function transformHighlightInTree(node: MdastNode) {
  if (!node.children || node.type === "code" || node.type === "inlineCode") return;

  const nextChildren: MdastNode[] = [];
  for (const child of node.children) {
    if (child.type === "text" && typeof child.value === "string" && child.value.includes("==")) {
      const regex = /==([^\n=]+?)==/g;
      let lastIdx = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(child.value)) !== null) {
        if (match.index > lastIdx) {
          nextChildren.push({ type: "text", value: child.value.slice(lastIdx, match.index) });
        }
        nextChildren.push({
          type: "obsidianHighlight",
          data: {
            hName: "mark",
            hProperties: { className: ["obsidian-mark"] },
          },
          children: [{ type: "text", value: match[1] }],
        });
        lastIdx = match.index + match[0].length;
      }
      if (lastIdx < child.value.length) {
        nextChildren.push({ type: "text", value: child.value.slice(lastIdx) });
      }
    } else {
      transformHighlightInTree(child);
      nextChildren.push(child);
    }
  }
  node.children = nextChildren;
}

function remarkObsidianHighlight() {
  return (tree: MdastNode) => {
    transformHighlightInTree(tree);
  };
}

/**
 * 中文随笔自动分段预处理：
 * 标准 Markdown 会把「单次换行」合并成同一段。这里把普通正文行之间的单换行
 * 自动升级为标准段落（\n\n），同时完整保留代码块、公式块、表格、列表、Callout 与引用语法。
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
      /^<!--/.test(t) ||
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

    if (trimmed && nextTrimmed) {
      const curIsQuote = /^>\s?/.test(trimmed);
      const nextIsQuote = /^>\s?/.test(nextTrimmed);
      if (curIsQuote && nextIsQuote) {
        // Obsidian Callout 首行（> [!note]）后面补一个空引用行，确保标题与正文干净分离
        if (/^>\s*\[![a-zA-Z]+\]/.test(trimmed)) {
          out.push(">");
        } else {
          out[out.length - 1] = `${line}  `;
        }
        continue;
      }

      if (!isStructural(line) && !isStructural(next)) {
        out.push("");
      }
    }
  }

  return out.join("\n");
}

/* ------------------------------------------------------------------
 * Obsidian Callout 样式表（> [!note] / [!tip] / [!warning] / [!important] / [!quote]）
 * ------------------------------------------------------------------ */
const CALLOUT_STYLES: Record<
  string,
  {
    label: string;
    border: string;
    bg: string;
    titleColor: string;
    Icon: typeof Info;
  }
> = {
  note: {
    label: "NOTE",
    border: "border-sky-500/45",
    bg: "bg-sky-500/[0.07]",
    titleColor: "text-sky-600 dark:text-sky-400",
    Icon: Info,
  },
  info: {
    label: "INFO",
    border: "border-sky-500/45",
    bg: "bg-sky-500/[0.07]",
    titleColor: "text-sky-600 dark:text-sky-400",
    Icon: Info,
  },
  tip: {
    label: "TIP",
    border: "border-emerald-500/45",
    bg: "bg-emerald-500/[0.07]",
    titleColor: "text-emerald-600 dark:text-emerald-400",
    Icon: Lightbulb,
  },
  success: {
    label: "SUCCESS",
    border: "border-emerald-500/45",
    bg: "bg-emerald-500/[0.07]",
    titleColor: "text-emerald-600 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  important: {
    label: "IMPORTANT",
    border: "border-violet-500/45",
    bg: "bg-violet-500/[0.07]",
    titleColor: "text-violet-600 dark:text-violet-400",
    Icon: Sparkles,
  },
  warning: {
    label: "WARNING",
    border: "border-amber-500/50",
    bg: "bg-amber-500/[0.08]",
    titleColor: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  caution: {
    label: "CAUTION",
    border: "border-rose-500/50",
    bg: "bg-rose-500/[0.08]",
    titleColor: "text-rose-600 dark:text-rose-400",
    Icon: Flame,
  },
  quote: {
    label: "QUOTE",
    border: "border-accent/55",
    bg: "bg-accent/[0.07]",
    titleColor: "text-accent",
    Icon: Quote,
  },
  abstract: {
    label: "SUMMARY",
    border: "border-teal-500/45",
    bg: "bg-teal-500/[0.07]",
    titleColor: "text-teal-600 dark:text-teal-400",
    Icon: Bookmark,
  },
};

function parseObsidianCallout(children: ReactNode): {
  type: string;
  title: string;
  body: ReactNode[];
} | null {
  const arr = Children.toArray(children).filter(
    (c) => !(typeof c === "string" && !c.trim()),
  );
  if (arr.length === 0) return null;
  const first = arr[0];
  if (!isValidElement<{ children?: ReactNode }>(first)) return null;

  const firstText = extractNodeText(first.props.children).trim();
  const match = firstText.match(/^\[!([a-zA-Z]+)\](?:\s+([\s\S]*))?$/);
  if (!match) return null;

  const rawType = match[1].toLowerCase();
  const rest = (match[2] ?? "").trim();
  const [titleLine, ...extraLines] = rest.split("\n");
  const title = titleLine?.trim() || CALLOUT_STYLES[rawType]?.label || rawType.toUpperCase();

  const body: ReactNode[] = [];
  if (extraLines.length > 0) {
    body.push(
      cloneElement(first, { key: "callout-inline-body" }, extraLines.join("\n")),
    );
  }
  body.push(...arr.slice(1));

  return { type: rawType, title, body };
}

/**
 * 杂志感 + Obsidian 完整语法 Markdown 排版
 * - 中文首字下沉、自动分段、衬线标题、朱砂引文
 * - Obsidian Callout 标注框（> [!note] / [!tip] / [!warning] / [!quote]）、==高亮==、[[双向链接]]
 * - 局部自选 $ 公式渲染（<!-- math:on -->...<!-- math:off --> 与 \(...\) / $$...$$），货币 $ 零误伤
 * - GFM 表格 / 任务清单 / 删除线，代码高亮，KaTeX 公式容错渲染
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
  const withWiki =
    allEntries && allEntries.length > 0
      ? preprocessWikiLinks(content, allEntries)
      : content;
  const withSelectiveMath = preprocessSelectiveMath(withWiki);
  const normalized = normalizeEditorialParagraphs(withSelectiveMath);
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
        remarkPlugins={[
          remarkGfm,
          remarkObsidianHighlight,
          [remarkMath, { singleDollarTextMath: false }],
        ]}
        rehypePlugins={[
          [rehypeKatex, { strict: false, throwOnError: false }],
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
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
          blockquote: ({ node, children, ...props }) => {
            void node;
            const callout = parseObsidianCallout(children);
            if (callout) {
              const style = CALLOUT_STYLES[callout.type] ?? CALLOUT_STYLES.note;
              const Icon = style.Icon;
              return (
                <aside
                  className={cn(
                    "not-prose my-5 rounded-[14px] border-l-[3px] px-4 py-3.5",
                    style.border,
                    style.bg,
                  )}
                >
                  <div
                    className={cn(
                      "mb-1.5 flex items-center gap-2 font-mono text-[11.5px] font-semibold uppercase tracking-[0.14em]",
                      style.titleColor,
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" strokeWidth={2} />
                    <span>{callout.title}</span>
                  </div>
                  <div className="prose-ink text-[14.5px] leading-7 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
                    {callout.body}
                  </div>
                </aside>
              );
            }
            return <blockquote {...props}>{children}</blockquote>;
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
