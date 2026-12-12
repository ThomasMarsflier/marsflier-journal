"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  Images,
  Loader2,
  MapPin,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveEntryAction } from "@/app/admin/actions";
import { compressForGalleryCard, compressForLightbox } from "@/lib/image-compress";
import { EASE } from "@/lib/motion";
import { uploadToMediaBucket } from "@/lib/supabase/storage";
import type { AspectRatio, DbEntry, EntryStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface QueuedPhoto {
  localId: string;
  file: File;
  previewUrl: string;
  title: string;
  status: "ready" | "uploading" | "done" | "error";
  error?: string;
}

interface PhotoBatchImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (created: DbEntry[]) => void;
}

const ASPECT_OPTIONS: AspectRatio[] = ["3:4", "4:3", "1:1", "2:3", "3:2", "16:9", "9:16"];

function filenameToTitle(name: string): string {
  return name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim() || "未命名摄影";
}

function buildPhotoSlug(title: string, idx: number): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `frame-${ascii || "shot"}-${stamp}-${idx}-${rand}`;
}

export function PhotoBatchImportModal({
  open,
  onClose,
  onImported,
}: PhotoBatchImportModalProps) {
  const [items, setItems] = useState<QueuedPhoto[]>([]);
  const [location, setLocation] = useState("");
  const [camera, setCamera] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("3:4");
  const [tagsText, setTagsText] = useState("摄影");
  const [publishStatus, setPublishStatus] = useState<EntryStatus>("published");
  const [importing, setImporting] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 释放 ObjectURL 防止内存泄漏
  useEffect(() => {
    return () => {
      for (const it of items) {
        URL.revokeObjectURL(it.previewUrl);
      }
    };
  }, [items]);

  const appendFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter(
      (f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|heic|heif)$/i.test(f.name),
    );
    if (incoming.length === 0) return;

    const next: QueuedPhoto[] = incoming.map((file, i) => ({
      localId: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      title: filenameToTitle(file.name),
      status: "ready",
    }));
    setItems((prev) => [...prev, ...next]);
  };

  const removeItem = (localId: string) => {
    setItems((prev) => {
      const target = prev.find((x) => x.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.localId !== localId);
    });
  };

  const updateTitle = (localId: string, title: string) => {
    setItems((prev) => prev.map((x) => (x.localId === localId ? { ...x, title } : x)));
  };

  const handleStartImport = async () => {
    const pending = items.filter((x) => x.status === "ready" || x.status === "error");
    if (pending.length === 0 || importing) return;

    setImporting(true);
    const parsedTags = tagsText
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const createdEntries: DbEntry[] = [];

    for (let i = 0; i < pending.length; i += 1) {
      const current = pending[i];
      setProgressText(`正在生成缩略图并上传 (${i + 1} / ${pending.length})：${current.title}`);
      setItems((prev) =>
        prev.map((x) =>
          x.localId === current.localId ? { ...x, status: "uploading", error: undefined } : x,
        ),
      );

      // 同时生成画廊轻量化缩略图（~120KB，秒开）与点击展开的高清大图（<3.5MB，不超边缘代理上限）
      const [thumbFile, hdFile] = await Promise.all([
        compressForGalleryCard(current.file, current.file.name),
        compressForLightbox(current.file, current.file.name),
      ]);

      const [thumbRes, hdRes] = await Promise.all([
        uploadToMediaBucket(thumbFile, "covers"),
        uploadToMediaBucket(hdFile, "inline"),
      ]);

      const thumbUrl = thumbRes.url || hdRes.url;
      const hdUrl = hdRes.url || thumbRes.url;

      if (!thumbUrl || !hdUrl) {
        setItems((prev) =>
          prev.map((x) =>
            x.localId === current.localId
              ? { ...x, status: "error", error: thumbRes.error || hdRes.error || "上传失败" }
              : x,
          ),
        );
        continue;
      }

      const cleanTitle = current.title.trim() || "未命名摄影";
      const slug = buildPhotoSlug(cleanTitle, i);
      const saveRes = await saveEntryAction({
        slug,
        card_type: "photo",
        title: cleanTitle,
        excerpt: location.trim()
          ? `${location.trim()}${camera.trim() ? ` · ${camera.trim()}` : ""}`
          : camera.trim() || "FRAMES 摄影存档",
        content_md: `![${cleanTitle}](${hdUrl})\n\n${location.trim() ? `拍摄于 ${location.trim()}。` : ""}`,
        cover_url: thumbUrl,
        cover_template: "editorial-classic",
        aspect_ratio: aspectRatio,
        tags: parsedTags,
        status: publishStatus,
        is_pinned: false,
        meta: {
          collection: "photo",
          original_url: hdUrl,
          compressed_thumb: true,
          ...(location.trim() ? { location: location.trim() } : {}),
          ...(camera.trim() ? { camera: camera.trim() } : {}),
        },
      });

      if (saveRes.error || !saveRes.data) {
        setItems((prev) =>
          prev.map((x) =>
            x.localId === current.localId
              ? { ...x, status: "error", error: saveRes.error || "入库失败" }
              : x,
          ),
        );
        continue;
      }

      createdEntries.push(saveRes.data);
      setItems((prev) =>
        prev.map((x) => (x.localId === current.localId ? { ...x, status: "done" } : x)),
      );
    }

    setImporting(false);
    setProgressText("");
    if (createdEntries.length > 0) {
      onImported(createdEntries);
      // 全部成功时自动清理并关闭
      if (createdEntries.length === pending.length) {
        setItems([]);
        onClose();
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="FRAMES 照片批量导入"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!importing) onClose();
            }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.24, ease: EASE }}
            data-lenis-prevent
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-[24px] border border-subtle bg-card shadow-2xl"
          >
            {/* 顶栏 */}
            <header className="flex items-center justify-between border-b border-subtle px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-full border border-accent/40 bg-accent/12 text-accent">
                  <Images className="size-4" />
                </span>
                <div>
                  <h2 className="font-serif text-lg font-bold text-ink">
                    FRAMES · 照片批量导入
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    原图直传不丢色域 · 一次批量预设地点、相机、比例与标签
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={onClose}
                className="grid size-8 place-items-center rounded-full border border-subtle text-muted hover:text-ink disabled:opacity-40"
              >
                <X className="size-4" />
              </button>
            </header>

            {/* 内容区 */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 拖拽/多选上传区 */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files?.length) appendFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-[18px] border-2 border-dashed px-6 py-8 text-center transition-colors",
                  dragOver
                    ? "border-accent bg-accent/10"
                    : "border-subtle bg-canvas/60 hover:border-accent/50",
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) appendFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <Upload className="size-6 text-accent" strokeWidth={1.6} />
                <p className="mt-2.5 font-serif text-[15px] font-semibold text-ink">
                  点击多选或直接拖入多张照片
                </p>
                <p className="mt-1 text-[12px] text-muted">
                  支持一次选 10~30 张原图（JPG / PNG / WebP / AVIF），文件名自动生成标题
                </p>
              </div>

              {/* 统一预设属性 */}
              <div className="rounded-[18px] border border-subtle bg-canvas/65 p-4">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                  BATCH DEFAULTS · 批量统一属性预设
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 inline-flex items-center gap-1 text-[11.5px] text-muted">
                      <MapPin className="size-3" /> 拍摄地点
                    </span>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="例如：Kyoto · 鸭川"
                      className="w-full rounded-[11px] border border-subtle bg-card px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 inline-flex items-center gap-1 text-[11.5px] text-muted">
                      <Camera className="size-3" /> 相机 / 胶片
                    </span>
                    <input
                      type="text"
                      value={camera}
                      onChange={(e) => setCamera(e.target.value)}
                      placeholder="例如：Leica Q3 · Portra 400"
                      className="w-full rounded-[11px] border border-subtle bg-card px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11.5px] text-muted">统一标签（逗号分隔）</span>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="摄影, 胶片, 街拍"
                      className="w-full rounded-[11px] border border-subtle bg-card px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11.5px] text-muted">画面比例</span>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                      className="w-full rounded-[11px] border border-subtle bg-card px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                    >
                      {ASPECT_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11.5px] text-muted">导入后状态</span>
                    <select
                      value={publishStatus}
                      onChange={(e) => setPublishStatus(e.target.value as EntryStatus)}
                      className="w-full rounded-[11px] border border-subtle bg-card px-3 py-1.5 text-[13px] text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="published">直接发布到画廊</option>
                      <option value="draft">存为草稿</option>
                      <option value="hidden">已隐藏</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* 待导入照片预览网格 */}
              {items.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[12px] text-muted">
                    <span>已选择 {items.length} 张照片（可单独修改每张标题）</span>
                    {!importing && (
                      <button
                        type="button"
                        onClick={() => setItems([])}
                        className="text-red-500 hover:underline"
                      >
                        清空列表
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {items.map((item) => (
                      <div
                        key={item.localId}
                        className="overflow-hidden rounded-[14px] border border-subtle bg-canvas"
                      >
                        <div className="relative aspect-[4/3] bg-card">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.previewUrl}
                            alt={item.title}
                            className="size-full object-cover"
                          />
                          {item.status === "uploading" && (
                            <div className="absolute inset-0 grid place-items-center bg-black/50 text-white">
                              <Loader2 className="size-5 animate-spin" />
                            </div>
                          )}
                          {item.status === "done" && (
                            <div className="absolute inset-0 grid place-items-center bg-emerald-600/55 text-white">
                              <CheckCircle2 className="size-6" />
                            </div>
                          )}
                          {!importing && item.status !== "done" && (
                            <button
                              type="button"
                              onClick={() => removeItem(item.localId)}
                              aria-label="移除照片"
                              className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/60 text-white hover:bg-red-500"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>
                        <div className="p-2">
                          <input
                            type="text"
                            disabled={importing || item.status === "done"}
                            value={item.title}
                            onChange={(e) => updateTitle(item.localId, e.target.value)}
                            className="w-full rounded-[8px] border border-subtle bg-card px-2 py-1 text-[12px] text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                          />
                          {item.error && (
                            <p className="mt-1 truncate text-[11px] text-red-500">{item.error}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 底栏 */}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle px-6 py-4">
              <span className="text-[12px] text-muted">
                {progressText || `共 ${items.length} 张待导入`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={onClose}
                  className="rounded-full border border-subtle px-4 py-2 text-[12.5px] text-muted hover:text-ink disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={importing || items.filter((x) => x.status !== "done").length === 0}
                  onClick={() => {
                    void handleStartImport();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[12.5px] font-medium text-canvas hover:bg-accent hover:text-[#171412] disabled:opacity-50"
                >
                  {importing ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Upload className="size-3.5" />
                  )}
                  <span>
                    开始批量导入 ({items.filter((x) => x.status !== "done").length} 张)
                  </span>
                </button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
