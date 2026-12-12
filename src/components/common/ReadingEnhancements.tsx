"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Link2, List, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import type { TocHeading } from "@/lib/markdown-toc";
import { TYPE_LABEL } from "@/lib/mock-data";
import { EASE, formatDate } from "@/lib/motion";
import type { BacklinkItem } from "@/lib/wikilinks";
import type { Entry } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * 极细燕麦色阅读进度条
 * - 传入 containerRef 时监听浮层内部滚动容器；不传时监听整个窗口滚动
 */
export function ReadingProgressBar({
  containerRef,
  className,
}: {
  containerRef?: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const el = containerRef?.current;

    const update = () => {
      if (el) {
        const max = el.scrollHeight - el.clientHeight;
        setPct(max > 0 ? Math.min(100, Math.max(0, (el.scrollTop / max) * 100)) : 0);
      } else {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setPct(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0);
      }
    };

    update();
    const target: EventTarget = el ?? window;
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      target.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [containerRef]);

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none h-[2px] w-full overflow-hidden bg-transparent",
        className,
      )}
    >
      <div
        className="h-full bg-gradient-to-r from-accent/55 via-accent to-[#F0E4D0] shadow-[0_0_10px_rgba(216,197,168,0.65)] transition-[width] duration-100 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/**
 * 可收起的极简液态玻璃侧边目录（TOC）
 * - 仅在文章包含 2 个以上 H2/H3 标题时自动显现
 */
export function ArticleTOC({
  headings,
  containerRef,
  mode = "page",
}: {
  headings: TocHeading[];
  containerRef?: RefObject<HTMLElement | null>;
  mode?: "page" | "modal";
}) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

  useEffect(() => {
    if (headings.length < 2) return;
    const root = containerRef?.current ?? null;

    const onScroll = () => {
      const topOffset = root ? root.getBoundingClientRect().top + 110 : 120;
      let current = headings[0]?.id ?? "";
      for (const h of headings) {
        const node = document.getElementById(h.id);
        if (!node) continue;
        if (node.getBoundingClientRect().top <= topOffset) {
          current = h.id;
        }
      }
      setActiveId(current);
    };

    onScroll();
    const target: EventTarget = root ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [headings, containerRef]);

  if (headings.length < 2) return null;

  const jumpTo = (id: string) => {
    const node = document.getElementById(id);
    if (!node) return;
    const root = containerRef?.current;
    if (root) {
      const rootRect = root.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      root.scrollTo({
        top: root.scrollTop + (nodeRect.top - rootRect.top) - 28,
        behavior: "smooth",
      });
    } else {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setActiveId(id);
    if (mode === "modal") setOpen(false);
  };

  return (
    <div
      className={cn(
        "z-20",
        mode === "page"
          ? "fixed bottom-6 right-6"
          : "mb-6 flex flex-col items-start",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] text-ink shadow-card hover:border-accent/50"
      >
        {open ? (
          <X className="size-3.5 text-accent" strokeWidth={1.8} />
        ) : (
          <List className="size-3.5 text-accent" strokeWidth={1.8} />
        )}
        <span>目录</span>
        <span className="font-mono text-[10.5px] text-muted">{headings.length}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="文章目录"
            initial={{ opacity: 0, y: mode === "page" ? 8 : -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: mode === "page" ? 8 : -6, scale: 0.97 }}
            transition={{ duration: 0.24, ease: EASE }}
            className={cn(
              "liquid-glass-surface max-h-[52vh] w-[260px] overflow-y-auto rounded-[20px] p-3.5 shadow-xl",
              mode === "page" ? "absolute bottom-12 right-0" : "mt-2 w-full max-w-[340px]",
            )}
          >
            <p className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              Contents · 目录
            </p>
            <ul className="space-y-0.5">
              {headings.map((h) => {
                const isActive = activeId === h.id;
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => jumpTo(h.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors",
                        h.level === 3 && "pl-5 text-[12px]",
                        isActive
                          ? "bg-accent/15 text-accent"
                          : "text-muted hover:bg-card/60 hover:text-ink",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1 shrink-0 rounded-full",
                          isActive ? "bg-accent" : "bg-muted/40",
                        )}
                      />
                      <span className="truncate">{h.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * 双向链接 · 反向引用区（列出全站哪些随笔通过 [[标题]] 引用了本篇）
 */
export function BacklinksSection({
  backlinks,
  onSelectEntry,
}: {
  backlinks: BacklinkItem[];
  onSelectEntry?: (entry: Entry) => void;
}) {
  if (backlinks.length === 0) return null;

  return (
    <section aria-label="反向引用" className="mt-10 border-t border-subtle pt-7">
      <div className="mb-3.5 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.26em] text-accent">
        <Link2 className="size-3.5" strokeWidth={1.7} />
        <span>Backlinks · 被 {backlinks.length} 篇随笔引用</span>
      </div>

      <div className="space-y-2.5">
        {backlinks.map(({ entry: item, snippet }) => {
          const inner = (
            <div className="group flex items-start justify-between gap-3 rounded-[16px] border border-subtle bg-card/75 px-4 py-3 transition-colors hover:border-accent/45">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-accent">
                    {TYPE_LABEL[item.type]}
                  </span>
                  <h4 className="truncate font-serif text-[14.5px] font-bold text-ink transition-colors group-hover:text-accent">
                    {item.title}
                  </h4>
                </div>
                {snippet && (
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted">
                    “{snippet}”
                  </p>
                )}
              </div>
              <ArrowUpRight
                className="mt-1 size-3.5 shrink-0 text-muted transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                strokeWidth={1.7}
              />
            </div>
          );

          if (onSelectEntry) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEntry(item)}
                className="block w-full text-left font-normal"
              >
                {inner}
              </button>
            );
          }

          return (
            <Link key={item.id} href={`/entry/${item.slug}`} className="block">
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/**
 * 文末「延伸阅读」推荐卡（2 篇，基于标签重合度自动匹配）
 */
export function RelatedEntries({
  entries,
  onSelectEntry,
}: {
  entries: Entry[];
  onSelectEntry?: (entry: Entry) => void;
}) {
  if (entries.length === 0) return null;

  return (
    <section aria-label="延伸阅读" className="mt-12 border-t border-subtle pt-8">
      <div className="mb-4 flex items-baseline justify-between">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.26em] text-muted">
          Further Reading · 延伸阅读
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {entries.map((item) => {
          const content = (
            <div
              onPointerMove={handleGlowPointerMove}
              className="glow-card group relative flex h-full flex-col justify-between overflow-hidden rounded-[18px] bg-card p-4 shadow-card transition-transform duration-300 hover:-translate-y-0.5"
            >
              <GlowBorder />
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted">
                  <span className="text-accent">{TYPE_LABEL[item.type]}</span>
                  <span>{formatDate(item.created_at)}</span>
                </div>
                <h4 className="mt-2 line-clamp-2 font-serif text-[16px] font-bold leading-snug text-ink group-hover:text-accent transition-colors">
                  {item.title}
                </h4>
                {item.excerpt && (
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
                    {item.excerpt}
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
                <span className="truncate font-mono">
                  {item.tags.slice(0, 2).map((t) => `#${t}`).join(" ")}
                </span>
                <ArrowUpRight
                  className="size-3.5 shrink-0 text-accent transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={1.7}
                />
              </div>
            </div>
          );

          if (onSelectEntry) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEntry(item)}
                className="block w-full text-left font-normal"
              >
                {content}
              </button>
            );
          }

          return (
            <Link key={item.id} href={`/entry/${item.slug}`} className="block">
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
