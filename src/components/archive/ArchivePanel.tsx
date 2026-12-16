"use client";

import { resolveEntryCollection } from "@/lib/collections";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, Feather, Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { TYPE_LABEL } from "@/lib/mock-data";
import { EASE } from "@/lib/motion";
import type { Entry, EntryType } from "@/lib/types";
import { cn } from "@/lib/utils";

type ArchiveSubFilter = "all" | EntryType;

const FILTER_TABS: { key: ArchiveSubFilter; label: string }[] = [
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

/**
 * 画廊原生时间轴分面板（0ms 瞬切，点击条目直接在原地 3D 翻开阅读浮层）
 */
export function ArchivePanel({
  entries,
  onSelectEntry,
}: {
  entries: Entry[];
  onSelectEntry: (entry: Entry) => void;
}) {
  const [subFilter, setSubFilter] = useState<ArchiveSubFilter>("all");
  const [hoveredTab, setHoveredTab] = useState<ArchiveSubFilter | null>(null);

  const filtered = useMemo(
    () => (subFilter === "all" ? entries : entries.filter((e) => e.type === subFilter)),
    [entries, subFilter],
  );

  // 最近 20 周（140 天）燕麦色创作活跃热力图
  const heatmap = useMemo(() => {
    const counts = new Map<string, number>();
    let latestMs = 0;
    for (const item of entries) {
      const d = new Date(item.created_at);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getTime() > latestMs) latestMs = d.getTime();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    // 以最新文章日期或今天为锚点，向前推 20 周（避免 SSR/CSR 不一致）
    const anchor = latestMs > 0 ? new Date(latestMs) : new Date("2026-12-11T00:00:00Z");
    anchor.setHours(0, 0, 0, 0);
    const totalDays = 140;
    const days: { key: string; count: number }[] = [];
    let activeDays = 0;

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(anchor.getTime() - i * 86400_000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const c = counts.get(key) ?? 0;
      if (c > 0) activeDays += 1;
      days.push({ key, count: c });
    }

    return { days, activeDays };
  }, [entries]);

  const openRandomEntry = () => {
    if (entries.length === 0) return;
    const pick = entries[Math.floor(Math.random() * entries.length)];
    onSelectEntry(pick);
  };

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
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-8"
    >
      {/* 极简次级液态玻璃筛选栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          onMouseLeave={() => setHoveredTab(null)}
          className="liquid-glass-surface flex flex-wrap items-center gap-1 rounded-full p-1 text-[12px]"
        >
          {FILTER_TABS.map((t) => {
            const lensOn = (hoveredTab ?? subFilter) === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubFilter(t.key)}
                onMouseEnter={() => setHoveredTab(t.key)}
                onFocus={() => setHoveredTab(t.key)}
                className={cn(
                  "font-display relative rounded-full px-3 py-1 font-bold tracking-[0.05em] transition-colors",
                  lensOn ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {lensOn && (
                  <motion.span
                    layoutId="archive-panel-liquid"
                    transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.65 }}
                    className="liquid-glass-lens pointer-events-none absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={openRandomEntry}
              className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] text-ink hover:border-accent/50 hover:text-accent"
            >
              <Shuffle className="size-3.5 text-accent" strokeWidth={1.7} />
              <span>随机抽一张旧卡片</span>
            </button>
          )}
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.22em] text-muted sm:inline">
            {filtered.length} Entries
          </span>
        </div>
      </div>

      {/* 20 周燕麦色创作活跃热力图 */}
      <div
        onPointerMove={handleGlowPointerMove}
        className="glow-card relative overflow-hidden rounded-[22px] bg-card p-5 shadow-card"
      >
        <GlowBorder />
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">
              Creation Pulse · 近 20 周创作足迹
            </span>
          </div>
          <span className="font-mono text-[11px] text-accent">
            {heatmap.activeDays} 个活跃创作日 · 共 {entries.length} 篇作品
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="grid min-w-[520px] grid-flow-col grid-rows-7 gap-1.5">
            {heatmap.days.map((day) => {
              const level =
                day.count === 0 ? 0 : day.count === 1 ? 1 : day.count === 2 ? 2 : 3;
              const bgClass =
                level === 0
                  ? "bg-subtle/70"
                  : level === 1
                    ? "bg-accent/40"
                    : level === 2
                      ? "bg-accent/70"
                      : "bg-accent shadow-[0_0_8px_rgba(216,197,168,0.5)]";
              return (
                <div
                  key={day.key}
                  title={`${day.key} · ${day.count} 篇创作`}
                  className={cn("h-3.5 w-3.5 rounded-[4px] transition-colors", bgClass)}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* 时间轴卡片流 */}
      {yearGroups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-subtle bg-card/60 px-6 py-20 text-center">
          <Feather className="size-7 text-accent/70" strokeWidth={1.5} />
          <p className="mt-4 font-serif text-lg font-semibold">该分类下暂无归档记录</p>
          <p className="mt-1.5 text-[13px] text-muted">
            在后台发布新内容后，它们会自动按年月陈列在这里。
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {yearGroups.map((yg) => (
            <section key={yg.year} aria-label={`${yg.year} 年归档`}>
              <div className="mb-5 flex items-baseline gap-3">
                <h3 className="font-mono text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {yg.year}
                </h3>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                  <Calendar className="size-3" strokeWidth={1.7} />
                  {yg.count} Works
                </span>
              </div>

              <div className="relative space-y-7 border-l border-subtle pl-6 sm:pl-8">
                {yg.months.map((mg) => (
                  <div key={`${yg.year}-${mg.monthIdx}`} className="relative">
                    <span
                      aria-hidden
                      className="absolute -left-[29px] top-1.5 size-2.5 rounded-full border-2 border-canvas bg-accent shadow-[0_0_10px_rgba(216,197,168,0.65)] sm:-left-[37px]"
                    />

                    <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
                      {mg.monthLabel}
                    </p>

                    <div className="spotlight-list grid gap-3 md:grid-cols-2">
                      {mg.items.filter(e=>e.type==="photo" && resolveEntryCollection(e)!=="politics").slice(0,1).map(e=>e.type==="photo"&&(
                        <button key={"plate"+e.id} onClick={()=>onSelectEntry(e)} className="spotlight-item group relative overflow-hidden rounded-xl md:col-span-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img loading="lazy" alt={e.title} src={e.cover_url} className="print-reveal-img h-56 w-full object-cover md:h-72"/>
                          <div aria-hidden className="print-reveal-halftone pointer-events-none absolute inset-0" />
                          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-6 pt-16 text-left font-serif text-white">{e.location}　/　{e.created_at.slice(0,10)}</span>
                        </button>
                      ))}
                      {mg.items.map((item) => {
                        const d = new Date(item.created_at);
                        const dayStr = Number.isNaN(d.getTime())
                          ? "--"
                          : String(d.getDate()).padStart(2, "0");

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectEntry(item)}
                            onPointerMove={handleGlowPointerMove}
                            className="spotlight-item glow-card group relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-[20px] bg-card px-4 py-4 text-left font-normal shadow-card transition-transform duration-300 hover:-translate-y-0.5 sm:px-5"
                          >
                            <GlowBorder />
                            <div className="flex min-w-0 items-center gap-3.5">
                              <span className="w-7 shrink-0 font-mono text-[15px] font-semibold tabular-nums text-muted/80 transition-colors group-hover:text-accent">
                                {dayStr}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[9.5px] text-accent">
                                    {TYPE_LABEL[item.type]}
                                  </span>
                                  <h4 className="truncate font-serif text-[15.5px] font-bold text-ink transition-colors group-hover:text-accent">
                                    {item.title}
                                  </h4>
                                </div>
                                {item.excerpt && (
                                  <p className="mt-1 line-clamp-1 text-[12px] text-muted">
                                    {item.excerpt}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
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
                          </button>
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
    </motion.div>
  );
}
