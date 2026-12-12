"use client";

import { Check, Image as ImageIcon, Moon, Share2, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { PosterExportModal } from "@/components/share/PosterExportModal";
import { SelectionQuoteBar } from "@/components/share/SelectionQuoteBar";

export function EntryActionBar({
  slug,
  onOpenPoster,
}: {
  slug: string;
  onOpenPoster?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/entry/${slug}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* noop */
    }
  };

  return (
    <div className="flex items-center gap-2">
      {onOpenPoster && (
        <button
          type="button"
          onClick={onOpenPoster}
          className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
        >
          <ImageIcon className="size-3.5" strokeWidth={1.6} />
          <span className="hidden sm:inline">生成分享卡片</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-emerald-500" strokeWidth={2} />
            <span className="text-ink">已复制链接</span>
          </>
        ) : (
          <>
            <Share2 className="size-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">复制分享链接</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={(e) => toggleTheme(e)}
        aria-label={theme === "dark" ? "切换到暖纸模式" : "切换到炭墨模式"}
        className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted transition-colors hover:border-accent/40 hover:text-ink"
      >
        {theme === "dark" ? (
          <Sun className="size-4" strokeWidth={1.6} />
        ) : (
          <Moon className="size-4" strokeWidth={1.6} />
        )}
      </button>
    </div>
  );
}

/**
 * 独立文章页交互壳：串联顶栏「生成分享卡片」、正文划词金句胶囊与 PosterExportModal。
 */
export function EntryShareShell({
  slug,
  title,
  excerpt,
  date,
  category,
  author,
  headerLeft,
  children,
}: {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  author: string;
  headerLeft: ReactNode;
  children: ReactNode;
}) {
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterQuote, setPosterQuote] = useState(excerpt || title);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-subtle bg-glass backdrop-blur-xl">
        <div className="mx-auto flex max-w-[820px] items-center justify-between px-6 py-3.5">
          {headerLeft}
          <EntryActionBar
            slug={slug}
            onOpenPoster={() => {
              setPosterQuote(excerpt || title);
              setPosterOpen(true);
            }}
          />
        </div>
      </header>

      <SelectionQuoteBar
        onCreatePoster={(selected) => {
          setPosterQuote(selected);
          setPosterOpen(true);
        }}
      >
        {children}
      </SelectionQuoteBar>

      <PosterExportModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        title={title}
        quote={posterQuote}
        slug={slug}
        author={author}
        date={date}
        category={category}
      />
    </>
  );
}
