"use client";

import {
  Check,
  ExternalLink,
  Heart,
  Loader2,
  Music2,
  Pause,
  Play,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveTrackAction } from "@/app/admin/actions";
import type { AppleMusicTrackResult } from "@/app/api/apple-music/search/route";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AppleMusicSearchBoxProps {
  existingTracks: FavoriteTrack[];
  onCollected: (track: FavoriteTrack) => void;
  /** 后台模式可选：将搜索结果一键填入表单，便于补充个人听歌笔记 */
  onFillForm?: (item: AppleMusicTrackResult) => void;
  compact?: boolean;
}

const REGIONS = [
  { code: "cn", label: "国区" },
  { code: "us", label: "美区" },
  { code: "jp", label: "日区" },
] as const;

export function AppleMusicSearchBox({
  existingTracks,
  onCollected,
  onFillForm,
  compact = false,
}: AppleMusicSearchBoxProps) {
  const previewAudioRef = useRef<HTMLAudioElement>(null);

  const [query, setQuery] = useState("");
  const [country, setCountry] = useState<(typeof REGIONS)[number]["code"]>("cn");
  const [results, setResults] = useState<AppleMusicTrackResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  const [previewId, setPreviewId] = useState<number | null>(null);
  const [collectingId, setCollectingId] = useState<number | null>(null);
  const [justCollectedIds, setJustCollectedIds] = useState<Set<number>>(new Set());

  const stopPreview = () => {
    const audio = previewAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPreviewId(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  const runSearch = async (targetQuery = query, targetCountry = country) => {
    const trimmed = targetQuery.trim();
    if (!trimmed) return;
    stopPreview();
    setSearching(true);
    setErrorMsg(null);
    setNeedLogin(false);

    try {
      const res = await fetch(
        `/api/apple-music/search?q=${encodeURIComponent(trimmed)}&country=${targetCountry}`,
      );
      const data = (await res.json()) as {
        results?: AppleMusicTrackResult[];
        error?: string;
      };
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Apple Music 搜索失败，请稍后重试。");
        setResults([]);
      } else {
        setResults(data.results ?? []);
      }
      setHasSearched(true);
    } catch {
      setErrorMsg("网络异常，无法连接 Apple Music 搜索服务。");
      setResults([]);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const togglePreview = (item: AppleMusicTrackResult) => {
    if (!item.previewUrl) return;
    const audio = previewAudioRef.current;
    if (!audio) return;

    if (previewId === item.trackId) {
      stopPreview();
      return;
    }

    audio.src = item.previewUrl;
    audio
      .play()
      .then(() => setPreviewId(item.trackId))
      .catch(() => setPreviewId(null));
  };

  const isAlreadyCollected = (item: AppleMusicTrackResult) => {
    if (justCollectedIds.has(item.trackId)) return true;
    return existingTracks.some(
      (t) =>
        (item.appleMusicUrl && t.external_url === item.appleMusicUrl) ||
        (t.title.toLowerCase() === item.title.toLowerCase() &&
          t.artist.toLowerCase() === item.artist.toLowerCase()),
    );
  };

  const handleCollect = async (item: AppleMusicTrackResult) => {
    if (isAlreadyCollected(item)) return;
    setCollectingId(item.trackId);
    setErrorMsg(null);
    setNeedLogin(false);

    const res = await saveTrackAction({
      title: item.title,
      artist: item.artist,
      album: item.album,
      cover_url: item.coverUrl,
      audio_url: item.previewUrl ?? "",
      external_url: item.appleMusicUrl,
      mood: item.genre || "Apple Music",
      note: "",
      is_pinned: false,
    });

    setCollectingId(null);

    if (res.error) {
      if (res.error.includes("登录") || res.error.includes("授权")) {
        setNeedLogin(true);
      } else {
        setErrorMsg(`收藏失败：${res.error}`);
      }
      return;
    }

    if (res.data) {
      setJustCollectedIds((prev) => new Set(prev).add(item.trackId));
      onCollected(res.data);
    }
  };

  return (
    <div
      className={cn(
        "rounded-[24px] border border-subtle bg-card shadow-card",
        compact ? "p-4 sm:p-5" : "p-5 sm:p-6",
      )}
    >
      <audio ref={previewAudioRef} onEnded={() => setPreviewId(null)} />

      {/* 顶部标题 + 区域切换 */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-full bg-accent/15 text-accent">
            <Music2 className="size-3.5" strokeWidth={1.8} />
          </span>
          <div>
            <p className="font-display text-[13.5px] font-bold tracking-[0.04em] text-ink">
              Apple Music 搜歌收藏
            </p>
            <p className="font-mono text-[10px] tracking-[0.12em] text-muted">
              自动同步高清专辑封面、30s 官方试听与 Apple Music 链接
            </p>
          </div>
        </div>

        <div className="liquid-glass-surface flex items-center gap-0.5 rounded-full p-0.5">
          {REGIONS.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => {
                setCountry(r.code);
                if (query.trim()) void runSearch(query, r.code);
              }}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] transition-colors",
                country === r.code
                  ? "bg-accent text-[#171412]"
                  : "text-muted hover:text-ink",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 搜索输入框 */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            strokeWidth={1.7}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索歌名、歌手或专辑（例如：周杰伦 / 坂本龙一 / Frank Ocean）…"
            className="w-full rounded-full border border-subtle bg-canvas py-2.5 pl-10 pr-9 text-[13.5px] text-ink placeholder:text-muted/65 focus:border-accent/60 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => {
                setQuery("");
                setResults([]);
                setHasSearched(false);
                setErrorMsg(null);
                stopPreview();
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={searching || !query.trim()}
          className="liquid-glass-btn inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[13px] text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
        >
          {searching ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Search className="size-3.5" strokeWidth={1.8} />
          )}
          <span>搜索</span>
        </button>
      </form>

      {/* 登录提示 / 错误提示 */}
      {needLogin && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-[12.5px] text-ink">
          <span>收藏歌曲到私藏唱片架需要管理员登录态。</span>
          <Link
            href="/login?redirect=%2Fadmin%2Fmusic"
            className="font-display rounded-full bg-accent px-3 py-1 text-[11.5px] font-bold text-[#171412] hover:opacity-90"
          >
            前往登录 →
          </Link>
        </div>
      )}

      {errorMsg && (
        <p className="mt-3 rounded-[12px] border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-[12.5px] text-red-400">
          {errorMsg}
        </p>
      )}

      {/* 搜索结果网格 */}
      {results.length > 0 && (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => {
            const collected = isAlreadyCollected(item);
            const isPreviewing = previewId === item.trackId;
            const isSaving = collectingId === item.trackId;

            return (
              <div
                key={item.trackId}
                className="group flex items-center gap-3 rounded-[16px] border border-subtle bg-canvas/75 p-2.5 transition-colors hover:border-accent/40"
              >
                {/* 封面 + 30s 官方试听 */}
                <button
                  type="button"
                  disabled={!item.previewUrl}
                  onClick={() => togglePreview(item)}
                  title={item.previewUrl ? "试听 30 秒官方片段" : "该曲目暂无试听片段"}
                  className="relative size-14 shrink-0 overflow-hidden rounded-[11px] bg-card"
                >
                  {item.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-muted">
                      <Music2 className="size-5" />
                    </span>
                  )}
                  {item.previewUrl && (
                    <span
                      className={cn(
                        "absolute inset-0 grid place-items-center bg-black/45 text-white transition-opacity",
                        isPreviewing ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                    >
                      {isPreviewing ? (
                        <Pause className="size-4" strokeWidth={2} />
                      ) : (
                        <Play className="size-4 translate-x-[1px]" strokeWidth={2} />
                      )}
                    </span>
                  )}
                </button>

                {/* 歌曲信息 */}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-[13.5px] font-bold text-ink">
                    {item.title}
                  </p>
                  <p className="truncate text-[11.5px] text-muted">
                    {item.artist}
                    {item.album ? ` · ${item.album}` : ""}
                  </p>

                  {/* 操作行 */}
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={collected || isSaving}
                      onClick={() => void handleCollect(item)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] transition-colors",
                        collected
                          ? "bg-accent/20 text-accent"
                          : "bg-ink text-canvas hover:bg-accent hover:text-[#171412]",
                      )}
                    >
                      {isSaving ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : collected ? (
                        <Check className="size-3" strokeWidth={2.2} />
                      ) : (
                        <Heart className="size-3" strokeWidth={1.8} />
                      )}
                      <span>{collected ? "已收藏" : "收藏"}</span>
                    </button>

                    {onFillForm && (
                      <button
                        type="button"
                        onClick={() => onFillForm(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-subtle bg-card px-2 py-0.5 text-[10.5px] text-muted hover:border-accent/50 hover:text-ink"
                      >
                        <Sparkles className="size-2.5" />
                        <span>填表单</span>
                      </button>
                    )}

                    {item.appleMusicUrl && (
                      <a
                        href={item.appleMusicUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="在 Apple Music 打开"
                        className="ml-auto text-muted hover:text-accent"
                      >
                        <ExternalLink className="size-3" strokeWidth={1.6} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasSearched && !searching && results.length === 0 && !errorMsg && (
        <p className="mt-4 text-center text-[12.5px] text-muted">
          在 Apple Music 未找到相关曲目，可以试试切换右上角「美区 / 日区」或更换关键词。
        </p>
      )}
    </div>
  );
}
