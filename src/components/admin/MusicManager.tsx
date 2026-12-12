"use client";

import {
  Disc3,
  ExternalLink,
  Loader2,
  Music2,
  Pin,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";
import {
  deleteTrackAction,
  saveTrackAction,
  toggleTrackPinAction,
} from "@/app/admin/actions";
import type { AppleMusicTrackResult } from "@/app/api/apple-music/search/route";
import { AppleMusicSearchBox } from "@/components/music/AppleMusicSearchBox";
import { uploadAudioToMediaBucket, uploadToMediaBucket } from "@/lib/supabase/storage";
import type { FavoriteTrack } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MusicManager({ initialTracks }: { initialTracks: FavoriteTrack[] }) {
  const coverRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);

  const [tracks, setTracks] = useState<FavoriteTrack[]>(initialTracks);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [mood, setMood] = useState("");
  const [note, setNote] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [isPinned, setIsPinned] = useState(false);

  const [uploading, setUploading] = useState<"cover" | "audio" | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const flash = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 2800);
  };

  const resetForm = () => {
    setEditingId(undefined);
    setTitle("");
    setArtist("");
    setAlbum("");
    setMood("");
    setNote("");
    setCoverUrl("");
    setAudioUrl("");
    setExternalUrl("");
    setIsPinned(false);
  };

  const startEdit = (t: FavoriteTrack) => {
    setEditingId(t.id);
    setTitle(t.title);
    setArtist(t.artist);
    setAlbum(t.album ?? "");
    setMood(t.mood ?? "");
    setNote(t.note ?? "");
    setCoverUrl(t.cover_url ?? "");
    setAudioUrl(t.audio_url ?? "");
    setExternalUrl(t.external_url ?? "");
    setIsPinned(t.is_pinned);
  };

  const fillFromAppleMusic = (item: AppleMusicTrackResult) => {
    setEditingId(undefined);
    setTitle(item.title);
    setArtist(item.artist);
    setAlbum(item.album);
    setMood(item.genre || "Apple Music");
    setCoverUrl(item.coverUrl);
    setAudioUrl(item.previewUrl ?? "");
    setExternalUrl(item.appleMusicUrl);
    flash("ok", `已将《${item.title}》填入表单，可补充听歌笔记后保存`);
  };

  const handleUploadCover = async (file: File) => {
    setUploading("cover");
    const res = await uploadToMediaBucket(file, "covers");
    setUploading(null);
    if (res.error) return flash("err", res.error);
    if (res.url) {
      setCoverUrl(res.url);
      flash("ok", "专辑封面已上传");
    }
  };

  const handleUploadAudio = async (file: File) => {
    setUploading("audio");
    const res = await uploadAudioToMediaBucket(file);
    setUploading(null);
    if (res.error) return flash("err", res.error);
    if (res.url) {
      setAudioUrl(res.url);
      flash("ok", "音频已上传，前台将支持黑胶直放");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveTrackAction({
        id: editingId,
        title,
        artist,
        album,
        mood,
        note,
        cover_url: coverUrl,
        audio_url: audioUrl,
        external_url: externalUrl,
        is_pinned: isPinned,
      });

      if (res.error) {
        flash("err", `保存失败：${res.error}`);
        return;
      }

      if (res.data) {
        const saved = res.data;
        setTracks((prev) => {
          const next = editingId
            ? prev.map((t) => (t.id === saved.id ? saved : t))
            : [saved, ...prev];
          return next.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
        });
        flash("ok", editingId ? "曲目已更新并同步前台" : "已加入私藏唱片架");
        resetForm();
      }
    });
  };

  const handleTogglePin = (t: FavoriteTrack) => {
    const next = !t.is_pinned;
    startTransition(async () => {
      const res = await toggleTrackPinAction(t.id, next);
      if (res.error) return flash("err", res.error);
      setTracks((prev) =>
        prev
          .map((item) => (item.id === t.id ? { ...item, is_pinned: next } : item))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned)),
      );
      flash("ok", next ? "已置顶为默认唱片" : "已取消置顶");
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteTrackAction(id);
      if (res.error) return flash("err", res.error);
      setTracks((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
      flash("ok", "已移出唱片架");
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
          Vinyl Shelf · {tracks.length} Tracks
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-wide">
          私藏音乐管理<span className="text-accent">.</span>
        </h1>
      </div>

      {/* Apple Music 搜歌一键收藏 / 填表单 */}
      <AppleMusicSearchBox
        existingTracks={tracks}
        onCollected={(saved) => {
          setTracks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
          flash("ok", `已从 Apple Music 收藏《${saved.title}》`);
        }}
        onFillForm={fillFromAppleMusic}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左栏：添加 / 编辑表单 */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[22px] border border-subtle bg-card p-6 shadow-card lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold">
              {editingId ? "编辑曲目" : "添加喜欢的歌"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="font-mono text-[11px] text-muted hover:text-accent"
              >
                取消编辑
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                歌名 *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：Blue in Green"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                歌手 / 音乐人 *
              </label>
              <input
                type="text"
                required
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="例如：Miles Davis"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                专辑名
              </label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder="Kind of Blue"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                氛围标签
              </label>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="深夜写作 / 雨天 / 爵士"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
              一句话听感 / 推荐语
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="为什么喜欢这首歌，适合在什么时刻听…"
              className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] leading-6 focus:border-accent/50 focus:outline-none"
            />
          </div>

          {/* 专辑封面 */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                专辑封面图
              </label>
              <input
                ref={coverRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadCover(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploading === "cover"}
                onClick={() => coverRef.current?.click()}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
              >
                {uploading === "cover" ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Upload className="size-3" />
                )}
                <span>上传封面</span>
              </button>
            </div>
            <input
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://... 或点击右上角上传"
              className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[12px] focus:border-accent/50 focus:outline-none"
            />
          </div>

          {/* 在线试听音频 */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                音频直链（可选 · 填了可黑胶直接播放）
              </label>
              <input
                ref={audioRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadAudio(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploading === "audio"}
                onClick={() => audioRef.current?.click()}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
              >
                {uploading === "audio" ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Upload className="size-3" />
                )}
                <span>上传 MP3</span>
              </button>
            </div>
            <input
              type="url"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              placeholder="上传 MP3 / M4A 或粘贴音频直链"
              className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[12px] focus:border-accent/50 focus:outline-none"
            />
          </div>

          {/* 外部平台链接 */}
          <div>
            <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
              外部平台链接（网易云 / Spotify / Apple Music）
            </label>
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://music.163.com/... 或 https://open.spotify.com/..."
              className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[12px] focus:border-accent/50 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 pt-1 text-[13px] text-muted">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>设为置顶（默认放在黑胶唱机第一首）</span>
          </label>

          <button
            type="submit"
            disabled={isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" strokeWidth={1.8} />
            )}
            <span>{editingId ? "保存修改" : "加入私藏音乐"}</span>
          </button>
        </form>

        {/* 右栏：曲目列表 */}
        <section className="overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card lg:col-span-7">
          <div className="border-b border-subtle px-6 py-4">
            <h2 className="font-serif text-lg font-semibold">已收录曲目</h2>
          </div>

          {tracks.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <Disc3 className="size-8 text-muted/40" strokeWidth={1.4} />
              <p className="mt-4 font-serif text-base">唱片架还是空的</p>
              <p className="mt-1 text-xs text-muted">在左侧添加你喜欢的第一首歌吧。</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {tracks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-canvas/50"
                >
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <div className="size-12 shrink-0 overflow-hidden rounded-[10px] border border-subtle bg-canvas">
                      {t.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={t.cover_url} alt={t.title} className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-muted">
                          <Music2 className="size-4" strokeWidth={1.5} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {t.is_pinned && (
                          <span className="rounded-full bg-accent/12 px-2 py-0.5 font-mono text-[10px] text-accent">
                            置顶
                          </span>
                        )}
                        <span className="truncate font-serif text-[15px] font-semibold text-ink">
                          {t.title}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12.5px] text-muted">
                        {t.artist}
                        {t.mood ? ` · ${t.mood}` : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {t.external_url && (
                      <a
                        href={t.external_url}
                        target="_blank"
                        rel="noreferrer"
                        className="grid size-8 place-items-center rounded-full border border-subtle bg-canvas text-muted hover:text-ink"
                      >
                        <ExternalLink className="size-3.5" strokeWidth={1.6} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleTogglePin(t)}
                      title={t.is_pinned ? "取消置顶" : "置顶"}
                      className={cn(
                        "grid size-8 place-items-center rounded-full border border-subtle bg-canvas transition-colors",
                        t.is_pinned ? "border-accent/40 text-accent" : "text-muted hover:text-ink",
                      )}
                    >
                      <Pin className="size-3.5" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      title="删除"
                      className="grid size-8 place-items-center rounded-full border border-subtle bg-canvas text-muted hover:border-red-500/40 hover:text-red-500"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className={cn(
            "fixed bottom-6 right-6 z-50 rounded-full px-5 py-2.5 text-[13px] shadow-xl",
            toast.kind === "ok" ? "bg-ink text-canvas" : "bg-red-600 text-white",
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
