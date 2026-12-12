"use client";

import { motion } from "framer-motion";
import { toPng } from "html-to-image";
import { BookOpen, Disc3, Download, Feather, Loader2, Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { formatWeReadDuration } from "@/components/bookshelf/BookCard";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { EASE } from "@/lib/motion";
import type { Entry, FavoriteTrack, Profile, WeReadOverview } from "@/lib/types";

/**
 * 私人年度报告杂志特刊（Year in Review）：
 * 自动汇总全年字数、作品构成、月度节律、微信读书时长与私藏唱片，支持一键导出高清长图
 */
export function AnnualReportPanel({
  profile,
  entries,
  tracks,
  weread,
}: {
  profile: Profile;
  entries: Entry[];
  tracks: FavoriteTrack[];
  weread: WeReadOverview;
}) {
  const { isAdmin } = useReaderAuth();
  const posterRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const summary = useMemo(() => {
    const year = new Date().getFullYear();
    let totalChars = 0;
    const byType = { essay: 0, thought: 0, photo: 0, media: 0 };
    const monthCounts = Array.from({ length: 12 }, () => 0);
    const tagCounts = new Map<string, number>();

    for (const e of entries) {
      byType[e.type] += 1;
      const plain = `${e.title} ${e.excerpt} ${e.content}`.replace(/\s+/g, "");
      totalChars += plain.length;

      const d = new Date(e.created_at);
      if (!Number.isNaN(d.getTime())) {
        monthCounts[d.getMonth()] += 1;
      }

      for (const t of e.tags) {
        const k = t.trim();
        if (k) tagCounts.set(k, (tagCounts.get(k) ?? 0) + 1);
      }
    }

    const topTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    const maxMonth = Math.max(1, ...monthCounts);

    return { year, totalChars, byType, monthCounts, maxMonth, topTags };
  }, [entries]);

  const handleExportPoster = async () => {
    if (!posterRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const a = document.createElement("a");
      a.download = `marsflier-${summary.year}-annual-review.png`;
      a.href = dataUrl;
      a.click();
    } catch {
      /* ignore */
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="space-y-5"
    >
      {/* 顶部导出工具行 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
          Special Issue · {summary.year} Annual Chronicle
        </span>
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportPoster()}
          className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] text-ink hover:border-accent/50 hover:text-accent disabled:opacity-50"
        >
          {exporting ? (
            <Loader2 className="size-3.5 animate-spin text-accent" />
          ) : (
            <Download className="size-3.5 text-accent" strokeWidth={1.7} />
          )}
          <span>{exporting ? "正在渲染高清长图…" : "导出年度报告长图"}</span>
        </button>
      </div>

      {/* 可导出年度特刊主体 */}
      <div
        ref={posterRef}
        className="space-y-4 rounded-[28px] border border-subtle bg-canvas p-5 sm:p-8"
      >
        {/* 特刊封面头 */}
        <div
          onPointerMove={handleGlowPointerMove}
          className="glow-card relative overflow-hidden rounded-[22px] bg-[#1C1917] p-7 text-[#F6F4EF] shadow-card dark:bg-[#121218]"
        >
          <GlowBorder variant="inverted" />
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.28em] text-[#D8C5A8]">
            <span>{profile.name} · Year in Review</span>
            <span>No.{summary.year}</span>
          </div>
          <h3 className="mt-4 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
            这一年，我留下的文字、光影与旋律<span className="text-[#D8C5A8]">.</span>
          </h3>
          <p className="mt-2.5 max-w-2xl text-[13.5px] leading-7 text-white/70">
            {profile.slogan}
          </p>
        </div>

        {/* 四大核心指标卡 */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Feather,
              label: "累计写下字数",
              value: summary.totalChars.toLocaleString(),
              sub: `共 ${entries.length} 篇已发布作品`,
            },
            {
              icon: BookOpen,
              label: "微信读书藏书",
              value: `${weread.shelf.totalPublic} 册`,
              sub: `已读完 ${weread.shelf.finishedCount} 册`,
            },
            {
              icon: Sparkles,
              label: "本月阅读时长",
              value: isAdmin ? formatWeReadDuration(weread.stats.totalReadTimeSeconds) : "仅馆主可见",
              sub: isAdmin ? `活跃阅读 ${weread.stats.readDays} 天` : "阅读时长隐私保护",
            },
            {
              icon: Disc3,
              label: "私藏黑胶唱片",
              value: `${tracks.length} 首`,
              sub: tracks[0] ? `最近：${tracks[0].title}` : "私人听歌室",
            },
          ].map(({ icon: Icon, label, value, sub }) => (
            <div
              key={label}
              onPointerMove={handleGlowPointerMove}
              className="glow-card relative overflow-hidden rounded-[20px] bg-card p-5 shadow-card"
            >
              <GlowBorder />
              <div className="flex items-center justify-between text-accent">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                  {label}
                </span>
                <Icon className="size-4" strokeWidth={1.6} />
              </div>
              <p className="mt-3 font-serif text-2xl font-bold text-ink">{value}</p>
              <p className="mt-1 truncate text-[12px] text-muted">{sub}</p>
            </div>
          ))}
        </div>

        {/* 月度创作节律 + 年度关键词 */}
        <div className="grid gap-3.5 lg:grid-cols-12">
          <div
            onPointerMove={handleGlowPointerMove}
            className="glow-card relative overflow-hidden rounded-[20px] bg-card p-6 shadow-card lg:col-span-7"
          >
            <GlowBorder />
            <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">
              Monthly Rhythm · 月度创作分布
            </p>
            <div className="mt-6 grid h-36 grid-cols-12 items-end gap-2">
              {summary.monthCounts.map((count, mIdx) => {
                const hPct = Math.max(8, Math.round((count / summary.maxMonth) * 100));
                return (
                  <div key={mIdx} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <div
                      title={`${mIdx + 1} 月 · ${count} 篇`}
                      className="w-full rounded-t-[6px] bg-accent/80 transition-all"
                      style={{ height: `${hPct}%`, opacity: count > 0 ? 1 : 0.2 }}
                    />
                    <span className="font-mono text-[9.5px] text-muted">{mIdx + 1}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            onPointerMove={handleGlowPointerMove}
            className="glow-card relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-card p-6 shadow-card lg:col-span-5"
          >
            <GlowBorder />
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">
                Keywords · 年度高频标签
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {summary.topTags.length > 0 ? (
                  summary.topTags.map(([tag, cnt]) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 font-mono text-[11.5px] text-accent"
                    >
                      <span>#{tag}</span>
                      <span className="opacity-65">{cnt}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-[13px] text-muted">写下更多带标签的随笔即可生成词云</span>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-subtle pt-3 font-mono text-[10.5px] text-muted">
              随笔 {summary.byType.essay} · 闪念 {summary.byType.thought} · 影像{" "}
              {summary.byType.photo} · 书影音 {summary.byType.media}
            </div>
          </div>
        </div>

        {/* 底部封底落款 */}
        <div className="pt-2 text-center font-mono text-[10.5px] uppercase tracking-[0.3em] text-muted">
          {profile.name} · Digital Garden · {summary.year}
        </div>
      </div>
    </motion.div>
  );
}
