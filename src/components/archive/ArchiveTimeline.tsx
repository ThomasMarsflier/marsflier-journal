"use client";

import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Calendar, Compass, Feather } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { TYPE_LABEL } from "@/lib/mock-data";
import { EASE } from "@/lib/motion";
import type { Entry, EntryType } from "@/lib/types";
import { cn } from "@/lib/utils";

type ArchiveFilter = "all" | EntryType;

const FILTER_TABS: { key: ArchiveFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "essay", label: "随笔" },
  { key: "thought", label: "闪念" },
  { key: "photo", label: "影像" },
  { key: "media", label: "书影音" },
];

const MONTH_EN = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

export function ArchiveTimeline({
  entries,
  authorName,
}: {
  entries: Entry[];
  authorName: string;
}) {
  const [filter, setFilter] = useState<ArchiveFilter>("all");
  const [hoveredFilter, setHoveredFilter] = useState<ArchiveFilter | null>(null);

  const filtered = useMemo(
    () => (filter === "all" ? entries : entries.filter((e) => e.type === filter)),
    [entries, filter],
  );

  // 按年份 → 月份降序分组
  const yearGroups = useMemo(() => {
    const byYear = new Map<number, Map<number, Entry[]>>();
    for (const item of filtered) {
      const d = new Date(item.created_at);
      const y = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
      const m = Number.isNaN(d.getTime()) ? 0 : d.getMonth();
      if (!byYear.has(y)) byYear.set(y, new Map());
      const mMap = byYear.get(y)!;
      if (!mMap.has(m)) mMap.set(m, []);
      mMap.get(m)!.push(item);
    }

    return Array.from(byYear.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([year, mMap]) => ({
        year,
        count: Array.from(mMap.values()).reduce((sum, list) => sum + list.length, 0),
        months: Array.from(mMap.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([monthIdx, items]) => ({
            monthIdx,
            monthLabel: `${String(monthIdx + 1).padStart(2, "0")}月 · ${MONTH_EN[monthIdx] ?? ""}`,
            items,
          })),
      }));
  }, [filtered]);

  return (
    <div className="mx-auto min-h-dvh max-w-[960px] px-6 pb-28 pt-10 sm:px-10 sm:pt-14">
      {/* 顶栏导航 */}
      <nav className="mb-10 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] text-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.7} />
          <span>返回 Library</span>
        </Link>

        <Link
          href="/now"
          className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] text-muted hover:text-accent"
        >
          <Compass className="size-3.5 text-accent" strokeWidth={1.7} />
          <span>Now · 此时此刻</span>
        </Link>
      </nav>

      {/* 页面题头 */}
      <header className="mb-10 flex flex-col gap-5 border-b border-subtle pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
            Chronicle · {authorName} · {String(filtered.length).padStart(2, "0")} Entries
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-wide sm:text-4xl">
            时间轴归档<span className="text-accent">.</span>
          </h1>
          <p className="mt-2 text-[13.5px] leading-6 text-muted">
            沿着时间的纵轴，回望每一篇写下的随笔、定格的光影与路过的书影音。
          </p>
        </div>

        {/* 液态玻璃分类筛选 */}
        <div
          onMouseLeave={() => setHoveredFilter(null)}
          className="liquid-glass-surface flex flex-wrap items-center gap-1 self-start rounded-full p-1 text-[12px] sm:self-auto"
        >
          {FILTER_TABS.map((t) => {
            const lensOn = (hoveredFilter ?? filter) === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                onMouseEnter={() => setHoveredFilter(t.key)}
                onFocus={() => setHoveredFilter(t.key)}
                className={cn(
                  "font-display relative rounded-full px-3 py-1 font-bold tracking-[0.05em] transition-colors",
                  lensOn ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {lensOn && (
                  <motion.span
                    layoutId="archive-filter-liquid"
                    transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.65 }}
                    className="liquid-glass-lens pointer-events-none absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* 时间轴主体 */}
      {yearGroups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-subtle bg-card/60 px-6 py-20 text-center">
          <Feather className="size-7 text-accent/70" strokeWidth={1.5} />
          <p className="mt-4 font-serif text-lg font-semibold">该分类下暂无归档记录</p>
          <p className="mt-1.5 text-[13px] text-muted">
            在后台发布新内容后，它们会自动按年月陈列在这条时间轴上。
          </p>
        </div>
      ) : (
        <div className="space-y-14">
          {yearGroups.map((yg) => (
            <section key={yg.year} aria-label={`${yg.year} 年归档`}>
              {/* 年份大标 */}
              <div className="mb-6 flex items-baseline gap-3">
                <h2 className="font-mono text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  {yg.year}
                </h2>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                  <Calendar className="size-3" strokeWidth={1.7} />
                  {yg.count} Works
                </span>
              </div>

              {/* 垂直时间轴线 */}
              <div className="relative space-y-8 border-l border-subtle pl-6 sm:pl-8">
                {yg.months.map((mg) => (
                  <div key={`${yg.year}-${mg.monthIdx}`} className="relative">
                    {/* 月份节点圆点 */}
                    <span
                      aria-hidden
                      className="absolute -left-[29px] top-1.5 size-2.5 rounded-full border-2 border-canvas bg-accent shadow-[0_0_10px_rgba(216,197,168,0.65)] sm:-left-[37px]"
                    />

                    <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
                      {mg.monthLabel}
                    </p>

                    <div className="space-y-2.5">
                      {mg.items.map((item) => {
                        const d = new Date(item.created_at);
                        const dayStr = Number.isNaN(d.getTime())
                          ? "--"
                          : String(d.getDate()).padStart(2, "0");

                        return (
                          <motion.div
                            key={item.id}
                            initial={{ opacity: 0, y: 8 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.2 }}
                            transition={{ duration: 0.4, ease: EASE }}
                          >
                            <Link
                              href={`/entry/${item.slug}`}
                              onPointerMove={handleGlowPointerMove}
                              className="glow-card group relative flex items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-card px-4 py-3.5 shadow-card transition-transform duration-300 hover:-translate-y-0.5 sm:px-5"
                            >
                              <GlowBorder />
                              <div className="flex min-w-0 items-center gap-4">
                                <span className="w-8 shrink-0 font-mono text-[15px] font-semibold tabular-nums text-muted/80 group-hover:text-accent transition-colors">
                                  {dayStr}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[9.5px] text-accent">
                                      {TYPE_LABEL[item.type]}
                                    </span>
                                    <h3 className="truncate font-serif text-[16px] font-bold text-ink transition-colors group-hover:text-accent">
                                      {item.title}
                                    </h3>
                                  </div>
                                  {item.excerpt && (
                                    <p className="mt-1 line-clamp-1 text-[12.5px] text-muted">
                                      {item.excerpt}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                {item.cover_url && (
                                  <div className="hidden size-11 overflow-hidden rounded-[10px] border border-subtle sm:block">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={item.cover_url}
                                      alt=""
                                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                  </div>
                                )}
                                <ArrowUpRight
                                  className="size-4 text-muted transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                                  strokeWidth={1.6}
                                />
                              </div>
                            </Link>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
