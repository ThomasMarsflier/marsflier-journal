"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Aperture, ArrowRight, Disc3, PenLine, Quote, Search, X } from "lucide-react";
import { useLenis } from "lenis/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { TYPE_LABEL } from "@/lib/mock-data";
import { EASE, formatDate } from "@/lib/motion";
import type { Entry, EntryType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CommandSearchProps {
  open: boolean;
  entries: Entry[];
  onClose: () => void;
  onSelectEntry: (entry: Entry) => void;
}

const TYPE_ICON: Record<EntryType, typeof PenLine> = {
  essay: PenLine,
  thought: Quote,
  photo: Aperture,
  media: Disc3,
};

function matchesQuery(entry: Entry, q: string) {
  if (!q) return true;
  const haystacks = [
    entry.title,
    entry.excerpt,
    entry.content,
    ...entry.tags,
    entry.type === "photo" ? entry.location : "",
    entry.type === "photo" ? (entry.camera ?? "") : "",
    entry.type === "media" ? entry.creator : "",
    entry.type === "media" ? entry.verdict : "",
  ];
  return haystacks.some((text) => text.toLowerCase().includes(q));
}

export function CommandSearch({ open, entries, onClose, onSelectEntry }: CommandSearchProps) {
  const lenis = useLenis();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => matchesQuery(entry, q));
  }, [entries, query]);

  const safeIndex = results.length === 0 ? 0 : Math.min(selectedIndex, results.length - 1);

  // 弹窗打开时暂停 Lenis、聚焦输入框
  useEffect(() => {
    if (!open) return;

    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      lenis?.start();
    };
  }, [open, lenis]);

  const handleClose = () => {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  };

  const handlePick = (entry: Entry) => {
    onSelectEntry(entry);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      handleClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (results.length ? (i + 1) % results.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
      return;
    }
    if (e.key === "Enter" && results[safeIndex]) {
      e.preventDefault();
      handlePick(results[safeIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          key="command-search"
          role="dialog"
          aria-modal="true"
          aria-label="全局内容搜索"
          onKeyDown={handleKeyDown}
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]"
        >
          {/* 背景遮罩 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm dark:bg-black/60"
          />

          {/* 检索面板 */}
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="relative z-10 w-full max-w-[640px] overflow-hidden rounded-[24px] border border-subtle bg-glass shadow-2xl backdrop-blur-2xl"
          >
            {/* 搜索输入栏 */}
            <div className="flex items-center gap-3 border-b border-subtle px-5 py-4">
              <Search className="size-[18px] shrink-0 text-accent" strokeWidth={1.7} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder="搜索标题、标签、摘要或拍摄地…"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[11px] text-muted hover:text-ink"
                >
                  清空
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                aria-label="关闭搜索"
                className="grid size-7 shrink-0 place-items-center rounded-full border border-subtle text-muted transition-colors hover:text-ink"
              >
                <X className="size-3.5" strokeWidth={1.6} />
              </button>
            </div>

            {/* 结果列表 */}
            <div data-lenis-prevent className="max-h-[52vh] overflow-y-auto p-2.5">
              <div className="px-3 pb-2 pt-1 font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
                {query.trim()
                  ? `匹配结果 · ${results.length} 条`
                  : `全部收录 · ${results.length} 条`}
              </div>

              {results.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="font-serif text-base text-ink">没有找到与「{query}」相关的内容</p>
                  <p className="mt-1.5 text-xs text-muted">试试搜索「胶片」「京都」「设计」或标签名</p>
                </div>
              ) : (
                <ul role="listbox" className="space-y-1">
                  {results.map((item, idx) => {
                    const Icon = TYPE_ICON[item.type];
                    const active = idx === safeIndex;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={() => handlePick(item)}
                          className={cn(
                            "flex w-full items-center gap-3.5 rounded-[14px] px-3.5 py-3 text-left transition-colors",
                            active
                              ? "bg-[color-mix(in_srgb,var(--accent)_11%,var(--bg-card))]"
                              : "hover:bg-card/60",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-[10px] border border-subtle bg-card",
                              active ? "text-accent" : "text-muted",
                            )}
                          >
                            {"cover_url" in item && item.cover_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.cover_url} alt="" loading="lazy" className="size-10 rounded-lg object-cover" />
                            ) : <Icon className="size-4" strokeWidth={1.6} />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-serif text-[15px] font-semibold text-ink">
                                {item.title}
                              </span>
                              <span className="shrink-0 rounded-full border border-subtle px-2 py-0.5 font-mono text-[10px] text-muted">
                                {TYPE_LABEL[item.type]}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[12.5px] text-muted">{item.excerpt}</p>
                          </div>

                          <div className="hidden shrink-0 items-center gap-2.5 sm:flex">
                            <span className="font-mono text-[11px] text-muted">
                              {formatDate(item.created_at)}
                            </span>
                            <ArrowRight
                              className={cn(
                                "size-3.5 transition-transform duration-200",
                                active ? "translate-x-0.5 text-accent" : "text-muted/50",
                              )}
                              strokeWidth={1.6}
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 底部快捷键提示 */}
            <div className="flex items-center justify-between border-t border-subtle bg-card/50 px-5 py-2.5 font-mono text-[11px] text-muted">
              <span className="hidden sm:inline">↑↓ 选择 · ↵ 打开阅读 · ESC 关闭</span><span className="sm:hidden">轻点查看作品</span>
              <span className="hidden sm:inline">⌘K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
