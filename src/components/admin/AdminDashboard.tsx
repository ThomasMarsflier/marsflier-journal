"use client";

import {
  Check,
  CheckSquare,
  ChevronDown,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Images,
  Pin,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  batchUpdateEntriesFieldAction,
  deleteEntryAction,
  saveEntryAction,
  toggleEntryPinAction,
  toggleEntryStatusAction,
  updatePhotoCompressionAction,
  type BatchEditableField,
} from "@/app/admin/actions";
import {
  DouyinImportModal,
  type ImportedDouyinDraft,
} from "@/components/admin/DouyinImportModal";
import { PhotoBatchImportModal } from "@/components/admin/PhotoBatchImportModal";
import {
  WikiImportModal,
  type ImportedWikiDraft,
} from "@/components/admin/WikiImportModal";
import { CollectionIcon } from "@/components/common/CollectionIcon";
import { COLLECTION_MAP, COLLECTIONS, resolveDbEntryCollection } from "@/lib/collections";
import { compressForGalleryCard, compressForLightbox } from "@/lib/image-compress";
import { uploadToMediaBucket } from "@/lib/supabase/storage";
import {
  downloadTextFile,
  serializeAllEntriesToMarkdown,
  serializeEntryToMarkdown,
} from "@/lib/markdown-export";
import { formatDate } from "@/lib/motion";
import type { ContentCollection, DbEntry, EntryStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_META: Record<EntryStatus, { label: string; en: string; dot: string }> = {
  published: { label: "已发布", en: "Published", dot: "bg-emerald-500" },
  draft: { label: "草稿", en: "Draft", dot: "bg-amber-500" },
  hidden: { label: "已隐藏", en: "Hidden", dot: "bg-zinc-400" },
};

export function AdminDashboard({ initialEntries }: { initialEntries: DbEntry[] }) {
  const router = useRouter();
  const [entries, setEntries] = useState<DbEntry[]>(initialEntries);
  const [collectionFilter, setCollectionFilter] = useState<"all" | ContentCollection>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | EntryStatus>("all");
  const [query, setQuery] = useState("");
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [douyinOpen, setDouyinOpen] = useState(false);
  const [wikiOpen, setWikiOpen] = useState(false);
  const [photoBatchOpen, setPhotoBatchOpen] = useState(false);

  // 批量属性编辑状态（支持 FRAMES 摄影及任意集锦）
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchField, setBatchField] = useState<BatchEditableField>("location");
  const [batchStringVal, setBatchStringVal] = useState("");
  const [batchBoolVal, setBatchBoolVal] = useState(true);
  const [batchSaving, setBatchSaving] = useState(false);
  const [compressingProgress, setCompressingProgress] = useState<string | null>(null);

  const uncompressedPhotos = useMemo(
    () =>
      entries.filter((e) => {
        if (resolveDbEntryCollection(e) !== "photo" || !e.cover_url) return false;
        const meta = (e.meta ?? {}) as Record<string, unknown>;
        return !meta.compressed_thumb;
      }),
    [entries],
  );

  const handleCompressExistingPhotos = async () => {
    if (compressingProgress || uncompressedPhotos.length === 0) return;
    let okCount = 0;
    const targets = [...uncompressedPhotos];
    for (let i = 0; i < targets.length; i += 1) {
      const entry = targets[i];
      if (!entry.cover_url) continue;
      setCompressingProgress(`正在压缩 (${i + 1}/${targets.length})：${entry.title || entry.slug}`);
      try {
        const res = await fetch(entry.cover_url);
        if (!res.ok) continue;
        const rawBlob = await res.blob();
        const fileName = `${entry.slug}.jpg`;
        const [thumbFile, hdFile] = await Promise.all([
          compressForGalleryCard(rawBlob, fileName),
          compressForLightbox(rawBlob, fileName),
        ]);
        const [thumbUpload, hdUpload] = await Promise.all([
          uploadToMediaBucket(thumbFile, "covers"),
          uploadToMediaBucket(hdFile, "inline"),
        ]);
        const thumbUrl = thumbUpload.url;
        const hdUrl = hdUpload.url || entry.cover_url;
        if (!thumbUrl) continue;

        const saveRes = await updatePhotoCompressionAction(entry.id, thumbUrl, hdUrl);
        if (!saveRes.error && saveRes.entry) {
          okCount += 1;
          const updated = saveRes.entry;
          setEntries((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        }
      } catch {
        /* continue next photo */
      }
    }
    setCompressingProgress(null);
    notify(`已完成压缩 ${okCount} / ${targets.length} 张 FRAMES 照片（画廊秒开，点击看高清）`);
  };

  // 支持从前台 FRAMES 快捷入口带 ?collection=photo 自动定位到 FRAMES
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const col = params.get("collection");
    if (col && col in COLLECTION_MAP) {
      const timer = window.setTimeout(() => {
        setCollectionFilter(col as ContentCollection);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleApplyBatchEdit = async () => {
    if (selectedIds.length === 0 || batchSaving) return;
    setBatchSaving(true);
    try {
      const tagsValue =
        batchField === "add_tags" || batchField === "replace_tags"
          ? batchStringVal
              .split(/[,，\s]+/)
              .map((t) => t.trim())
              .filter(Boolean)
          : undefined;
      const res = await batchUpdateEntriesFieldAction({
        ids: selectedIds,
        field: batchField,
        stringValue: batchStringVal,
        boolValue: batchBoolVal,
        tagsValue,
      });
      if (res.error) {
        notify(`批量修改失败：${res.error}`);
        return;
      }
      if (res.updatedRows && res.updatedRows.length > 0) {
        const byId = new Map(res.updatedRows.map((r) => [r.id, r]));
        setEntries((prev) => prev.map((e) => byId.get(e.id) ?? e));
      }
      notify(`已成功批量更新 ${res.updatedCount ?? selectedIds.length} 项作品属性`);
      setBatchStringVal("");
      setSelectedIds([]);
    } finally {
      setBatchSaving(false);
    }
  };
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const { metrics, collectionCounts } = useMemo(() => {
    const publishedCount = entries.filter((e) => e.status === "published").length;
    const nonPublicCount = entries.filter((e) => e.status !== "published").length;
    const totalViews = entries.reduce((sum, e) => sum + (e.views_count || 0), 0);
    const counts: Record<ContentCollection, number> = {
      essay: 0,
      thought: 0,
      photo: 0,
      media: 0,
      figures: 0,
      politics: 0,
      prompts: 0,
      tech: 0,
      study: 0,
    };
    for (const e of entries) {
      counts[resolveDbEntryCollection(e)] += 1;
    }
    return {
      metrics: { publishedCount, nonPublicCount, totalViews },
      collectionCounts: counts,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      const col = resolveDbEntryCollection(entry);
      if (collectionFilter !== "all" && col !== collectionFilter) return false;
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (entry.title ?? "").toLowerCase().includes(q) ||
        (entry.excerpt ?? "").toLowerCase().includes(q) ||
        entry.slug.toLowerCase().includes(q) ||
        COLLECTION_MAP[col].title.toLowerCase().includes(q) ||
        (entry.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, collectionFilter, statusFilter, query]);

  const activeCollectionMeta =
    collectionFilter === "all" ? null : COLLECTION_MAP[collectionFilter];

  const handleToggleVisibility = (entry: DbEntry) => {
    const nextStatus: EntryStatus = entry.status === "published" ? "hidden" : "published";
    setPendingId(entry.id);
    startTransition(async () => {
      const res = await toggleEntryStatusAction(entry.id, nextStatus);
      setPendingId(null);
      if (res.error) {
        notify(`操作失败：${res.error}`);
        return;
      }
      setEntries((prev) =>
        prev.map((item) => (item.id === entry.id ? { ...item, status: nextStatus } : item)),
      );
      notify(nextStatus === "published" ? "已公开发布到前台画廊" : "已切换为隐藏");
    });
  };

  const handleTogglePin = (entry: DbEntry) => {
    const nextPinned = !entry.is_pinned;
    setPendingId(entry.id);
    startTransition(async () => {
      const res = await toggleEntryPinAction(entry.id, nextPinned);
      setPendingId(null);
      if (res.error) {
        notify(`置顶失败：${res.error}`);
        return;
      }
      setEntries((prev) =>
        prev
          .map((item) => (item.id === entry.id ? { ...item, is_pinned: nextPinned } : item))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned)),
      );
      notify(nextPinned ? "已置顶" : "已取消置顶");
    });
  };

  const handleDelete = (id: string) => {
    setPendingId(id);
    startTransition(async () => {
      const res = await deleteEntryAction(id);
      setPendingId(null);
      setConfirmDeleteId(null);
      if (res.error) {
        notify(`删除失败：${res.error}`);
        return;
      }
      setEntries((prev) => prev.filter((item) => item.id !== id));
      notify("内容已永久删除");
    });
  };

  const handleExportAll = () => {
    if (entries.length === 0) {
      notify("当前没有可导出的内容");
      return;
    }
    const content = serializeAllEntriesToMarkdown(entries);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`ink-journal-backup-${stamp}.md`, content);
    notify(`已打包导出 ${entries.length} 条内容的 Markdown 备份`);
  };

  const handleExportSingle = (entry: DbEntry) => {
    const content = serializeEntryToMarkdown(entry);
    downloadTextFile(`${entry.slug}.md`, content);
    notify(`已导出 ${entry.slug}.md`);
  };

  const handleImportDouyinDraft = (draft: ImportedDouyinDraft) => {
    const stamp = Date.now().toString(36);
    startTransition(async () => {
      const res = await saveEntryAction({
        slug: `douyin-${stamp}`,
        card_type: "essay",
        aspect_ratio: "3:4",
        title: draft.title || null,
        excerpt: draft.excerpt || null,
        content_md: draft.contentMd,
        cover_url: draft.coverUrl || null,
        cover_template: "editorial-classic",
        tags: draft.tags,
        meta: { collection: "essay" },
        status: "draft",
        is_pinned: false,
      });

      if (res.error) {
        notify(`导入失败：${res.error}`);
        return;
      }
      if (res.data) {
        router.push(`/admin/editor/${res.data.id}`);
      }
    });
  };

  const handleImportWikiDraft = (draft: ImportedWikiDraft) => {
    const stamp = Date.now().toString(36);
    const asciiSlug = draft.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = asciiSlug.length >= 3 ? `${asciiSlug}-${stamp.slice(-3)}` : `wiki-${stamp}`;

    startTransition(async () => {
      const res = await saveEntryAction({
        slug,
        card_type: draft.cardType,
        aspect_ratio: draft.aspectRatio,
        title: draft.title || null,
        excerpt: draft.excerpt || null,
        content_md: draft.contentMd,
        cover_url: draft.coverUrl || null,
        cover_template: "editorial-classic",
        tags: draft.tags,
        meta: draft.meta,
        status: "draft",
        is_pinned: false,
      });

      if (res.error) {
        notify(`维基导入失败：${res.error}`);
        return;
      }
      if (res.data) {
        router.push(`/admin/editor/${res.data.id}`);
      }
    });
  };

  const newEntryHref =
    collectionFilter === "all"
      ? "/admin/editor"
      : `/admin/editor?collection=${collectionFilter}`;

  return (
    <div className="mx-auto max-w-[1160px] space-y-10 pb-16">
      {/* 极简大气顶栏：大标题 + 精简 2 键操作 */}
      <header className="flex flex-col gap-6 border-b border-subtle pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
            Editorial Studio · Marsflier
          </p>
          <h1 className="mt-2 font-serif text-4xl font-bold tracking-wide sm:text-5xl">
            CREATOR STUDIO<span className="text-accent">.</span>
          </h1>
          {/* 轻量化单行指标带，告别 3 张厚重仪表盘卡片 */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[12px] text-muted">
            <span>
              <strong className="font-medium text-accent">{metrics.publishedCount}</strong>{" "}
              Published
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{metrics.nonPublicCount}</strong> Draft &
              Hidden
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">
                {metrics.totalViews.toLocaleString()}
              </strong>{" "}
              Total Reads
            </span>
          </div>
        </div>

        {/* 右侧仅保留 2 枚主按钮：工具菜单 + 新建 */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setToolsMenuOpen((o) => !o)}
              className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-4 py-2.5 text-[13px] text-ink transition-colors hover:border-accent/45"
            >
              <span>导入与备份</span>
              <ChevronDown
                className={cn("size-3.5 text-muted transition-transform", toolsMenuOpen && "rotate-180")}
              />
            </button>

            {toolsMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setToolsMenuOpen(false)}
                  aria-hidden
                />
                <div className="absolute right-0 top-full z-30 mt-2 w-52 overflow-hidden rounded-[18px] border border-subtle bg-card p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      setPhotoBatchOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[13px] text-ink transition-colors hover:bg-canvas"
                  >
                    <Images className="size-4 text-accent" strokeWidth={1.6} />
                    <span>FRAMES 批量导入照片</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      setWikiOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[13px] text-ink transition-colors hover:bg-canvas"
                  >
                    <Globe className="size-4 text-accent" strokeWidth={1.6} />
                    <span>维基百科一键导入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      setDouyinOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[13px] text-ink transition-colors hover:bg-canvas"
                  >
                    <Upload className="size-4 text-muted" strokeWidth={1.6} />
                    <span>导入抖音随笔</span>
                  </button>
                  <div className="my-1 h-px bg-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setToolsMenuOpen(false);
                      handleExportAll();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <Download className="size-4" strokeWidth={1.6} />
                    <span>导出全部 Markdown</span>
                  </button>
                  <a
                    href="/api/admin/backup"
                    download
                    onClick={() => {
                      setToolsMenuOpen(false);
                      notify("正在打包下载全站完整 JSON 快照…");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <Download className="size-4 text-accent" strokeWidth={1.6} />
                    <span>下载全站 JSON 快照</span>
                  </a>
                </div>
              </>
            )}
          </div>

          <Link
            href={newEntryHref}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
          >
            <Plus className="size-4" strokeWidth={1.8} />
            <span>{activeCollectionMeta ? `NEW ${activeCollectionMeta.title}` : "新建作品"}</span>
          </Link>
        </div>
      </header>

      {/* 单行高定集锦导航条（取代 9 张堆砌卡片，大气通透） */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setCollectionFilter("all")}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] transition-all",
              collectionFilter === "all"
                ? "border-accent bg-accent font-medium text-[#171412]"
                : "border-subtle bg-card/60 text-muted hover:border-accent/40 hover:text-ink",
            )}
          >
            <span>ALL WORKS</span>
            <span className="opacity-70">{entries.length}</span>
          </button>

          {COLLECTIONS.map((col) => {
            const active = collectionFilter === col.key;
            const count = collectionCounts[col.key] ?? 0;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => setCollectionFilter((prev) => (prev === col.key ? "all" : col.key))}
                title={`${col.title} · ${col.zhHint}`}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.15em] transition-all",
                  active
                    ? "border-accent bg-accent font-medium text-[#171412]"
                    : "border-subtle bg-card/60 text-muted hover:border-accent/40 hover:text-ink",
                )}
              >
                <CollectionIcon collection={col.key} className="size-3.5" strokeWidth={1.65} />
                <span>{col.title}</span>
                {count > 0 && <span className="opacity-70">{count}</span>}
              </button>
            );
          })}
        </div>

        {/* 选中特定集锦时，展开一条优雅的集锦说明栏 */}
        {activeCollectionMeta && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-accent/25 bg-accent/[0.05] px-6 py-4">
            <div className="flex items-center gap-3.5">
              <span className="grid size-10 place-items-center rounded-[12px] border border-accent/35 bg-accent/12 text-accent">
                <CollectionIcon collection={activeCollectionMeta.key} className="size-4" />
              </span>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-serif text-lg font-bold tracking-wide text-ink">
                    {activeCollectionMeta.title}
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                    {activeCollectionMeta.eyebrow}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  {activeCollectionMeta.zhHint} · {activeCollectionMeta.studioDesc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeCollectionMeta.key === "photo" && uncompressedPhotos.length > 0 && (
                <button
                  type="button"
                  disabled={Boolean(compressingProgress)}
                  onClick={() => {
                    void handleCompressExistingPhotos();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/12 px-4 py-1.5 text-[12px] font-medium text-accent transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>
                    {compressingProgress || `一键压缩现有大图 (${uncompressedPhotos.length} 张)`}
                  </span>
                </button>
              )}
              {activeCollectionMeta.key === "photo" && (
                <button
                  type="button"
                  onClick={() => setPhotoBatchOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-[12px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
                >
                  <Images className="size-3.5" />
                  <span>批量导入照片</span>
                </button>
              )}
              <Link
                href={`/admin/editor?collection=${activeCollectionMeta.key}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-accent/45 bg-card px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-accent transition-colors hover:bg-accent hover:text-[#171412]"
              >
                <Plus className="size-3.5" />
                <span>Create in {activeCollectionMeta.title}</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* 极简状态切换 + 搜索行（无多余外框） */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "published", "draft", "hidden"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={cn(
                "rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
                statusFilter === s
                  ? "bg-ink font-medium text-canvas"
                  : "text-muted hover:bg-card hover:text-ink",
              )}
            >
              {s === "all" ? "All Status" : STATUS_META[s].en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBatchMode((prev) => {
                if (prev) setSelectedIds([]);
                return !prev;
              });
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] transition-colors",
              batchMode
                ? "border-accent bg-accent/15 font-medium text-accent"
                : "border-subtle bg-card/70 text-muted hover:border-accent/45 hover:text-ink",
            )}
          >
            <SlidersHorizontal className="size-3.5" />
            <span>{batchMode ? "退出批量编辑" : "批量编辑属性"}</span>
          </button>

          <div className="relative flex items-center sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 size-3.5 text-muted"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、标签或集锦…"
              className="w-full rounded-full border border-subtle bg-card/70 py-2 pl-9 pr-4 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent/50 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 批量属性编辑工作条（选中任意作品后可一次性修改某一项指定属性） */}
      {batchMode && (
        <section className="flex flex-wrap items-center gap-2.5 rounded-[20px] border border-accent/35 bg-accent/[0.06] px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              if (selectedIds.length === filtered.length) {
                setSelectedIds([]);
              } else {
                setSelectedIds(filtered.map((e) => e.id));
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-ink hover:border-accent"
          >
            {selectedIds.length === filtered.length && filtered.length > 0 ? (
              <CheckSquare className="size-3.5 text-accent" />
            ) : (
              <Square className="size-3.5 text-muted" />
            )}
            <span>全选当前 ({filtered.length})</span>
          </button>

          <span className="font-mono text-[11.5px] text-accent">
            已选 {selectedIds.length} 项
          </span>

          <select
            value={batchField}
            onChange={(e) => {
              const next = e.target.value as BatchEditableField;
              setBatchField(next);
              if (next === "aspect_ratio") setBatchStringVal("3:4");
              else if (next === "status") setBatchStringVal("published");
              else setBatchStringVal("");
            }}
            className="rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
          >
            <option value="location">修改属性：拍摄地点 (Location)</option>
            <option value="camera">修改属性：相机 / 胶片 (Camera)</option>
            <option value="aspect_ratio">修改属性：画面比例 (Aspect Ratio)</option>
            <option value="add_tags">修改属性：追加标签 (Add Tags)</option>
            <option value="replace_tags">修改属性：替换标签 (Replace Tags)</option>
            <option value="status">修改属性：发布状态 (Status)</option>
            <option value="is_pinned">修改属性：置顶状态 (Pin)</option>
          </select>

          {batchField === "aspect_ratio" ? (
            <select
              value={batchStringVal || "3:4"}
              onChange={(e) => setBatchStringVal(e.target.value)}
              className="rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
            >
              {(["3:4", "4:3", "1:1", "2:3", "3:2", "16:9", "9:16"] as const).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          ) : batchField === "status" ? (
            <select
              value={batchStringVal || "published"}
              onChange={(e) => setBatchStringVal(e.target.value)}
              className="rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
            >
              <option value="published">已发布 (Published)</option>
              <option value="draft">草稿 (Draft)</option>
              <option value="hidden">已隐藏 (Hidden)</option>
            </select>
          ) : batchField === "is_pinned" ? (
            <select
              value={batchBoolVal ? "true" : "false"}
              onChange={(e) => setBatchBoolVal(e.target.value === "true")}
              className="rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
            >
              <option value="true">设为置顶</option>
              <option value="false">取消置顶</option>
            </select>
          ) : (
            <input
              type="text"
              value={batchStringVal}
              onChange={(e) => setBatchStringVal(e.target.value)}
              placeholder={
                batchField === "location"
                  ? "输入统一拍摄地点（留空则清除）"
                  : batchField === "camera"
                    ? "输入统一相机/胶片（留空则清除）"
                    : "输入标签，多个用逗号分隔"
              }
              className="min-w-[200px] flex-1 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-ink focus:border-accent focus:outline-none"
            />
          )}

          <button
            type="button"
            disabled={selectedIds.length === 0 || batchSaving}
            onClick={() => {
              void handleApplyBatchEdit();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-[12.5px] font-medium text-canvas hover:bg-accent hover:text-[#171412] disabled:opacity-50"
          >
            <Check className="size-3.5" />
            <span>{batchSaving ? "正在应用…" : `应用到已选 ${selectedIds.length} 项`}</span>
          </button>
        </section>
      )}

      {/* 宽松大气的作品目录列表 */}
      <section className="overflow-hidden rounded-[24px] border border-subtle bg-card/85 shadow-card">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
            <FileText className="size-8 text-muted/35" strokeWidth={1.3} />
            <p className="mt-4 font-serif text-xl">
              {activeCollectionMeta
                ? `${activeCollectionMeta.title} 尚无作品`
                : entries.length === 0
                  ? "书房里还没有任何作品"
                  : "没有符合当前筛选条件的内容"}
            </p>
            <p className="mt-2 text-[13px] text-muted">
              {activeCollectionMeta
                ? `进入 ${activeCollectionMeta.title} 专属工作台写下第一篇，或从右上角一键导入维基词条。`
                : "可以切换集锦、状态或清空搜索关键词。"}
            </p>
            <Link
              href={newEntryHref}
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 font-mono text-[11.5px] uppercase tracking-[0.16em] text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
            >
              <Plus className="size-3.5" />
              <span>
                {activeCollectionMeta ? `Create in ${activeCollectionMeta.title}` : "Create Entry"}
              </span>
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((entry) => {
              const colKey = resolveDbEntryCollection(entry);
              const colMeta = COLLECTION_MAP[colKey];
              const statusMeta = STATUS_META[entry.status];
              const busy = pendingId === entry.id;

              return (
                <li
                  key={entry.id}
                  className={cn(
                    "group flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-canvas/55 md:flex-row md:items-center md:justify-between",
                    busy && "opacity-60",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {batchMode && (
                      <button
                        type="button"
                        onClick={() => toggleSelectId(entry.id)}
                        aria-label={`选择 ${entry.title || entry.slug}`}
                        className="shrink-0 text-accent"
                      >
                        {selectedIds.includes(entry.id) ? (
                          <CheckSquare className="size-5" />
                        ) : (
                          <Square className="size-5 text-muted/60" />
                        )}
                      </button>
                    )}
                    <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-subtle bg-canvas text-accent">
                      <CollectionIcon collection={colKey} className="size-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {entry.is_pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-accent">
                            <Pin className="size-2.5" strokeWidth={2} />
                            Pinned
                          </span>
                        )}
                        <Link
                          href={`/admin/editor/${entry.id}`}
                          className="truncate font-serif text-[17px] font-semibold tracking-wide text-ink transition-colors hover:text-accent"
                        >
                          {entry.title || entry.excerpt?.slice(0, 32) || "Untitled"}
                        </Link>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={cn("size-1.5 rounded-full", statusMeta.dot)} />
                          {statusMeta.en}
                        </span>
                        <span className="uppercase tracking-[0.14em] text-ink/70">
                          {colMeta.title}
                        </span>
                        <span>{formatDate(entry.published_at || entry.created_at)}</span>
                        <span>{entry.views_count} reads</span>
                      </div>
                    </div>
                  </div>

                  {/* 克制的行内操作：常态低对比度，悬停清晰 */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 opacity-85 transition-opacity group-hover:opacity-100">
                    <Link
                      href={`/admin/editor/${entry.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3.5 py-1.5 text-[12px] text-ink transition-colors hover:border-accent/50 hover:text-accent"
                    >
                      <Edit3 className="size-3.5" strokeWidth={1.6} />
                      <span>编辑</span>
                    </Link>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleVisibility(entry)}
                      title={entry.status === "published" ? "切换为隐藏" : "公开发布"}
                      className="grid size-8 place-items-center rounded-full border border-subtle bg-canvas text-muted transition-colors hover:border-accent/45 hover:text-ink"
                    >
                      {entry.status === "published" ? (
                        <EyeOff className="size-3.5" strokeWidth={1.6} />
                      ) : (
                        <Eye className="size-3.5" strokeWidth={1.6} />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleTogglePin(entry)}
                      title={entry.is_pinned ? "取消置顶" : "置顶"}
                      className={cn(
                        "grid size-8 place-items-center rounded-full border border-subtle bg-canvas transition-colors",
                        entry.is_pinned
                          ? "border-accent/45 text-accent"
                          : "text-muted hover:border-accent/45 hover:text-ink",
                      )}
                    >
                      <Pin className="size-3.5" strokeWidth={1.6} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportSingle(entry)}
                      title="导出 .md"
                      className="grid size-8 place-items-center rounded-full border border-subtle bg-canvas text-muted transition-colors hover:border-accent/45 hover:text-ink"
                    >
                      <Download className="size-3.5" strokeWidth={1.6} />
                    </button>

                    {confirmDeleteId === entry.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(entry.id)}
                          className="rounded-full bg-red-600 px-3 py-1.5 text-[12px] text-white hover:bg-red-700"
                        >
                          确认删除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full border border-subtle px-2.5 py-1.5 text-[12px] text-muted"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(entry.id)}
                        title="删除"
                        className="grid size-8 place-items-center rounded-full border border-subtle bg-canvas text-muted transition-colors hover:border-red-500/40 hover:text-red-500"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.6} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DouyinImportModal
        open={douyinOpen}
        onClose={() => setDouyinOpen(false)}
        onImport={handleImportDouyinDraft}
        confirmLabel="导入为草稿并进入编辑"
      />

      <PhotoBatchImportModal
        open={photoBatchOpen}
        onClose={() => setPhotoBatchOpen(false)}
        onImported={(created) => {
          setEntries((prev) => [...created, ...prev]);
          setCollectionFilter("photo");
          notify(`已成功批量导入 ${created.length} 张摄影作品到 FRAMES`);
        }}
      />

      <WikiImportModal
        open={wikiOpen}
        defaultCollection={collectionFilter === "all" ? "figures" : collectionFilter}
        onClose={() => setWikiOpen(false)}
        onImport={handleImportWikiDraft}
        confirmLabel="创建草稿并进入工作台"
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 rounded-full border border-subtle bg-ink px-5 py-2.5 text-[13px] text-canvas shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
