"use client";

import { motion } from "framer-motion";
import { Image as ImageIcon, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { PosterExportModal } from "@/components/share/PosterExportModal";
import { EASE } from "@/lib/motion";
import type { Entry } from "@/lib/types";

interface QuoteCandidate {
  text: string;
  source: string;
  slug: string;
  date: string;
}

/**
 * 今日一签（Daily Serendipity）：
 * 每天按日期稳定抽取一句你历史随笔/闪念中的句子，支持一键换一签与导出日签海报
 */
export function DailyQuoteCard({
  entries,
  authorName,
}: {
  entries: Entry[];
  authorName: string;
}) {
  const candidates = useMemo<QuoteCandidate[]>(() => {
    const list: QuoteCandidate[] = [];
    for (const e of entries) {
      const q = (e.excerpt || e.title || "").trim();
      if (q.length >= 6) {
        list.push({
          text: q,
          source: e.title,
          slug: e.slug,
          date: e.created_at,
        });
      }
    }
    if (list.length === 0) {
      list.push({
        text: "把生活过成一篇不必迎合算法的随笔。",
        source: "Marsflier · 扉页",
        slug: "colophon",
        date: "2026-12-11T00:00:00+08:00",
      });
    }
    return list;
  }, [entries]);

  // 以“今天日期”作为初始种子，每天固定抽同一签，点击「换一签」再切换
  const initialIndex = useMemo(() => {
    const d = new Date();
    const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    return seed % candidates.length;
  }, [candidates.length]);

  const [offset, setOffset] = useState(0);
  const [posterOpen, setPosterOpen] = useState(false);

  const current = candidates[(initialIndex + offset) % candidates.length];

  return (
    <>
      <motion.article
        onPointerMove={handleGlowPointerMove}
        whileHover={{ y: -4 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="glow-card relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-card p-6 shadow-card"
      >
        <GlowBorder />

        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
          <span>Daily Slip · 今日一签</span>
          <button
            type="button"
            onClick={() => setOffset((n) => n + 1)}
            title="换一签"
            aria-label="换一签"
            className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2 py-0.5 text-[10px] text-muted hover:border-accent/50 hover:text-ink"
          >
            <RefreshCw className="size-2.5" strokeWidth={1.8} />
            <span>换一签</span>
          </button>
        </div>

        <blockquote className="my-5 font-serif text-[16.5px] font-semibold leading-8 text-ink">
          “{current.text}”
        </blockquote>

        <div className="flex items-center justify-between gap-2 border-t border-subtle pt-3">
          <span className="truncate font-mono text-[10.5px] text-muted">
            —— {current.source}
          </span>
          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 text-[10.5px] text-accent hover:bg-accent hover:text-[#171412]"
          >
            <ImageIcon className="size-3" strokeWidth={1.7} />
            <span>日签海报</span>
          </button>
        </div>
      </motion.article>

      <PosterExportModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        quote={current.text}
        title={current.source}
        author={authorName}
        category="今日一签"
        date={current.date}
        slug={current.slug}
      />
    </>
  );
}
