"use client";

import {
  Bold,
  CheckSquare,
  Code2,
  Heading2,
  Highlighter,
  Italic,
  Link2,
  List,
  ListTree,
  Maximize2,
  Quote,
  Sigma,
  Sparkles,
  Strikethrough,
  Table2,
} from "lucide-react";
import { useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------
 * 1. Obsidian 选区包裹 / 行首前缀工具函数
 * ------------------------------------------------------------------ */
export function wrapSelection(
  el: HTMLTextAreaElement | null,
  value: string,
  setValue: (next: string) => void,
  before: string,
  after = "",
  placeholder = "文字",
) {
  if (!el) {
    setValue(`${value}${before}${placeholder}${after}`);
    return;
  }
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end) || placeholder;
  const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
  setValue(next);
  window.requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(start + before.length, start + before.length + selected.length);
  });
}

/**
 * 局部自选 $ 渲染：
 * - 若选中文本里已包含 $，则用 <!-- math:on --> ... <!-- math:off --> 包裹，仅激活这一段的单 $ 公式渲染
 * - 若选中文本不含 $（例如用户选中了 E = mc^2），则自动用 <!-- math:on -->$E = mc^2$<!-- math:off --> 包裹
 */
export function toggleLocalDollarMath(
  el: HTMLTextAreaElement | null,
  value: string,
  setValue: (next: string) => void,
) {
  if (!el) {
    setValue(`${value}\n<!-- math:on -->\n$E = mc^2$\n<!-- math:off -->\n`);
    return;
  }
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end);

  // 若选区本身就是 <!-- math:on -->...<!-- math:off -->，再次点击则取消局部渲染
  const unwrapped = selected.match(
    /^<!--\s*math:on\s*-->\s*([\s\S]*?)\s*<!--\s*math:off\s*-->$/i,
  );
  if (unwrapped) {
    const inner = unwrapped[1];
    const next = `${value.slice(0, start)}${inner}${value.slice(end)}`;
    setValue(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + inner.length);
    });
    return;
  }

  const content = selected.trim()
    ? selected.includes("$")
      ? selected
      : `$${selected}$`
    : "$E = mc^2$";
  const wrapped = `<!-- math:on -->${content}<!-- math:off -->`;
  const next = `${value.slice(0, start)}${wrapped}${value.slice(end)}`;
  setValue(next);
  window.requestAnimationFrame(() => {
    el.focus();
    const innerStart = start + "<!-- math:on -->".length;
    el.setSelectionRange(innerStart, innerStart + content.length);
  });
}

/**
 * 局部强制原样显示 $（防止货币被渲染）：把选区内的未转义 $ 转为 \$，或直接插入 \$
 */
export function escapeLocalDollar(
  el: HTMLTextAreaElement | null,
  value: string,
  setValue: (next: string) => void,
) {
  if (!el) {
    setValue(`${value}\\$`);
    return;
  }
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end);
  const replaced = selected ? selected.replace(/(?<!\\)\$/g, "\\$") : "\\$";
  const next = `${value.slice(0, start)}${replaced}${value.slice(end)}`;
  setValue(next);
  window.requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(start, start + replaced.length);
  });
}

/* ------------------------------------------------------------------
 * 2. Obsidian 快捷键与智能列表续行引擎（⌘B/I/E/K、⌘⇧H 高亮、⌘⇧M 局部公式、Tab 缩进、Enter 续行）
 * ------------------------------------------------------------------ */
export function handleObsidianKeyDown(
  e: KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (next: string) => void,
  textareaRef: RefObject<HTMLTextAreaElement | null>,
): boolean {
  const el = textareaRef.current;
  if (!el) return false;
  const mod = e.metaKey || e.ctrlKey;

  if (mod && !e.altKey) {
    const key = e.key.toLowerCase();
    if (key === "b" && !e.shiftKey) {
      e.preventDefault();
      wrapSelection(el, value, setValue, "**", "**", "加粗文字");
      return true;
    }
    if (key === "i" && !e.shiftKey) {
      e.preventDefault();
      wrapSelection(el, value, setValue, "*", "*", "斜体文字");
      return true;
    }
    if (key === "e" && !e.shiftKey) {
      e.preventDefault();
      wrapSelection(el, value, setValue, "`", "`", "code");
      return true;
    }
    if (key === "k" && !e.shiftKey) {
      e.preventDefault();
      wrapSelection(el, value, setValue, "[", "](https://)", "链接文字");
      return true;
    }
    if (key === "h" && e.shiftKey) {
      e.preventDefault();
      wrapSelection(el, value, setValue, "==", "==", "重点高亮");
      return true;
    }
    if (key === "m" && e.shiftKey) {
      e.preventDefault();
      toggleLocalDollarMath(el, value, setValue);
      return true;
    }
  }

  // Tab / Shift+Tab 缩进
  if (e.key === "Tab") {
    e.preventDefault();
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (e.shiftKey) {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const linePrefix = value.slice(lineStart, lineStart + 2);
      if (linePrefix === "  ") {
        const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
        setValue(next);
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
        });
      }
    } else {
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      setValue(next);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + 2, start + 2);
      });
    }
    return true;
  }

  // Enter 智能续行：待办清单 / 无序列表 / 有序列表 / 引用
  if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start !== end) return false;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const currentLine = value.slice(lineStart, start);

    const taskMatch = currentLine.match(/^(\s*-\s\[[ xX]\]\s+)(.*)$/);
    const bulletMatch = currentLine.match(/^(\s*[-*+]\s+)(.*)$/);
    const orderedMatch = currentLine.match(/^(\s*)(\d+)(\.\s+)(.*)$/);
    const quoteMatch = currentLine.match(/^(\s*>\s?)(.*)$/);

    let prefixToInsert: string | null = null;
    let isEmptyItem = false;

    if (taskMatch) {
      isEmptyItem = taskMatch[2].trim().length === 0;
      prefixToInsert = `${taskMatch[1].replace(/\[[xX]\]/, "[ ]")}`;
    } else if (bulletMatch) {
      isEmptyItem = bulletMatch[2].trim().length === 0;
      prefixToInsert = bulletMatch[1];
    } else if (orderedMatch) {
      isEmptyItem = orderedMatch[4].trim().length === 0;
      prefixToInsert = `${orderedMatch[1]}${Number(orderedMatch[2]) + 1}${orderedMatch[3]}`;
    } else if (quoteMatch) {
      isEmptyItem = quoteMatch[2].trim().length === 0;
      prefixToInsert = quoteMatch[1];
    }

    if (prefixToInsert !== null) {
      e.preventDefault();
      if (isEmptyItem) {
        // 空列表项按回车自动退出列表
        const next = `${value.slice(0, lineStart)}\n${value.slice(end)}`;
        setValue(next);
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(lineStart + 1, lineStart + 1);
        });
      } else {
        const insert = `\n${prefixToInsert}`;
        const next = `${value.slice(0, start)}${insert}${value.slice(end)}`;
        setValue(next);
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + insert.length, start + insert.length);
        });
      }
      return true;
    }
  }

  return false;
}

/* ------------------------------------------------------------------
 * 3. Obsidian 斜杠命令菜单定义 + 大纲提取
 * ------------------------------------------------------------------ */
export interface SlashCommandItem {
  id: string;
  label: string;
  desc: string;
  snippet: string;
}

export const OBSIDIAN_SLASH_COMMANDS: SlashCommandItem[] = [
  { id: "h2", label: "二级标题 H2", desc: "## 章节标题", snippet: "## 章节标题\n" },
  { id: "h3", label: "三级标题 H3", desc: "### 小节标题", snippet: "### 小节标题\n" },
  { id: "todo", label: "待办清单", desc: "- [ ] 任务项", snippet: "- [ ] 待办事项\n- [ ] 第二项\n" },
  {
    id: "callout-note",
    label: "Callout · 笔记框",
    desc: "> [!note] 标题",
    snippet: "> [!note] 笔记要点\n> 在这里写下需要强调的说明或批注。\n",
  },
  {
    id: "callout-tip",
    label: "Callout · 灵感提示",
    desc: "> [!tip] 提示",
    snippet: "> [!tip] 灵感提示\n> 记录一个闪念或实用技巧。\n",
  },
  {
    id: "callout-warning",
    label: "Callout · 警示框",
    desc: "> [!warning] 注意",
    snippet: "> [!warning] 注意事项\n> 这里写下需要留意的边界条件。\n",
  },
  {
    id: "callout-quote",
    label: "Callout · 典雅引文",
    desc: "> [!quote] 引言",
    snippet: "> [!quote] 摘录\n> 慢下来，才能听见思想落地的声音。\n",
  },
  { id: "highlight", label: "荧光高亮", desc: "==重点文字==", snippet: "==重点高亮内容==" },
  {
    id: "math-local",
    label: "$ 局部行内公式",
    desc: "仅此处渲染 $...$",
    snippet: "<!-- math:on -->$E = mc^2$<!-- math:off -->",
  },
  {
    id: "math-block",
    label: "$$ 居中公式块",
    desc: "独立 LaTeX 公式块",
    snippet: "$$\n\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}\n$$\n",
  },
  {
    id: "table",
    label: "Markdown 表格",
    desc: "3 列标准对比表",
    snippet: "| 维度 | 方案 A | 方案 B |\n| --- | --- | --- |\n| 特点 | 简洁 | 完整 |\n",
  },
  {
    id: "code",
    label: "代码块",
    desc: "```ts 语法高亮",
    snippet: "```ts\nconst hello = \"Marsflier\";\n```\n",
  },
  { id: "wikilink", label: "双向链接", desc: "[[文章标题]]", snippet: "[[文章标题]]" },
];

export function extractOutlineHeadings(markdown: string) {
  const lines = markdown.split("\n");
  const out: { level: number; text: string; offset: number }[] = [];
  let pos = 0;
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(`{3,}|~{3,})/.test(trimmed)) inFence = !inFence;
    if (!inFence) {
      const m = line.match(/^(#{1,3})\s+(.+)$/);
      if (m) {
        out.push({ level: m[1].length, text: m[2].trim(), offset: pos });
      }
    }
    pos += line.length + 1;
  }
  return out;
}

/* ------------------------------------------------------------------
 * 4. 通用 Obsidian 排版工具栏（供创作者后台 & 访客广场复用）
 * ------------------------------------------------------------------ */
interface ObsidianToolbarProps {
  value: string;
  setValue: (next: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onOpenZen?: () => void;
  extraRight?: React.ReactNode;
  compact?: boolean;
}

export function ObsidianToolbar({
  value,
  setValue,
  textareaRef,
  onOpenZen,
  extraRight,
  compact = false,
}: ObsidianToolbarProps) {
  const [slashOpen, setSlashOpen] = useState(false);
  const [calloutOpen, setCalloutOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);

  const outline = useMemo(() => extractOutlineHeadings(value), [value]);

  const insertSnippet = (snippet: string) => {
    wrapSelection(textareaRef.current, value, setValue, snippet, "", "");
    setSlashOpen(false);
    setCalloutOpen(false);
  };

  const jumpToOffset = (offset: number) => {
    const el = textareaRef.current;
    setOutlineOpen(false);
    if (!el) return;
    el.focus();
    el.setSelectionRange(offset, offset);
  };

  const btnCls =
    "grid size-7 place-items-center rounded-[8px] text-muted transition-colors hover:bg-canvas hover:text-ink";

  return (
    <div className="relative flex flex-wrap items-center gap-1 border-b border-subtle/80 bg-card/60 px-2.5 py-1.5 text-muted">
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "## ", "", "小标题")}
        title="二级标题"
        className={btnCls}
      >
        <Heading2 className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "**", "**", "加粗文字")}
        title="加粗 (⌘B)"
        className={btnCls}
      >
        <Bold className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "*", "*", "斜体文字")}
        title="斜体 (⌘I)"
        className={btnCls}
      >
        <Italic className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "==", "==", "重点高亮")}
        title="Obsidian 荧光高亮 ==文字== (⌘⇧H)"
        className={btnCls}
      >
        <Highlighter className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "~~", "~~", "删除线")}
        title="删除线"
        className={btnCls}
      >
        <Strikethrough className="size-3.5" />
      </button>

      <span className="mx-0.5 h-3.5 w-px bg-[var(--border-subtle)]" />

      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "- [ ] ", "", "待办事项")}
        title="待办清单 (- [ ])"
        className={btnCls}
      >
        <CheckSquare className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "- ", "", "列表项")}
        title="无序列表"
        className={btnCls}
      >
        <List className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "> ", "", "摘录或引用")}
        title="引用"
        className={btnCls}
      >
        <Quote className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() =>
          insertSnippet("| 栏目 | 内容 |\n| --- | --- |\n| 示例 | 说明 |\n")
        }
        title="插入表格"
        className={btnCls}
      >
        <Table2 className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() =>
          wrapSelection(textareaRef.current, value, setValue, "```\n", "\n```", "代码片段")
        }
        title="代码块"
        className={btnCls}
      >
        <Code2 className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => wrapSelection(textareaRef.current, value, setValue, "[[", "]]", "文章标题")}
        title="Obsidian 双向链接 [[文章]]"
        className={btnCls}
      >
        <Link2 className="size-3.5" />
      </button>

      <span className="mx-0.5 h-3.5 w-px bg-[var(--border-subtle)]" />

      {/* 局部自选 $ 公式渲染开关 */}
      <button
        type="button"
        onClick={() => toggleLocalDollarMath(textareaRef.current, value, setValue)}
        title="局部开启 $ 公式渲染 (⌘⇧M)：仅对选区内的 $...$ 渲染公式，不影响全文美元符号"
        className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-accent/30 bg-accent/10 px-2 font-mono text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/20"
      >
        <Sigma className="size-3" />
        <span>$ 局部公式</span>
      </button>

      <button
        type="button"
        onClick={() => escapeLocalDollar(textareaRef.current, value, setValue)}
        title="将选区内的 $ 转义为 \\$，确保原样显示货币符号"
        className="inline-flex h-7 items-center rounded-[8px] px-1.5 font-mono text-[10.5px] text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        \$ 原样
      </button>

      {/* Callout 下拉 */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setCalloutOpen((v) => !v);
            setSlashOpen(false);
            setOutlineOpen(false);
          }}
          title="插入 Obsidian Callout 标注框"
          className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          <Sparkles className="size-3 text-accent" />
          {!compact && <span>标注框</span>}
        </button>
        {calloutOpen && (
          <div className="absolute left-0 top-full z-40 mt-1.5 w-48 rounded-[12px] border border-subtle bg-card p-1.5 shadow-xl backdrop-blur-xl">
            {OBSIDIAN_SLASH_COMMANDS.filter((c) => c.id.startsWith("callout-")).map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => insertSnippet(cmd.snippet)}
                className="flex w-full flex-col rounded-[8px] px-2.5 py-1.5 text-left transition-colors hover:bg-canvas"
              >
                <span className="text-[12px] font-medium text-ink">{cmd.label}</span>
                <span className="font-mono text-[10px] text-muted">{cmd.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 斜杠命令面板 */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setSlashOpen((v) => !v);
            setCalloutOpen(false);
            setOutlineOpen(false);
          }}
          title="Obsidian 斜杠命令模板库"
          className="inline-flex h-7 items-center rounded-[8px] border border-subtle bg-canvas/80 px-2 font-mono text-[10.5px] text-muted transition-colors hover:border-accent/45 hover:text-ink"
        >
          / 命令
        </button>
        {slashOpen && (
          <div className="absolute left-0 top-full z-40 mt-1.5 max-h-[280px] w-60 overflow-y-auto rounded-[14px] border border-subtle bg-card p-1.5 shadow-2xl backdrop-blur-xl">
            <div className="px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted">
              Obsidian Commands
            </div>
            {OBSIDIAN_SLASH_COMMANDS.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => insertSnippet(cmd.snippet)}
                className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5 text-left transition-colors hover:bg-canvas"
              >
                <span className="text-[12px] font-medium text-ink">{cmd.label}</span>
                <span className="truncate font-mono text-[10px] text-muted">{cmd.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 实时大纲 Outline */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setOutlineOpen((v) => !v);
            setSlashOpen(false);
            setCalloutOpen(false);
          }}
          title="查看文档目录大纲"
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] transition-colors hover:bg-canvas hover:text-ink",
            outline.length > 0 ? "text-ink" : "text-muted",
          )}
        >
          <ListTree className="size-3.5" />
          {!compact && <span>大纲{outline.length > 0 ? ` (${outline.length})` : ""}</span>}
        </button>
        {outlineOpen && (
          <div className="absolute right-0 top-full z-40 mt-1.5 max-h-[260px] w-56 overflow-y-auto rounded-[14px] border border-subtle bg-card p-2 shadow-2xl backdrop-blur-xl">
            <div className="mb-1 px-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted">
              Outline · 目录大纲
            </div>
            {outline.length === 0 ? (
              <p className="px-2 py-3 text-[11.5px] text-muted">
                使用 # / ## / ### 添加标题后将自动生成大纲。
              </p>
            ) : (
              outline.map((h, i) => (
                <button
                  key={`${h.offset}-${i}`}
                  type="button"
                  onClick={() => jumpToOffset(h.offset)}
                  style={{ paddingLeft: `${(h.level - 1) * 12 + 8}px` }}
                  className="block w-full truncate rounded-[7px] py-1.5 pr-2 text-left text-[12px] text-ink/85 transition-colors hover:bg-canvas hover:text-accent"
                >
                  {h.text}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        {onOpenZen && (
          <button
            type="button"
            onClick={onOpenZen}
            title="进入全屏禅意专注写作模式 (Zen Mode)"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
          >
            <Maximize2 className="size-3" />
            <span>禅意模式</span>
          </button>
        )}
        {extraRight}
      </div>
    </div>
  );
}
