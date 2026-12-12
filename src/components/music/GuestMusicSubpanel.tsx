"use client";

import {
  Disc3,
  ExternalLink,
  Heart,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { GuestTrackRow } from "@/app/api/community/tracks/route";
import { useGlobalMusic } from "@/components/providers/GlobalMusicProvider";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AppleSearchTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover_url: string;
  audio_url: string;
  external_url: string;
}

interface GuestMusicSubpanelProps {
  guestTracks: GuestTrackRow[];
  missingTable?: boolean;
  onAdded: (track: GuestTrackRow) => void;
  onRemoved: (id: string) => void;
  onOpenReaderPass?: () => void;
}

function toFavoriteTrack(row: GuestTrackRow): FavoriteTrack {
  return {
    id: `guest-${row.id}`,
    title: row.title,
    artist: row.artist,
    album: row.album,
    cover_url: row.cover_url,
    audio_url: row.audio_url,
    external_url: row.external_url,
    note: row.note || `${row.author_name} 的访客黑胶收藏`,
    is_pinned: false,
    created_at: row.created_at,
  };
}

export function GuestMusicSubpanel({
  guestTracks,
  missingTable,
  onAdded,
  onRemoved,
  onOpenReaderPass,
}: GuestMusicSubpanelProps) {
  const { user, isAdmin } = useReaderAuth();
  const globalMusic = useGlobalMusic();

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<AppleSearchTrack[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/apple-music/search?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setResults(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      notify("搜索失败，请稍后重试");
    } finally {
      setSearching(false);
    }
  };

  const handleCollect = async (item: AppleSearchTrack) => {
    if (!user) {
      onOpenReaderPass?.();
      return;
    }
    setSavingId(item.id);
    try {
      const res = await fetch("/api/community/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          artist: item.artist,
          album: item.album,
          cover_url: item.cover_url,
          audio_url: item.audio_url,
          external_url: item.external_url,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.track) {
        notify(data.error || "收藏失败");
        return;
      }
      onAdded(data.track as GuestTrackRow);
      setNote("");
      notify(`已将《${item.title}》收进访客黑胶`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/community/tracks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      onRemoved(id);
      notify("已移出访客黑胶");
    }
  };

  const playlist = guestTracks.map(toFavoriteTrack);

  return (
    <div className="space-y-6">
      {/* 访客 Apple Music 搜歌收藏盒 */}
      <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
              GUEST VINYL · 访客黑胶柜
            </p>
            <h3 className="mt-1 font-serif text-lg font-bold text-ink">
              搜索并收藏你喜欢的音乐，与所有访客共享一张黑胶歌单
            </h3>
          </div>
          {!user && (
            <button
              type="button"
              onClick={onOpenReaderPass}
              className="rounded-full bg-ink px-4 py-1.5 text-[12px] font-medium text-canvas hover:bg-accent hover:text-[#171412]"
            >
              登录后收藏歌曲
            </button>
          )}
        </div>

        <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜歌名、歌手或专辑（支持 Apple Music 曲库试听）…"
              className="w-full rounded-full border border-subtle bg-canvas py-2.5 pl-10 pr-4 text-[13.5px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            placeholder="推荐理由 / 听歌心情（选填）"
            className="rounded-full border border-subtle bg-canvas px-4 py-2.5 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none sm:w-56"
          />
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas hover:bg-accent hover:text-[#171412] disabled:opacity-60"
          >
            {searching ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
            <span>搜歌</span>
          </button>
        </form>

        {results.length > 0 && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {results.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-[16px] border border-subtle bg-canvas/80 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {item.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.cover_url}
                      alt={item.title}
                      className="size-11 shrink-0 rounded-[10px] object-cover"
                    />
                  ) : (
                    <div className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-card text-muted">
                      <Music2 className="size-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-serif text-[13.5px] font-bold text-ink">{item.title}</p>
                    <p className="truncate text-[11.5px] text-muted">{item.artist}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={savingId === item.id}
                  onClick={() => {
                    void handleCollect(item);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/40 bg-accent/12 px-3 py-1.5 text-[11.5px] font-medium text-accent hover:bg-accent hover:text-[#171412]"
                >
                  {savingId === item.id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Plus className="size-3" />
                  )}
                  <span>收藏</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {missingTable && (
        <div className="rounded-[18px] border border-amber-500/35 bg-amber-500/10 px-5 py-3.5 text-[13px] text-amber-700 dark:text-amber-300">
          访客黑胶数据表尚未在 Supabase 初始化，请运行 `guest_tracks` 建表 SQL 后刷新即可使用。
        </div>
      )}

      {/* 访客黑胶列表 */}
      {guestTracks.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-subtle bg-card/50 px-6 py-14 text-center">
          <Disc3 className="mx-auto size-8 text-muted/60" />
          <p className="mt-3 font-serif text-[16px] text-ink">访客黑胶柜正等待第一张唱片</p>
          <p className="mt-1 text-[13px] text-muted">
            在上方搜索你最爱的一首歌，或从「馆主私藏」里一键收藏进来吧。
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guestTracks.map((row) => {
            const track = toFavoriteTrack(row);
            const active = globalMusic.activeTrack?.id === track.id;
            const playing = active && globalMusic.isPlaying;
            const canDelete = Boolean(user && (user.id === row.user_id || isAdmin));

            return (
              <div
                key={row.id}
                className={cn(
                  "group relative overflow-hidden rounded-[22px] border bg-card/90 p-4 shadow-card transition-all",
                  active ? "border-accent/55" : "border-subtle hover:border-accent/35",
                )}
              >
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!track.audio_url) return;
                      if (active) globalMusic.togglePlay();
                      else globalMusic.playTrack(track, playlist);
                    }}
                    className="relative size-16 shrink-0 overflow-hidden rounded-[14px] border border-subtle bg-canvas"
                  >
                    {row.cover_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={row.cover_url} alt={row.title} className="size-full object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-muted">
                        <Disc3 className="size-6" />
                      </div>
                    )}
                    {track.audio_url && (
                      <span className="absolute inset-0 grid place-items-center bg-black/35 text-white opacity-90 transition-opacity group-hover:opacity-100">
                        {playing ? <Pause className="size-5" /> : <Play className="size-5 fill-current" />}
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-accent">
                      <Heart className="size-2.5 fill-accent/40" />
                      {row.author_name} 收藏
                    </span>
                    <h4 className="mt-1 truncate font-serif text-[15.5px] font-bold text-ink">
                      {row.title}
                    </h4>
                    <p className="truncate text-[12px] text-muted">
                      {row.artist}
                      {row.album ? ` · ${row.album}` : ""}
                    </p>
                  </div>
                </div>

                {row.note && (
                  <p className="mt-3 line-clamp-2 border-l-2 border-accent/45 pl-2.5 text-[12.5px] leading-5 text-muted">
                    {row.note}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-subtle/80 pt-2.5 text-[11px] text-muted">
                  {row.external_url ? (
                    <a
                      href={row.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-accent"
                    >
                      <span>Apple Music</span>
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <span className="font-mono uppercase tracking-[0.16em]">GUEST VINYL</span>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleDelete(row.id);
                      }}
                      title="移出收藏"
                      className="inline-flex items-center gap-1 text-muted hover:text-red-500"
                    >
                      <Trash2 className="size-3" />
                      <span>移出</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-accent/40 bg-card/95 px-5 py-2 text-[13px] text-ink shadow-xl backdrop-blur-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
