"use client";

import {
  Check,
  Disc3,
  ExternalLink,
  FolderPlus,
  Heart,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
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
  onTracksUpdated: (updater: (prev: GuestTrackRow[]) => GuestTrackRow[]) => void;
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
    note: row.note || `${row.author_name} · ${row.playlist_name}`,
    playlist_name: row.playlist_name,
    is_pinned: false,
    created_at: row.created_at,
  };
}

export function GuestMusicSubpanel({
  guestTracks,
  missingTable,
  onAdded,
  onRemoved,
  onTracksUpdated,
  onOpenReaderPass,
}: GuestMusicSubpanelProps) {
  const { user, isAdmin, displayName } = useReaderAuth();
  const globalMusic = useGlobalMusic();

  // 按访客隔离：默认查看自己的歌单（若已登录），也可点选查看任意其他访客的独立黑胶柜
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>("__me__");
  const [selectedPlaylist, setSelectedPlaylist] = useState<string>("__all__");
  const [customPlaylists, setCustomPlaylists] = useState<string[]>([]);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [renamingPlaylist, setRenamingPlaylist] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");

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

  // 所有拥有歌单的访客目录（每人独立）
  const owners = useMemo(() => {
    const map = new Map<string, { user_id: string; name: string; count: number }>();
    for (const t of guestTracks) {
      const existing = map.get(t.user_id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t.user_id, { user_id: t.user_id, name: t.author_name, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [guestTracks]);

  const effectiveOwnerId = useMemo(() => {
    if (selectedOwnerId === "__me__") {
      if (user) return user.id;
      return owners[0]?.user_id ?? "";
    }
    return selectedOwnerId;
  }, [selectedOwnerId, user, owners]);

  const isViewingOwn = Boolean(user && effectiveOwnerId === user.id);

  // 当前所选访客的全部歌曲
  const ownerTracks = useMemo(
    () => guestTracks.filter((t) => t.user_id === effectiveOwnerId),
    [guestTracks, effectiveOwnerId],
  );

  // 当前所选访客的所有自定义歌单名
  const ownerPlaylists = useMemo(() => {
    const set = new Set<string>();
    for (const t of ownerTracks) {
      set.add(t.playlist_name?.trim() || "我的黑胶");
    }
    if (isViewingOwn) {
      if (set.size === 0) set.add("我的黑胶");
      for (const name of customPlaylists) set.add(name);
    }
    return Array.from(set);
  }, [ownerTracks, isViewingOwn, customPlaylists]);

  const activeTargetPlaylist =
    selectedPlaylist !== "__all__" && ownerPlaylists.includes(selectedPlaylist)
      ? selectedPlaylist
      : ownerPlaylists[0] || "我的黑胶";

  const visibleTracks = useMemo(() => {
    if (selectedPlaylist === "__all__") return ownerTracks;
    return ownerTracks.filter((t) => (t.playlist_name?.trim() || "我的黑胶") === selectedPlaylist);
  }, [ownerTracks, selectedPlaylist]);

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPlaylistName.trim().slice(0, 32);
    if (!cleaned) return;
    setCustomPlaylists((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setSelectedPlaylist(cleaned);
    setNewPlaylistName("");
    setCreatingPlaylist(false);
    notify(`已创建歌单「${cleaned}」，现在搜歌将直接收藏进这里`);
  };

  const handleRenamePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextName = renameDraft.trim().slice(0, 32);
    if (!nextName || selectedPlaylist === "__all__" || nextName === selectedPlaylist) {
      setRenamingPlaylist(false);
      return;
    }
    const oldName = selectedPlaylist;
    const res = await fetch("/api/community/tracks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename", oldName, newName: nextName }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      notify(data.error || "重命名失败");
      return;
    }
    setCustomPlaylists((prev) => prev.map((p) => (p === oldName ? nextName : p)));
    onTracksUpdated((prev) =>
      prev.map((t) =>
        t.user_id === user?.id && (t.playlist_name || "我的黑胶") === oldName
          ? { ...t, playlist_name: nextName }
          : t,
      ),
    );
    setSelectedPlaylist(nextName);
    setRenamingPlaylist(false);
    notify(`歌单已重命名为「${nextName}」`);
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
          playlist_name: activeTargetPlaylist,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.track) {
        notify(data.error || "收藏失败");
        return;
      }
      onAdded(data.track as GuestTrackRow);
      setNote("");
      notify(`已收藏《${item.title}》到歌单「${activeTargetPlaylist}」`);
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
      notify("已移出歌单");
    }
  };

  const playlist = visibleTracks.map(toFavoriteTrack);
  const currentOwnerName = isViewingOwn
    ? displayName
    : owners.find((o) => o.user_id === effectiveOwnerId)?.name || "访客";

  return (
    <div className="space-y-5">
      {/* 第 1 排：按不同访客切换独立黑胶柜 */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          <UserRound className="size-3.5 text-accent" />
          <span>访客黑胶柜：</span>
        </span>

        {user && (
          <button
            type="button"
            onClick={() => {
              setSelectedOwnerId("__me__");
              setSelectedPlaylist("__all__");
            }}
            className={cn(
              "rounded-full border px-3.5 py-1 text-[12px] font-medium transition-colors",
              isViewingOwn
                ? "border-accent bg-accent/15 text-accent"
                : "border-subtle bg-card text-muted hover:text-ink",
            )}
          >
            我的歌单 ({guestTracks.filter((t) => t.user_id === user.id).length})
          </button>
        )}

        {owners
          .filter((o) => !user || o.user_id !== user.id)
          .map((o) => (
            <button
              key={o.user_id}
              type="button"
              onClick={() => {
                setSelectedOwnerId(o.user_id);
                setSelectedPlaylist("__all__");
              }}
              className={cn(
                "rounded-full border px-3.5 py-1 text-[12px] transition-colors",
                effectiveOwnerId === o.user_id
                  ? "border-accent bg-accent/15 font-medium text-accent"
                  : "border-subtle bg-card text-muted hover:text-ink",
              )}
            >
              {o.name} ({o.count})
            </button>
          ))}
      </div>

      {/* 第 2 排：当前访客的自定义多歌单切换 + 新建/重命名歌单 */}
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] border border-subtle bg-card/75 px-4 py-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          <ListMusic className="size-3.5 text-accent" />
          <span>{currentOwnerName} 的歌单：</span>
        </span>

        <button
          type="button"
          onClick={() => setSelectedPlaylist("__all__")}
          className={cn(
            "rounded-full px-3 py-1 text-[12px] transition-colors",
            selectedPlaylist === "__all__"
              ? "bg-ink font-medium text-canvas"
              : "bg-canvas text-muted hover:text-ink",
          )}
        >
          全部 ({ownerTracks.length})
        </button>

        {ownerPlaylists.map((pl) => {
          const count = ownerTracks.filter((t) => (t.playlist_name || "我的黑胶") === pl).length;
          return (
            <button
              key={pl}
              type="button"
              onClick={() => setSelectedPlaylist(pl)}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] transition-colors",
                selectedPlaylist === pl
                  ? "bg-ink font-medium text-canvas"
                  : "bg-canvas text-muted hover:text-ink",
              )}
            >
              {pl} ({count})
            </button>
          );
        })}

        {isViewingOwn && (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {selectedPlaylist !== "__all__" && !renamingPlaylist && (
              <button
                type="button"
                onClick={() => {
                  setRenameDraft(selectedPlaylist);
                  setRenamingPlaylist(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11.5px] text-muted hover:border-accent/45 hover:text-ink"
              >
                <Pencil className="size-3" />
                <span>重命名歌单</span>
              </button>
            )}

            {!creatingPlaylist ? (
              <button
                type="button"
                onClick={() => setCreatingPlaylist(true)}
                className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11.5px] font-medium text-accent hover:bg-accent hover:text-[#171412]"
              >
                <FolderPlus className="size-3" />
                <span>新建歌单</span>
              </button>
            ) : (
              <form onSubmit={handleCreatePlaylist} className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  maxLength={32}
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="输入新歌单名…"
                  className="w-32 rounded-full border border-accent bg-canvas px-3 py-1 text-[12px] text-ink focus:outline-none"
                />
                <button
                  type="submit"
                  className="grid size-7 place-items-center rounded-full bg-ink text-canvas hover:bg-accent hover:text-[#171412]"
                >
                  <Check className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingPlaylist(false)}
                  className="grid size-7 place-items-center rounded-full border border-subtle text-muted hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* 重命名歌单内联条 */}
      {renamingPlaylist && isViewingOwn && (
        <form
          onSubmit={handleRenamePlaylist}
          className="flex flex-wrap items-center gap-2 rounded-[16px] border border-accent/35 bg-accent/[0.06] px-4 py-2.5 text-[12.5px]"
        >
          <span className="text-muted">将歌单「{selectedPlaylist}」重命名为：</span>
          <input
            type="text"
            autoFocus
            maxLength={32}
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            className="rounded-full border border-subtle bg-canvas px-3 py-1 text-[12.5px] text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-ink px-3.5 py-1 text-[12px] text-canvas hover:bg-accent hover:text-[#171412]"
          >
            确认修改
          </button>
          <button
            type="button"
            onClick={() => setRenamingPlaylist(false)}
            className="rounded-full border border-subtle px-3 py-1 text-[12px] text-muted hover:text-ink"
          >
            取消
          </button>
        </form>
      )}

      {/* 访客 Apple Music 搜歌收藏盒（仅看自己歌单或未登录引导时显示） */}
      {(isViewingOwn || !user) && (
        <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
                GUEST VINYL · 专属私人黑胶歌单
              </p>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                {user
                  ? `搜索音乐并收藏进你的歌单「${activeTargetPlaylist}」`
                  : "登录你的访客账号，创建只属于你的自定义黑胶歌单"}
              </h3>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onOpenReaderPass}
                className="rounded-full bg-ink px-4 py-1.5 text-[12px] font-medium text-canvas hover:bg-accent hover:text-[#171412]"
              >
                登录后建歌单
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
              placeholder="听歌心情 / 备注（选填）"
              className="rounded-full border border-subtle bg-canvas px-4 py-2.5 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none sm:w-52"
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
                    <span>收进歌单</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {missingTable && (
        <div className="rounded-[18px] border border-amber-500/35 bg-amber-500/10 px-5 py-3.5 text-[13px] text-amber-700 dark:text-amber-300">
          访客黑胶数据表尚未在 Supabase 初始化，请运行建表 SQL 后刷新即可使用。
        </div>
      )}

      {/* 当前访客当前歌单的曲目列表 */}
      {visibleTracks.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-subtle bg-card/50 px-6 py-14 text-center">
          <Disc3 className="mx-auto size-8 text-muted/60" />
          <p className="mt-3 font-serif text-[16px] text-ink">
            {selectedPlaylist === "__all__"
              ? `${currentOwnerName} 还没有收藏唱片`
              : `歌单「${selectedPlaylist}」里还没有歌曲`}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            在上方搜索你喜欢的一首歌，即可收入当前歌单。
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTracks.map((row) => {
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
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] text-accent">
                      <Heart className="size-2.5 fill-accent/40" />
                      {row.playlist_name || "我的黑胶"}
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
                    <span className="font-mono uppercase tracking-[0.16em]">{row.author_name}</span>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleDelete(row.id);
                      }}
                      title="移出歌单"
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
