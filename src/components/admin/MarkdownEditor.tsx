"use client";

import {
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  CloudRain,
  Disc3,
  Download,
  Globe,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  Pin,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  VolumeX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { saveEntryAction } from "@/app/admin/actions";
import { AiRepurposeDrawer } from "@/components/admin/AiRepurposeDrawer";
import {
  DouyinImportModal,
  type ImportedDouyinDraft,
} from "@/components/admin/DouyinImportModal";
import {
  WikiImportModal,
  type ImportedWikiDraft,
} from "@/components/admin/WikiImportModal";
import { CollectionIcon } from "@/components/common/CollectionIcon";
import { CollectionMetaPlaque } from "@/components/common/CollectionMetaPlaque";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import {
  ObsidianToolbar,
  handleObsidianKeyDown,
} from "@/components/editor/ObsidianEditorKit";
import { AutoEditorialCover } from "@/components/gallery/AutoEditorialCover";
import { AmbientSoundEngine, type AmbientSoundMode } from "@/lib/ambient-sound";
import { ASPECT_OPTIONS, getAspectClass } from "@/lib/aspect";
import {
  COLLECTION_MAP,
  COLLECTIONS,
  isContentCollection,
  resolveDbEntryCollection,
} from "@/lib/collections";
import { compressForGalleryCard, compressForLightbox } from "@/lib/image-compress";
import { downloadTextFile, serializeEntryToMarkdown } from "@/lib/markdown-export";
import { uploadToMediaBucket } from "@/lib/supabase/storage";
import type {
  AspectRatio,
  ContentCollection,
  CoverTemplate,
  DbCardType,
  DbCoverTemplate,
  DbEntry,
  EntryStatus,
  MediaKind,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const TEMPLATES: { key: CoverTemplate; label: string; desc: string }[] = [
  { key: "editorial-classic", label: "经典衬线", desc: "双线框 · 居中排印" },
  { key: "editorial-minimal", label: "极简大字报", desc: "高反差 · 左对齐" },
  { key: "editorial-accent", label: "陶土丝带", desc: "朱砂印章 · 特辑风" },
];

function generateSlug(title: string) {
  const ascii = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (ascii.length >= 3) return ascii;
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6)}`;
  return `entry-${stamp}`;
}

interface LocalDraftSnapshot {
  savedAt: number;
  collection?: ContentCollection;
  cardType: DbCardType;
  aspectRatio: AspectRatio;
  title: string;
  slug: string;
  excerpt: string;
  contentMd: string;
  coverUrl: string;
  coverTemplate: CoverTemplate;
  tags: string[];
  isPinned: boolean;
  mediaAuthor: string;
  mediaRating: number;
  mediaKind: MediaKind;
  photoLocation: string;
  photoCamera: string;
  photoShotAt: string;
}

function draftStorageKey(id?: string) {
  return `marsflier:editor-draft:${id ?? "new"}`;
}

function formatTimeHHMMSS(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

export function MarkdownEditor({
  initialEntry,
  nextEntry = null,
}: {
  initialEntry: DbEntry | null;
  nextEntry?: { id: string; title: string } | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const zenTextareaRef = useRef<HTMLTextAreaElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const inlineImageInputRef = useRef<HTMLInputElement>(null);
  const ambientEngineRef = useRef<AmbientSoundEngine | null>(null);

  const [zenMode, setZenMode] = useState(false);
  const [ambientMode, setAmbientMode] = useState<AmbientSoundMode>("off");

  // 从微信读书划线「引用写随笔」进入时自动预填引文与书名
  const prefillQuote = !initialEntry ? (searchParams.get("quote") ?? "").trim() : "";
  const prefillBook = !initialEntry ? (searchParams.get("book") ?? "").trim() : "";
  const prefillBody = prefillQuote
    ? `> ${prefillQuote}\n${prefillBook ? `> ——《${prefillBook}》\n` : ""}\n`
    : "";

  const initialMeta = (initialEntry?.meta ?? {}) as Record<string, unknown>;
  const queryCollectionRaw = !initialEntry ? searchParams.get("collection") : null;
  const initialCollection: ContentCollection = initialEntry
    ? resolveDbEntryCollection(initialEntry)
    : isContentCollection(queryCollectionRaw)
      ? queryCollectionRaw
      : "essay";
  const initialColDef = COLLECTION_MAP[initialCollection];

  const [entryId, setEntryId] = useState<string | undefined>(initialEntry?.id);
  const [collection, setCollection] = useState<ContentCollection>(initialCollection);
  const [cardType, setCardType] = useState<DbCardType>(
    initialEntry?.card_type ?? initialColDef.dbCardType,
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    initialEntry?.aspect_ratio ?? initialColDef.defaultAspect,
  );
  const [title, setTitle] = useState(
    initialEntry?.title ?? (prefillBook ? `读《${prefillBook}》有感` : ""),
  );
  const [slug, setSlug] = useState(initialEntry?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(initialEntry?.slug));
  const [excerpt, setExcerpt] = useState(initialEntry?.excerpt ?? prefillQuote.slice(0, 120));
  const [contentMd, setContentMd] = useState(initialEntry?.content_md ?? prefillBody);
  const [coverUrl, setCoverUrl] = useState(initialEntry?.cover_url ?? "");
  const [originalCoverUrl, setOriginalCoverUrl] = useState(
    typeof initialMeta.original_url === "string" ? initialMeta.original_url : "",
  );
  const [coverTemplate, setCoverTemplate] = useState<CoverTemplate>(
    initialEntry?.cover_template === "editorial-minimal" ||
      initialEntry?.cover_template === "editorial-accent"
      ? initialEntry.cover_template
      : "editorial-classic",
  );
  const [tags, setTags] = useState<string[]>(initialEntry?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [latitude,setLatitude] = useState(String(initialMeta.latitude ?? ""));
  const [longitude,setLongitude] = useState(String(initialMeta.longitude ?? ""));
  const [mapVisible,setMapVisible] = useState(initialMeta.map_visible === true);
  const [coverX,setCoverX] = useState(Number(initialMeta.cover_x) || 50);
  const [coverY,setCoverY] = useState(Number(initialMeta.cover_y) || 50);
  const [readingAccess, setReadingAccess] = useState(String(initialMeta.reading_access ?? (initialEntry?.status === "hidden" ? "private" : "reader")));
  const [status, setStatus] = useState<EntryStatus>(initialEntry?.status ?? "draft");
  const [isPinned, setIsPinned] = useState(initialEntry?.is_pinned ?? false);

  // 动态元数据：书影音
  const [mediaAuthor, setMediaAuthor] = useState(String(initialMeta.author ?? ""));
  const [mediaRating, setMediaRating] = useState<number>(
    Number.isFinite(Number(initialMeta.rating)) ? Number(initialMeta.rating) : 4.5,
  );
  const [mediaKind, setMediaKind] = useState<MediaKind>(
    initialMeta.media_type === "film" || initialMeta.media_type === "music"
      ? initialMeta.media_type
      : "book",
  );

  // 动态元数据：摄影
  const [photoLocation, setPhotoLocation] = useState(String(initialMeta.location ?? ""));
  const [photoCamera, setPhotoCamera] = useState(String(initialMeta.camera ?? ""));
  const [photoShotAt, setPhotoShotAt] = useState(String(initialMeta.shot_at ?? ""));

  // 动态元数据：LUMINAIRES（名人集）
  const [figureName, setFigureName] = useState(String(initialMeta.figure_name ?? ""));
  const [figureEra, setFigureEra] = useState(String(initialMeta.figure_era ?? ""));
  const [figureRole, setFigureRole] = useState(String(initialMeta.figure_role ?? ""));
  const [figureQuote, setFigureQuote] = useState(String(initialMeta.figure_quote ?? ""));

  // 动态元数据：DISCOURSE（政见）
  const [politicsStance, setPoliticsStance] = useState(String(initialMeta.stance ?? ""));
  const [politicsRegion, setPoliticsRegion] = useState(String(initialMeta.region ?? ""));
  const [politicsContext, setPoliticsContext] = useState(String(initialMeta.context_event ?? ""));

  // 动态元数据：VIBE PROMPTS（VibeCoding 提示词集锦）
  const [promptModel, setPromptModel] = useState(String(initialMeta.prompt_model ?? ""));
  const [promptCategory, setPromptCategory] = useState(String(initialMeta.prompt_category ?? ""));
  const [promptUseCase, setPromptUseCase] = useState(String(initialMeta.prompt_use_case ?? ""));
  const [promptBody, setPromptBody] = useState(String(initialMeta.prompt_body ?? ""));

  // 动态元数据：ENGINEERING（技术分享）
  const [techStack, setTechStack] = useState(String(initialMeta.tech_stack ?? ""));
  const [techRepo, setTechRepo] = useState(String(initialMeta.repo_url ?? ""));
  const [techLevel, setTechLevel] = useState(String(initialMeta.tech_level ?? ""));

  // 动态元数据：STUDY NOTES（学习笔记）
  const [studySubject, setStudySubject] = useState(String(initialMeta.study_subject ?? ""));
  const [studySource, setStudySource] = useState(String(initialMeta.study_source ?? ""));
  const [studyStatus, setStudyStatus] = useState(String(initialMeta.study_status ?? "In Progress"));

  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [dragOverCover, setDragOverCover] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [douyinOpen, setDouyinOpen] = useState(false);
  const [wikiOpen, setWikiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(!initialEntry);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isSaving, startSave] = useTransition();

  // 本地防丢草稿箱（localStorage 自动暂存 + 刷新/误关恢复）
  const [recoverableDraft, setRecoverableDraft] = useState<LocalDraftSnapshot | null>(null);
  const [lastLocalSavedAt, setLastLocalSavedAt] = useState<number | null>(null);
  const hasMountedRef = useRef(false);

  const hasUnsavedChanges =
    title !== (initialEntry?.title ?? "") ||
    excerpt !== (initialEntry?.excerpt ?? "") ||
    contentMd !== (initialEntry?.content_md ?? "") ||
    coverUrl !== (initialEntry?.cover_url ?? "");

  const clearLocalDraft = useCallback((id?: string) => {
    try {
      window.localStorage.removeItem(draftStorageKey(id));
      window.localStorage.removeItem(draftStorageKey(undefined));
    } catch {
      /* ignore */
    }
    setRecoverableDraft(null);
  }, []);

  // 挂载时检测是否存在未提交的本地暂存草稿
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(draftStorageKey(initialEntry?.id));
        if (!raw) return;
        const parsed = JSON.parse(raw) as LocalDraftSnapshot;
        if (!parsed || typeof parsed.savedAt !== "number") return;

        const hasDiff =
          (parsed.title ?? "") !== (initialEntry?.title ?? "") ||
          (parsed.excerpt ?? "") !== (initialEntry?.excerpt ?? "") ||
          (parsed.contentMd ?? "") !== (initialEntry?.content_md ?? "");

        const hasContent = Boolean(
          parsed.title?.trim() || parsed.excerpt?.trim() || parsed.contentMd?.trim(),
        );

        if (hasDiff && hasContent) {
          setRecoverableDraft(parsed);
        }
      } catch {
        /* ignore malformed storage */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [initialEntry]);

  // 编辑任意字段后，每 2.5 秒自动暂存到 localStorage
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (!title.trim() && !excerpt.trim() && !contentMd.trim()) return;

    const timer = window.setTimeout(() => {
      const snapshot: LocalDraftSnapshot = {
        savedAt: Date.now(),
        collection,
        cardType,
        aspectRatio,
        title,
        slug,
        excerpt,
        contentMd,
        coverUrl,
        coverTemplate,
        tags,
        isPinned,
        mediaAuthor,
        mediaRating,
        mediaKind,
        photoLocation,
        photoCamera,
        photoShotAt,
      };
      try {
        window.localStorage.setItem(draftStorageKey(entryId), JSON.stringify(snapshot));
        setLastLocalSavedAt(snapshot.savedAt);
      } catch {
        /* 存储空间满时静默忽略 */
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [
    aspectRatio,
    cardType,
    collection,
    contentMd,
    coverTemplate,
    coverUrl,
    entryId,
    excerpt,
    initialEntry,
    isPinned,
    mediaAuthor,
    mediaKind,
    mediaRating,
    photoCamera,
    photoLocation,
    photoShotAt,
    slug,
    tags,
    title,
  ]);

  // 存在未提交修改时，误关标签页前弹出浏览器确认提示
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

  const applyRecoveredDraft = () => {
    if (!recoverableDraft) return;
    if (recoverableDraft.collection && isContentCollection(recoverableDraft.collection)) {
      setCollection(recoverableDraft.collection);
    }
    setCardType(recoverableDraft.cardType);
    setAspectRatio(recoverableDraft.aspectRatio);
    setTitle(recoverableDraft.title);
    setSlug(recoverableDraft.slug);
    setSlugEdited(Boolean(recoverableDraft.slug));
    setExcerpt(recoverableDraft.excerpt);
    setContentMd(recoverableDraft.contentMd);
    setCoverUrl(recoverableDraft.coverUrl);
    setCoverTemplate(recoverableDraft.coverTemplate);
    setTags(recoverableDraft.tags ?? []);
    setIsPinned(recoverableDraft.isPinned);
    setMediaAuthor(recoverableDraft.mediaAuthor ?? "");
    setMediaRating(recoverableDraft.mediaRating ?? 4.5);
    setMediaKind(recoverableDraft.mediaKind ?? "book");
    setPhotoLocation(recoverableDraft.photoLocation ?? "");
    setPhotoCamera(recoverableDraft.photoCamera ?? "");
    setPhotoShotAt(recoverableDraft.photoShotAt ?? "");
    setLastLocalSavedAt(recoverableDraft.savedAt);
    setRecoverableDraft(null);
    flash("ok", "已恢复本地暂存草稿");
  };

  const flash = useCallback((kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  }, []);

  const buildMeta = useCallback((): Record<string, unknown> => {
    const base: Record<string, unknown> = {
      collection,
      reading_access: readingAccess,
      latitude: latitude.trim()?Number(latitude):null,
      longitude: longitude.trim()?Number(longitude):null,
      map_visible: mapVisible,
      cover_x: coverX, cover_y: coverY,
      ...(originalCoverUrl.trim()
        ? { original_url: originalCoverUrl.trim(), compressed_thumb: true }
        : {}),
    };
    if (collection === "media") {
      return {
        ...base,
        author: mediaAuthor.trim(),
        rating: mediaRating,
        media_type: mediaKind,
      };
    }
    if (collection === "photo") {
      return {
        ...base,
        location: photoLocation.trim(),
        camera: photoCamera.trim(),
        shot_at: photoShotAt.trim(),
      };
    }
    if (collection === "figures") {
      return {
        ...base,
        figure_name: figureName.trim(),
        figure_era: figureEra.trim(),
        figure_role: figureRole.trim(),
        figure_quote: figureQuote.trim(),
      };
    }
    if (collection === "politics") {
      return {
        ...base,
        stance: politicsStance.trim(),
        region: politicsRegion.trim(),
        context_event: politicsContext.trim(),
      };
    }
    if (collection === "prompts") {
      return {
        ...base,
        prompt_model: promptModel.trim(),
        prompt_category: promptCategory.trim(),
        prompt_use_case: promptUseCase.trim(),
        prompt_body: promptBody,
      };
    }
    if (collection === "tech") {
      return {
        ...base,
        tech_stack: techStack.trim(),
        repo_url: techRepo.trim(),
        tech_level: techLevel.trim(),
      };
    }
    if (collection === "study") {
      return {
        ...base,
        study_subject: studySubject.trim(),
        study_source: studySource.trim(),
        study_status: studyStatus.trim(),
      };
    }
    return base;
  }, [
    latitude, longitude, mapVisible, coverX, coverY,
    readingAccess,
    collection,
    mediaAuthor,
    mediaRating,
    mediaKind,
    photoLocation,
    photoCamera,
    photoShotAt,
    figureName,
    figureEra,
    figureRole,
    figureQuote,
    politicsStance,
    politicsRegion,
    politicsContext,
    promptModel,
    promptCategory,
    promptUseCase,
    promptBody,
    techStack,
    techRepo,
    techLevel,
    studySubject,
    studySource,
    studyStatus,
    originalCoverUrl,
  ]);

  const resetForNewEntry = () => {
    setReadingAccess("reader");setLatitude("");setLongitude("");setMapVisible(false);setCoverX(50);setCoverY(50);
    setEntryId(undefined);
    setTitle("");
    setSlug("");
    setExcerpt("");
    setContentMd("");
    setCoverUrl("");
    setOriginalCoverUrl("");
    setTags([]);
    setTagDraft("");
    setStatus("draft");
    setIsPinned(false);
    setFigureName("");
    setFigureEra("");
    setFigureRole("");
    setFigureQuote("");
    setPoliticsStance("");
    setPoliticsRegion("");
    setPoliticsContext("");
    setPromptModel("");
    setPromptCategory("");
    setPromptUseCase("");
    setPromptBody("");
    setTechStack("");
    setTechRepo("");
    setTechLevel("");
    setStudySubject("");
    setStudySource("");
    setStudyStatus("");
    setMediaAuthor("");
    setPhotoLocation("");
    setPhotoCamera("");
    setPhotoShotAt("");
    setLastLocalSavedAt(null);
    router.replace(`/admin/editor?collection=${collection}`);
    flash("ok", "已保存上一篇，正在新建下一篇稿件");
  };

  const handleSave = (overrideStatus?: EntryStatus, afterSave?: "next" | "new") => {
    const targetStatus = overrideStatus ?? status;
    const finalSlug = slug.trim() || generateSlug(title);
    if (!slug.trim()) setSlug(finalSlug);

    const dbCoverTemplate: DbCoverTemplate =
      coverUrl.trim() && cardType === "photo" ? "photo-full" : coverTemplate;

    startSave(async () => {
      const res = await saveEntryAction({
        id: entryId,
        slug: finalSlug,
        card_type: cardType,
        aspect_ratio: aspectRatio,
        title: title.trim() || null,
        excerpt: excerpt.trim() || null,
        content_md: contentMd,
        cover_url: coverUrl.trim() || null,
        cover_template: dbCoverTemplate,
        tags,
        meta: buildMeta(),
        status: targetStatus,
        is_pinned: isPinned,
      });

      if (res.error) {
        flash("err", `保存失败：${res.error}`);
        return;
      }

      if (res.data) {
        setStatus(res.data.status);
        clearLocalDraft(res.data.id);
        setLastLocalSavedAt(null);

        if (afterSave === "new") {
          resetForNewEntry();
          return;
        }

        if (afterSave === "next") {
          if (nextEntry) {
            router.push(`/admin/editor/${nextEntry.id}`);
          } else {
            resetForNewEntry();
          }
          return;
        }

        if (!entryId) {
          setEntryId(res.data.id);
          router.replace(`/admin/editor/${res.data.id}`);
        }
        flash("ok", res.data.status === "published" ? "已发布并同步到前台报刊" : res.data.status === "hidden" ? "已保存，仅自己可见" : "草稿已保存");
      }
    });
  };

  const handleSaveRef = useRef(handleSave);
  useEffect(() => {
    handleSaveRef.current = handleSave;
  });

  // 禅意模式环境白噪音控制与 ESC 退出
  const switchAmbient = useCallback((next: AmbientSoundMode) => {
    setAmbientMode(next);
    if (!ambientEngineRef.current) {
      ambientEngineRef.current = new AmbientSoundEngine();
    }
    if (next === "off") {
      ambientEngineRef.current.stop();
    } else {
      ambientEngineRef.current.start(next);
    }
  }, []);

  useEffect(() => {
    return () => {
      ambientEngineRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!zenMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZenMode(false);
        switchAmbient("off");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zenMode, switchAmbient]);

  // ⌘S / Ctrl+S 快捷保存
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugEdited) {
      const ascii = val
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      if (ascii) setSlug(ascii);
    }
  };

  const activeColDef = COLLECTION_MAP[collection];

  const handleCollectionChange = (next: ContentCollection) => {
    const def = COLLECTION_MAP[next];
    setCollection(next);
    setCardType(def.dbCardType);
    if (!entryId) setAspectRatio(def.defaultAspect);
  };

  const commitTag = () => {
    const clean = tagDraft.trim().replace(/^#/, "");
    if (clean && !tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft("");
  };

  // 上传封面图（自动生成画廊轻量缩略图 ~120KB + 点击查看高清原图）
  const uploadCoverFile = async (file: File) => {
    setUploadingCover(true);
    try {
      const [thumbFile, hdFile] = await Promise.all([
        compressForGalleryCard(file, file.name),
        compressForLightbox(file, file.name),
      ]);
      const [thumbRes, hdRes] = await Promise.all([
        uploadToMediaBucket(thumbFile, "covers"),
        uploadToMediaBucket(hdFile, "inline"),
      ]);
      if (thumbRes.error && hdRes.error) {
        flash("err", thumbRes.error || hdRes.error || "封面上传失败");
        return;
      }
      const nextThumb = thumbRes.url || hdRes.url || "";
      const nextHd = hdRes.url || thumbRes.url || "";
      if (nextThumb) {
        setCoverUrl(nextThumb);
        setOriginalCoverUrl(nextHd);
        flash("ok", "封面已自动压缩为轻量缩略图（点击看高清）");
      }
    } finally {
      setUploadingCover(false);
    }
  };

  // 正文光标处插入文本
  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContentMd((prev) => `${prev}\n${snippet}\n`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = contentMd.slice(0, start) + snippet + contentMd.slice(end);
    setContentMd(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const uploadInlineFile = async (file: File) => {
    setUploadingInline(true);
    try {
      const res = await uploadToMediaBucket(file, "inline");
      if (res.error) {
        flash("err", res.error);
        return;
      }
      if (res.url) {
        const alt = file.name.replace(/\.[^.]+$/, "") || "image";
        insertAtCursor(`![${alt}](${res.url})`);
        flash("ok", res.fallbackLocal ? "图片已保存到本地并插入正文" : "图片已上传并插入正文");
      }
    } finally {
      setUploadingInline(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    await uploadInlineFile(file);
  };

  const handleExportMd = () => {
    const nowIso = new Date().toISOString();
    const snapshot: DbEntry = {
      id: entryId ?? "draft",
      slug: slug.trim() || "untitled",
      card_type: cardType,
      aspect_ratio: aspectRatio,
      title: title.trim() || null,
      excerpt: excerpt.trim() || null,
      content_md: contentMd,
      cover_url: coverUrl.trim() || null,
      cover_template: coverTemplate,
      tags,
      meta: buildMeta(),
      status,
      is_pinned: isPinned,
      views_count: initialEntry?.views_count ?? 0,
      published_at: initialEntry?.published_at ?? nowIso,
      created_at: initialEntry?.created_at ?? nowIso,
      updated_at: nowIso,
    };
    downloadTextFile(`${snapshot.slug}.md`, serializeEntryToMarkdown(snapshot));
    flash("ok", `已导出 ${snapshot.slug}.md`);
  };

  const handleApplyDouyin = (draft: ImportedDouyinDraft) => {
    setCollection("essay");
    setCardType("essay");
    setTitle(draft.title);
    setExcerpt(draft.excerpt);
    setContentMd(draft.contentMd);
    if (draft.tags.length > 0) setTags(draft.tags);
    if (draft.coverUrl) setCoverUrl(draft.coverUrl);
    if (!slugEdited) setSlug(generateSlug(draft.title));
    flash("ok", "已从抖音导入随笔内容，检查排版后即可发布");
  };

  const handleApplyWiki = (draft: ImportedWikiDraft) => {
    setCollection(draft.collection);
    setCardType(draft.cardType);
    if (!entryId) setAspectRatio(draft.aspectRatio);
    setTitle(draft.title);
    setExcerpt(draft.excerpt);
    setContentMd(draft.contentMd);
    if (draft.tags.length > 0) setTags(draft.tags);
    if (draft.coverUrl) setCoverUrl(draft.coverUrl);
    if (!slugEdited) setSlug(generateSlug(draft.title));

    const m = draft.meta;
    setReadingAccess(String(m.reading_access ?? "reader"));setLatitude(String(m.latitude ?? ""));setLongitude(String(m.longitude ?? ""));setMapVisible(m.map_visible === true);setCoverX(Number(m.cover_x) || 50);setCoverY(Number(m.cover_y) || 50);
    if (draft.collection === "figures") {
      setFigureName(String(m.figure_name ?? ""));
      setFigureEra(String(m.figure_era ?? ""));
      setFigureRole(String(m.figure_role ?? ""));
      if (m.figure_quote) setFigureQuote(String(m.figure_quote));
    } else if (draft.collection === "study") {
      setStudySubject(String(m.study_subject ?? ""));
      setStudySource(String(m.study_source ?? ""));
      setStudyStatus(String(m.study_status ?? "In Progress"));
    } else if (draft.collection === "politics") {
      setPoliticsStance(String(m.stance ?? ""));
      setPoliticsRegion(String(m.region ?? ""));
      setPoliticsContext(String(m.context_event ?? ""));
    } else if (draft.collection === "tech") {
      setTechStack(String(m.tech_stack ?? ""));
      setTechRepo(String(m.repo_url ?? ""));
      setTechLevel(String(m.tech_level ?? ""));
    } else if (draft.collection === "media") {
      setMediaAuthor(String(m.author ?? ""));
      if (m.media_type === "book" || m.media_type === "film" || m.media_type === "music") {
        setMediaKind(m.media_type);
      }
      if (typeof m.rating === "number") setMediaRating(m.rating);
    }

    flash("ok", `已从维基百科一键导入到 ${COLLECTION_MAP[draft.collection].title}`);
  };

  const previewDate = initialEntry?.published_at ?? initialEntry?.created_at ?? "2026-12-11T00:00:00+08:00";

  return (
    <div className="mx-auto max-w-[1260px] space-y-8 pb-16">
      {/* 顶部极简大气操作栏（精简为 4 组核心控件） */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[12.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.6} />
            <span>返回</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-accent">
            <CollectionIcon collection={collection} className="size-3" />
            <span>{activeColDef.title}</span>
          </span>
          {lastLocalSavedAt && (
            <span className="hidden items-center gap-1.5 font-mono text-[10.5px] text-muted sm:inline-flex">
              <Clock className="size-3 text-accent" strokeWidth={1.7} />
              <span>已暂存 {formatTimeHHMMSS(lastLocalSavedAt)}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* 属性与封面折叠开关 */}
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] transition-colors",
              settingsOpen
                ? "border-accent/45 bg-accent/12 text-accent"
                : "border-subtle bg-card text-muted hover:border-accent/40 hover:text-ink",
            )}
          >
            <SlidersHorizontal className="size-3.5" strokeWidth={1.6} />
            <span>{settingsOpen ? "收起属性" : "属性与封面"}</span>
          </button>

          {/* 更多工具下拉菜单（收纳维基导入、抖音导入、AI 改写、禅意专注、置顶、导出） */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3.5 py-2 text-[12.5px] text-ink transition-colors hover:border-accent/45"
            >
              <span>工具</span>
              <ChevronDown
                className={cn("size-3.5 text-muted transition-transform", moreMenuOpen && "rotate-180")}
              />
            </button>

            {moreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setMoreMenuOpen(false)}
                  aria-hidden
                />
                <div className="absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-[18px] border border-subtle bg-card p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setWikiOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-ink hover:bg-canvas"
                  >
                    <Globe className="size-3.5 text-accent" strokeWidth={1.7} />
                    <span>维基百科导入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setDouyinOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-ink hover:bg-canvas"
                  >
                    <Upload className="size-3.5 text-muted" strokeWidth={1.6} />
                    <span>导入抖音随笔</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setAiOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-accent hover:bg-canvas"
                  >
                    <Sparkles className="size-3.5" strokeWidth={1.7} />
                    <span>AI 分发改写</span>
                  </button>
                  <div className="my-1 h-px bg-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setZenMode(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-ink hover:bg-canvas"
                  >
                    <Maximize2 className="size-3.5 text-muted" strokeWidth={1.6} />
                    <span>禅意专注模式</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setIsPinned((p) => !p);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-ink hover:bg-canvas"
                  >
                    <Pin
                      className={cn("size-3.5", isPinned ? "text-accent" : "text-muted")}
                      strokeWidth={1.6}
                    />
                    <span>{isPinned ? "取消置顶" : "置顶作品"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleExportMd();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] text-muted hover:bg-canvas hover:text-ink"
                  >
                    <Download className="size-3.5" strokeWidth={1.6} />
                    <span>导出 .md</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <select aria-label="阅读权限" value={readingAccess} onChange={e => setReadingAccess(e.target.value)} className="rounded-full border border-subtle bg-card px-3 py-2 text-xs text-ink">
            <option value="public">公开可读</option><option value="reader">登录可读</option><option value="private">仅自己可见</option>
          </select>
          <details className="relative text-xs text-muted"><summary className="cursor-pointer rounded-full border border-subtle px-3 py-2">地图与封面</summary><div className="absolute right-0 top-full z-40 mt-2 grid w-64 gap-3 rounded-2xl border border-subtle bg-card p-4 shadow-xl">
            <label>纬度<input aria-label="地图纬度" type="number" min="-90" max="90" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)} className="mt-1 w-full rounded border border-subtle bg-canvas p-2"/></label>
            <label>经度<input aria-label="地图经度" type="number" min="-180" max="180" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)} className="mt-1 w-full rounded border border-subtle bg-canvas p-2"/></label>
            <label className="flex gap-2"><input type="checkbox" checked={mapVisible} onChange={e=>setMapVisible(e.target.checked)}/>在人生地图公开此坐标</label>
            <label>封面横向焦点<input aria-label="封面横向焦点" type="range" min="0" max="100" value={coverX} onChange={e=>setCoverX(Number(e.target.value))} className="w-full"/></label>
            <label>封面纵向焦点<input aria-label="封面纵向焦点" type="range" min="0" max="100" value={coverY} onChange={e=>setCoverY(Number(e.target.value))} className="w-full"/></label>
            <p>保存作品后生效。可以填写城市中心坐标，避免公开详细地址。</p>
          </div></details>
          {/* 状态切换 */}
          <select
            aria-label="发布状态"
            value={status}
            onChange={(e) => setStatus(e.target.value as EntryStatus)}
            className="rounded-full border border-subtle bg-card px-3.5 py-2 text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
          >
            <option value="draft">草稿</option>
            <option value="published">发布</option>
            <option value="hidden">隐藏</option>
          </select>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave()}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" strokeWidth={1.7} />
            )}
            <span>保存</span>
            <kbd className="hidden font-mono text-[10px] opacity-65 sm:inline">⌘S</kbd>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(undefined, "new")}
            title="保存当前作品并立刻新建下一篇同版面稿件"
            className="inline-flex items-center gap-1 rounded-full border border-accent/45 bg-accent/12 px-3.5 py-2 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
          >
            <span>保存并新建</span>
            <span aria-hidden>+</span>
          </button>

          {nextEntry && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(undefined, "next")}
              title={`保存当前作品并继续编辑：《${nextEntry.title}》`}
              className="inline-flex items-center gap-1 rounded-full border border-subtle bg-card px-3.5 py-2 text-[12.5px] text-muted transition-colors hover:border-accent/45 hover:text-ink disabled:opacity-60"
            >
              <span>编辑下一篇</span>
              <span aria-hidden>→</span>
            </button>
          )}
        </div>
      </div>

      {/* 检测到未提交的本地防丢草稿提示条 */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-accent/35 bg-accent/10 px-4 py-3 text-[13px]">
          <div className="flex items-center gap-2.5 text-ink">
            <Clock className="size-4 shrink-0 text-accent" strokeWidth={1.8} />
            <span>
              检测到上次未保存的本地草稿（暂存于{" "}
              <span className="font-mono text-accent">
                {formatTimeHHMMSS(recoverableDraft.savedAt)}
              </span>
              ，约{" "}
              <span className="font-mono">
                {recoverableDraft.contentMd.trim().length}
              </span>{" "}
              字）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyRecoveredDraft}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-3.5 py-1 text-[12px] text-[#171412] hover:opacity-90"
            >
              <RotateCcw className="size-3" strokeWidth={2} />
              <span>恢复草稿</span>
            </button>
            <button
              type="button"
              onClick={() => clearLocalDraft(entryId)}
              className="rounded-full border border-subtle bg-card px-3 py-1 text-[12px] text-muted hover:text-ink"
            >
              丢弃
            </button>
          </div>
        </div>
      )}

      {/* 可折叠属性与封面工作台（收起后直入纯净写作画布） */}
      {settingsOpen && (
        <div className="space-y-6">
      {/* 属性配置条（9 大英文集锦切换 + 专属工作台字段） */}
      <section className="grid gap-4 rounded-[22px] border border-subtle bg-glass p-5 backdrop-blur-xl lg:grid-cols-12">
        {/* 内容集锦切换 */}
        <div className="lg:col-span-12">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              COLLECTION STUDIO · 当前工作台：{activeColDef.title}（{activeColDef.zhHint}）
            </label>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
              {activeColDef.accentTag}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COLLECTIONS.map((col) => {
              const isSelected = collection === col.key;
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => handleCollectionChange(col.key)}
                  title={`${col.title} · ${col.zhHint}`}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
                    isSelected
                      ? "border-accent bg-accent font-medium text-[#171412]"
                      : "border-subtle bg-card text-muted hover:border-accent/40 hover:text-ink",
                  )}
                >
                  <CollectionIcon collection={col.key} className="size-3.5" strokeWidth={1.7} />
                  <span>{col.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 封面尺寸比例（前台报刊按照片原始比例完整展示，此处仅用于无图占位与详情预览） */}
        <div className="lg:col-span-12">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
            COVER RATIO · 封面参考比例（前台报刊按照片原比例无裁剪呈现）
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                title={opt.hint}
                onClick={() => setAspectRatio(opt.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11.5px] transition-colors",
                  aspectRatio === opt.key
                    ? "border-ink bg-ink text-canvas"
                    : "border-subtle bg-card text-muted hover:text-ink",
                )}
              >
                <span>{opt.label}</span>
                <span className="font-sans text-[10.5px] opacity-70">{opt.hint.split(" / ")[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Slug */}
        <div className="lg:col-span-12">
          <label
            htmlFor="entry-slug"
            className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted"
          >
            URL Slug（自动生成且可改）
          </label>
          <div className="flex items-center rounded-full border border-subtle bg-card px-3.5 py-1">
            <span className="font-mono text-[11.5px] text-muted">/entry/</span>
            <input
              id="entry-slug"
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value);
              }}
              placeholder="slow-reading"
              className="w-full bg-transparent font-mono text-[12.5px] text-ink focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setSlug(generateSlug(title));
                setSlugEdited(false);
              }}
              title="重新生成 slug"
              className="shrink-0 text-muted hover:text-accent"
            >
              <Sparkles className="size-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* 标签输入 */}
        <div className="lg:col-span-12">
          <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
            标签 · Tags（输入后按回车或逗号添加）
          </label>
          <div className="flex flex-wrap items-center gap-1.5 rounded-[14px] border border-subtle bg-card px-3 py-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 font-mono text-[11.5px] text-ink"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`移除标签 ${tag}`}
                  className="text-muted hover:text-accent"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  commitTag();
                } else if (e.key === "Backspace" && !tagDraft && tags.length > 0) {
                  setTags((prev) => prev.slice(0, -1));
                }
              }}
              onBlur={commitTag}
              placeholder="添加标签…"
              className="min-w-[120px] flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted/60 focus:outline-none"
            />
          </div>
        </div>

        {/* 书影音动态字段 */}
        {collection === "media" && (
          <div className="grid gap-4 border-t border-subtle pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                作者 / 导演 / 音乐人
              </label>
              <input
                type="text"
                value={mediaAuthor}
                onChange={(e) => setMediaAuthor(e.target.value)}
                placeholder="例如：石黑一雄"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                书影音分类
              </label>
              <div className="flex gap-1.5">
                {(
                  [
                    ["book", "书籍"],
                    ["film", "电影"],
                    ["music", "音乐"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMediaKind(k)}
                    className={cn(
                      "flex-1 rounded-[12px] border py-2 text-[13px] transition-colors",
                      mediaKind === k
                        ? "border-accent bg-accent/12 font-medium text-accent"
                        : "border-subtle bg-card text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                <span>评分 · Rating</span>
                <span className="text-accent">{mediaRating.toFixed(1)} / 5.0</span>
              </label>
              <div className="flex items-center gap-3 rounded-[12px] border border-subtle bg-card px-3.5 py-2">
                <Star className="size-4 fill-accent text-accent" strokeWidth={1.6} />
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={0.5}
                  value={mediaRating}
                  onChange={(e) => setMediaRating(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            </div>
          </div>
        )}

        {/* 摄影动态字段 */}
        {collection === "photo" && (
          <div className="grid gap-4 border-t border-subtle pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                拍摄地 · Location
              </label>
              <input
                type="text"
                value={photoLocation}
                onChange={(e) => setPhotoLocation(e.target.value)}
                placeholder="例如：厦门 · 鼓浪屿"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                相机与胶卷 · Camera
              </label>
              <input
                type="text"
                value={photoCamera}
                onChange={(e) => setPhotoCamera(e.target.value)}
                placeholder="例如：Olympus OM-1 · Portra 400"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                拍摄日期 · Shot At
              </label>
              <input
                type="text"
                value={photoShotAt}
                onChange={(e) => setPhotoShotAt(e.target.value)}
                placeholder="2026.12"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[13px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* LUMINAIRES · 名人集专属人物档案工作台 */}
        {collection === "figures" && (
          <div className="grid gap-4 border-t border-accent/25 pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                SUBJECT · 人物姓名
              </label>
              <input
                type="text"
                value={figureName}
                onChange={(e) => setFigureName(e.target.value)}
                placeholder="例如：Richard Feynman / 博尔赫斯"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                ERA · 年代与生卒
              </label>
              <input
                type="text"
                value={figureEra}
                onChange={(e) => setFigureEra(e.target.value)}
                placeholder="例如：1918 – 1988"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[13px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                ARCHETYPE · 领域与身份
              </label>
              <input
                type="text"
                value={figureRole}
                onChange={(e) => setFigureRole(e.target.value)}
                placeholder="例如：Physicist · Writer"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                SIGNATURE QUOTE · 代表名言（将展示在人物档案铭牌中）
              </label>
              <input
                type="text"
                value={figureQuote}
                onChange={(e) => setFigureQuote(e.target.value)}
                placeholder="写下一句最触动你的原话…"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-serif text-[14px] italic text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* DISCOURSE · 政见专属社论工作台 */}
        {collection === "politics" && (
          <div className="grid gap-4 border-t border-accent/25 pt-4 sm:grid-cols-3 lg:col-span-12">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                CORE THESIS · 核心论点 / 立场摘要
              </label>
              <input
                type="text"
                value={politicsStance}
                onChange={(e) => setPoliticsStance(e.target.value)}
                placeholder="用一句话清晰凝练这篇政见观察的核心判断…"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                SCOPE · 议题范围 / 地域
              </label>
              <input
                type="text"
                value={politicsRegion}
                onChange={(e) => setPoliticsRegion(e.target.value)}
                placeholder="例如：Global · Geopolitics / 公共治理"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                CONTEXT · 触发事件或时代背景
              </label>
              <input
                type="text"
                value={politicsContext}
                onChange={(e) => setPoliticsContext(e.target.value)}
                placeholder="例如：AI 监管法案 / 城市公共空间讨论…"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* VIBE PROMPTS · VibeCoding 提示词专属工作台 */}
        {collection === "prompts" && (
          <div className="grid gap-4 border-t border-accent/25 pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                TARGET MODEL · 适用模型
              </label>
              <input
                type="text"
                value={promptModel}
                onChange={(e) => setPromptModel(e.target.value)}
                placeholder="例如：Claude 3.7 / Gemini 2.5 / Cursor"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                CATEGORY · 提示词分类
              </label>
              <input
                type="text"
                value={promptCategory}
                onChange={(e) => setPromptCategory(e.target.value)}
                placeholder="例如：UI Aesthetic / Architecture / Debug"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                USE CASE · 适用场景
              </label>
              <input
                type="text"
                value={promptUseCase}
                onChange={(e) => setPromptUseCase(e.target.value)}
                placeholder="例如：一键生成暗夜黑曜石画廊首页"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                PROMPT BLUEPRINT · 完整提示词正文（前台与预览自带一键复制按钮）
              </label>
              <textarea
                rows={6}
                value={promptBody}
                onChange={(e) => setPromptBody(e.target.value)}
                placeholder="粘贴你的完整 VibeCoding System / User Prompt… 下方 Markdown 区可继续写使用心得与效果图。"
                className="w-full rounded-[14px] border border-accent/30 bg-[#121110] p-4 font-mono text-[12.5px] leading-6 text-[#EDE6DA] placeholder:text-white/35 focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* ENGINEERING · 技术分享专属工作台 */}
        {collection === "tech" && (
          <div className="grid gap-4 border-t border-accent/25 pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                TECH STACK · 技术栈（逗号分隔）
              </label>
              <input
                type="text"
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                placeholder="Next.js, TypeScript, Supabase, Framer Motion"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                REPO / DEMO URL · 源码或演示链接
              </label>
              <input
                type="url"
                value={techRepo}
                onChange={(e) => setTechRepo(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                FORMAT · 文章类型
              </label>
              <input
                type="text"
                value={techLevel}
                onChange={(e) => setTechLevel(e.target.value)}
                placeholder="Deep Dive / Architecture / Postmortem"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 font-mono text-[12.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* STUDY NOTES · 学习笔记专属工作台 */}
        {collection === "study" && (
          <div className="grid gap-4 border-t border-accent/25 pt-4 sm:grid-cols-3 lg:col-span-12">
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                DISCIPLINE · 学科 / 领域
              </label>
              <input
                type="text"
                value={studySubject}
                onChange={(e) => setStudySubject(e.target.value)}
                placeholder="例如：Linear Algebra / 叙事学 / Distributed Systems"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                SOURCE · 来源书籍 / 课程 / 论文
              </label>
              <input
                type="text"
                value={studySource}
                onChange={(e) => setStudySource(e.target.value)}
                placeholder="例如：MIT 18.06 · Lecture 04"
                className="w-full rounded-[12px] border border-subtle bg-card px-3.5 py-2 text-[13.5px] text-ink focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                MASTERY · 掌握状态
              </label>
              <div className="flex flex-wrap gap-1.5">
                {["In Progress", "Synthesized", "Mastered"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStudyStatus(st)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors",
                      studyStatus === st
                        ? "border-accent bg-accent text-[#171412]"
                        : "border-subtle bg-card text-muted hover:text-ink",
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 封面上传与无图杂志封面引擎预览 */}
      <section className="grid gap-6 rounded-[22px] border border-subtle bg-card p-5 shadow-card lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-base font-semibold tracking-wide">报刊配图与无图排版</h2>
              <p className="mt-0.5 text-xs text-muted">
                上传图片到 Supabase Storage <code className="font-mono">media</code> 桶，前台报刊将完整按原图比例混排展示（不强行裁切）；不传图则直接以纯文字报刊专栏排印。
              </p>
            </div>
            {coverUrl && (
              <button
                type="button"
                onClick={() => setCoverUrl("")}
                className="inline-flex items-center gap-1 rounded-full border border-subtle px-2.5 py-1 text-xs text-muted hover:border-red-500/40 hover:text-red-500"
              >
                <Trash2 className="size-3" />
                清除封面图
              </button>
            )}
          </div>

          {/* 拖拽上传区 */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCover(true);
            }}
            onDragLeave={() => setDragOverCover(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverCover(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void uploadCoverFile(file);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed px-4 py-5 text-center transition-colors sm:flex-row sm:justify-between sm:text-left",
              dragOverCover ? "border-accent bg-accent/8" : "border-subtle bg-canvas/60",
            )}
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full border border-subtle bg-card text-accent">
                {uploadingCover ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Upload className="size-4" strokeWidth={1.6} />
                )}
              </span>
              <div>
                <p className="text-[13px] font-medium">拖拽封面图到这里，或点击上传</p>
                <p className="font-mono text-[11px] text-muted">支持 PNG / JPG / WebP / 高清原图</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadCoverFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="rounded-full border border-subtle bg-card px-4 py-1.5 text-[12.5px] text-ink transition-colors hover:border-accent/50"
              >
                选择图片
              </button>
            </div>
          </div>

          {/* 封面 URL 手动输入 */}
          <input
            type="url"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
            placeholder="或直接粘贴封面图 URL（留空即启用下方无图杂志封面）"
            className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[12px] text-ink placeholder:text-muted/60 focus:border-accent/50 focus:outline-none"
          />

          {/* 无图封面模板选择 */}
          {!coverUrl && (
            <div>
              <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                无图自动杂志封面模板
              </p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {TEMPLATES.map((t) => {
                  const active = coverTemplate === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setCoverTemplate(t.key)}
                      className={cn(
                        "rounded-[14px] border p-3 text-left transition-all",
                        active
                          ? "border-accent bg-accent/8 ring-1 ring-accent/30"
                          : "border-subtle bg-canvas/60 hover:border-accent/40",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-serif text-[14px] font-semibold">{t.label}</span>
                        {active && <Check className="size-3.5 text-accent" strokeWidth={2} />}
                      </div>
                      <p className="mt-1 text-[11.5px] text-muted">{t.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 右侧实时缩略封面预览（跟随所选比例实时变化） */}
        <div className="flex flex-col items-center justify-center lg:col-span-4">
          <p className="mb-2.5 font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
            实时封面预览 · {aspectRatio}
          </p>
          <div
            className={cn(
              "overflow-hidden rounded-[16px] border border-subtle bg-canvas shadow-card transition-all duration-300",
              aspectRatio === "16:9" || aspectRatio === "3:2" || aspectRatio === "4:3"
                ? "w-full max-w-[260px]"
                : aspectRatio === "9:16"
                  ? "w-36 sm:w-40"
                  : "w-44 sm:w-48",
              getAspectClass(aspectRatio, "3:4"),
            )}
          >
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt="封面预览" className="size-full object-cover" />
            ) : (
              <AutoEditorialCover
                template={coverTemplate}
                title={title.trim() || "慢读的权利"}
                excerpt={excerpt.trim() || "在这里写下摘要或一句话引言，封面将实时更新。"}
                date={previewDate}
                tags={tags.length > 0 ? tags : ["随笔"]}
                issue={1}
                readingMinutes={Math.max(1, Math.round(contentMd.length / 320))}
              />
            )}
          </div>
        </div>
      </section>
        </div>
      )}

      {/* 标题与摘要（舒朗无压迫感的写作画布头部） */}
      <section className="space-y-4 rounded-[24px] border border-subtle bg-card/85 p-7 shadow-card">
        <input
          type="text"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder={activeColDef.titlePlaceholder}
          className="w-full bg-transparent font-serif text-3xl font-bold tracking-wide text-ink placeholder:text-muted/45 focus:outline-none sm:text-4xl"
        />
        <input
          type="text"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder={activeColDef.excerptPlaceholder}
          className="w-full border-t border-subtle bg-transparent pt-4 font-serif text-[16px] text-muted placeholder:text-muted/45 focus:outline-none"
        />
      </section>

      {/* 双栏 Markdown 写作 + 实时杂志预览 */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* 左栏：纯净写作区 */}
        <div className="flex min-h-[560px] flex-col overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card">
          <div className="flex items-center justify-between border-b border-subtle px-5 py-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
              Markdown · 支持粘贴图片自动上传
            </span>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-muted">{contentMd.length} 字</span>
              <input
                ref={inlineImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadInlineFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploadingInline}
                onClick={() => inlineImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
              >
                {uploadingInline ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <ImagePlus className="size-3" strokeWidth={1.6} />
                )}
                <span>插图</span>
              </button>
            </div>
          </div>

          <ObsidianToolbar
            value={contentMd}
            setValue={setContentMd}
            textareaRef={textareaRef}
            onOpenZen={() => setZenMode(true)}
          />

          <textarea
            ref={textareaRef}
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            onKeyDown={(e) => handleObsidianKeyDown(e, contentMd, setContentMd, textareaRef)}
            onPaste={handlePaste}
            placeholder={activeColDef.bodyPlaceholder}
            className="flex-1 resize-none bg-transparent p-6 font-mono text-[14px] leading-8 text-ink placeholder:text-muted/45 focus:outline-none"
          />
        </div>

        {/* 右栏：实时杂志感排版预览 */}
        <div className="flex min-h-[560px] flex-col overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card">
          <div className="flex items-center justify-between border-b border-subtle px-5 py-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
              {activeColDef.title} · LIVE PREVIEW
            </span>
            <span className="font-mono text-[11px] text-accent">Live</span>
          </div>

          <div className="flex-1 overflow-y-auto p-6 sm:p-8">
            <CollectionMetaPlaque collection={collection} meta={buildMeta()} />
            {contentMd.trim() ? (
              <MarkdownViewer content={contentMd} dropCap={cardType === "essay"} />
            ) : (
              <div className="grid h-full place-items-center text-center font-serif text-sm text-muted/60">
                在左侧落笔，此处将实时呈现 {activeColDef.title} 专属杂志排版。
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 全屏禅意专注写作模式（Zen Mode） */}
      {zenMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="禅意专注写作模式"
          className="fixed inset-0 z-50 flex flex-col bg-canvas text-ink"
        >
          {/* 极简浮隐顶栏 */}
          <div className="flex items-center justify-between gap-3 border-b border-subtle/60 px-6 py-3.5 sm:px-10">
            <div className="flex items-center gap-3 font-mono text-[11px] text-muted">
              <span className="uppercase tracking-[0.22em] text-accent">Zen Mode</span>
              <span>·</span>
              <span>{contentMd.replace(/\s+/g, "").length} 字</span>
              {lastLocalSavedAt && (
                <span className="hidden sm:inline">
                  · 本地已暂存 {formatTimeHHMMSS(lastLocalSavedAt)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* 环境白噪音切换（无声 / 雨声 / 黑胶底噪） */}
              <div className="liquid-glass-surface flex items-center gap-0.5 rounded-full p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => switchAmbient("off")}
                  title="静音"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    ambientMode === "off"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <VolumeX className="size-3" />
                  <span className="hidden sm:inline">静谧</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchAmbient("rain")}
                  title="轻柔雨声白噪音"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    ambientMode === "rain"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <CloudRain className="size-3" />
                  <span className="hidden sm:inline">雨声</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchAmbient("vinyl")}
                  title="黑胶温暖底噪"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    ambientMode === "vinyl"
                      ? "bg-accent text-[#171412]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <Disc3 className="size-3" />
                  <span className="hidden sm:inline">黑胶噪</span>
                </button>
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave()}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[12px] text-canvas hover:bg-accent hover:text-[#171412] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                <span>保存</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setZenMode(false);
                  switchAmbient("off");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted hover:border-accent/45 hover:text-ink"
              >
                <Minimize2 className="size-3.5" />
                <span>退出</span>
                <kbd className="hidden font-mono text-[10px] opacity-65 sm:inline">ESC</kbd>
              </button>
            </div>
          </div>

          {/* 居中沉浸纸面写作区 */}
          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto px-6 py-10 sm:px-10 sm:py-14"
          >
            <div className="mx-auto flex h-full max-w-[720px] flex-col">
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="写下标题…"
                className="w-full border-0 bg-transparent font-serif text-3xl font-bold tracking-wide text-ink placeholder:text-muted/45 focus:outline-none sm:text-4xl"
              />
              <div className="mt-4 overflow-visible rounded-[14px] border border-subtle/60 bg-card/50">
                <ObsidianToolbar
                  value={contentMd}
                  setValue={setContentMd}
                  textareaRef={zenTextareaRef}
                  compact
                />
              </div>
              <textarea
                ref={zenTextareaRef}
                value={contentMd}
                onChange={(e) => setContentMd(e.target.value)}
                onKeyDown={(e) => handleObsidianKeyDown(e, contentMd, setContentMd, zenTextareaRef)}
                onPaste={handlePaste}
                placeholder="此刻只有纸与墨，支持 Obsidian 快捷键、Callout 与局部 $ 公式…"
                className="mt-6 min-h-[64vh] w-full flex-1 resize-none border-0 bg-transparent font-serif text-[17.5px] leading-[2.05] tracking-[0.015em] text-ink placeholder:text-muted/45 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* 一键导入抖音随笔弹窗 */}
      <DouyinImportModal
        open={douyinOpen}
        onClose={() => setDouyinOpen(false)}
        onImport={handleApplyDouyin}
      />

      {/* 维基百科一键导入弹窗 */}
      <WikiImportModal
        open={wikiOpen}
        defaultCollection={collection}
        onClose={() => setWikiOpen(false)}
        onImport={handleApplyWiki}
      />

      {/* AI 一稿多发抽屉 */}
      <AiRepurposeDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title={title}
        content={contentMd}
      />

      {/* 底部反馈 Toast */}
      {notice && (
        <div
          role="status"
          className={cn(
            "fixed bottom-6 right-6 z-50 rounded-full px-5 py-2.5 text-[13px] shadow-xl",
            notice.kind === "ok"
              ? "bg-ink text-canvas"
              : "bg-red-600 text-white",
          )}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
}
