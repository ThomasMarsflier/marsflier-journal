"use client";
import { coverPosition } from "@/lib/entry-access";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  PenLine,
  Quote,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { saveEditionConfigAction } from "@/app/admin/actions";
import { GlowBorder, handleGlowPointerMove } from "@/components/common/GlowBorder";
import { AutoEditorialCover } from "@/components/gallery/AutoEditorialCover";
import { EASE } from "@/lib/motion";
import type {
  AspectRatio,
  EditionShowcaseConfig,
  Entry,
  EssayEntry,
  PhotoEntry,
  ThoughtEntry,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const EDITION_STORAGE_KEY = "marsflier:edition-config";

function inferOrientationFromAspect(aspect?: AspectRatio): "landscape" | "portrait" | null {
  if (!aspect) return null;
  if (aspect === "16:9" || aspect === "4:3" || aspect === "3:2") return "landscape";
  if (aspect === "3:4" || aspect === "2:3" || aspect === "9:16") return "portrait";
  return null;
}

interface EditionProps {
  entries: Entry[];
  issueMap: Map<string, number>;
  initialConfig?: EditionShowcaseConfig;
  isAdmin?: boolean;
  /** 从下方瀑布流拖拽卡片悬停到本区域时传入预览项 */
  dropHoverEntry?: Entry | null;
  /** 外部（如从下方瀑布流拖入）触发替换展品时传入 */
  externalDropEntry?: Entry | null;
  onExternalDropHandled?: () => void;
  open: (e: Entry) => void;
}

type PickerTab = "essay" | "photo" | "thought";

export function Edition({
  entries,
  issueMap,
  initialConfig,
  isAdmin = false,
  dropHoverEntry = null,
  externalDropEntry = null,
  onExternalDropHandled,
  open,
}: EditionProps) {
  const [page, setPage] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>("essay");
  const [config, setConfig] = useState<EditionShowcaseConfig>(() => initialConfig ?? {});
  const [saveNote, setSaveNote] = useState<string | null>(null);
  // 记录图片真实加载后的横/竖方向（横图保持横图，竖图保持竖图，不强行裁切）
  const [naturalOrientations, setNaturalOrientations] = useState<
    Record<string, "landscape" | "portrait">
  >({});

  // 内部卡片拖拽换位状态（文章卡片 ↔ 影像画幅）
  const [draggingSlot, setDraggingSlot] = useState<"essay" | "photo" | null>(null);
  const [dragHoverSlot, setDragHoverSlot] = useState<"essay" | "photo" | null>(null);
  const slotDragRef = useRef<{
    slot: "essay" | "photo";
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const justSwappedRef = useRef(false);

  // 读取本地保存的自选展示配置（若创作者已配置全站默认，则以最新操作优先）
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(EDITION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as EditionShowcaseConfig;
          if (parsed && typeof parsed === "object") {
            setConfig((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const persistConfig = useCallback(
    (next: EditionShowcaseConfig, toastLabel?: string) => {
      setConfig(next);
      try {
        window.localStorage.setItem(EDITION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      if (isAdmin) {
        void saveEditionConfigAction(next).then((res) => {
          if (res.error) { setSaveNote(`同步失败，已暂存于此设备 · ${res.error}`); }
          if (!res.error) {
            setSaveNote(toastLabel || "已同步保存至全站");
            window.setTimeout(() => setSaveNote(null), 2200);
          }
        });
      } else if (toastLabel) {
        setSaveNote(toastLabel);
        window.setTimeout(() => setSaveNote(null), 2000);
      }
    },
    [isAdmin],
  );

  // 响应从下方瀑布流拖入的卡片
  useEffect(() => {
    if (!externalDropEntry) return;
    const id = window.setTimeout(() => {
      const next: EditionShowcaseConfig = { ...config };
      if (externalDropEntry.type === "essay") {
        next.essay_slug = externalDropEntry.slug;
      } else if (externalDropEntry.type === "photo") {
        next.photo_slug = externalDropEntry.slug;
        next.hide_photo = false;
      } else if (externalDropEntry.type === "thought") {
        next.thought_slug = externalDropEntry.slug;
        next.hide_thought = false;
      } else {
        onExternalDropHandled?.();
        return;
      }
      persistConfig(next, `已将《${externalDropEntry.title}》放到上方精选`);
      onExternalDropHandled?.();
    }, 0);
    return () => window.clearTimeout(id);
  }, [externalDropEntry, config, persistConfig, onExternalDropHandled]);

  const allEssays = useMemo(
    () => entries.filter((e): e is EssayEntry => e.type === "essay"),
    [entries],
  );
  const allPhotos = useMemo(
    () => entries.filter((e): e is PhotoEntry => e.type === "photo"),
    [entries],
  );
  const allThoughts = useMemo(
    () => entries.filter((e): e is ThoughtEntry => e.type === "thought"),
    [entries],
  );

  const issues = useMemo(
    () =>
      [...new Set(allEssays.map((e) => e.created_at.slice(0, 7)))]
        .filter(Boolean)
        .sort()
        .reverse(),
    [allEssays],
  );

  const month = issues[page] || issues[0] || "";
  const monthItems = useMemo(
    () => (month ? entries.filter((e) => e.created_at.startsWith(month)) : entries),
    [entries, month],
  );

  const defaultEssay =
    monthItems.find((e): e is EssayEntry => e.type === "essay" && Boolean(e.is_pinned)) ||
    monthItems.find((e): e is EssayEntry => e.type === "essay") ||
    allEssays[0];

  const defaultPhoto =
    monthItems.find((e): e is PhotoEntry => e.type === "photo") || allPhotos[0];

  const defaultThought =
    monthItems.find((e): e is ThoughtEntry => e.type === "thought") || allThoughts[0];

  const essay =
    (config.essay_slug ? allEssays.find((e) => e.slug === config.essay_slug) : null) ||
    defaultEssay;

  const photo = config.hide_photo
    ? null
    : (config.photo_slug ? allPhotos.find((e) => e.slug === config.photo_slug) : null) ||
      defaultPhoto ||
      null;

  const thought = config.hide_thought
    ? null
    : (config.thought_slug ? allThoughts.find((e) => e.slug === config.thought_slug) : null) ||
      defaultThought ||
      null;

  const recordImageOrientation = useCallback(
    (key: string, e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      if (!img.naturalWidth || !img.naturalHeight) return;
      const next: "landscape" | "portrait" =
        img.naturalWidth > img.naturalHeight * 1.04 ? "landscape" : "portrait";
      setNaturalOrientations((prev) => (prev[key] === next ? prev : { ...prev, [key]: next }));
    },
    [],
  );

  // 内部卡片拖拽换位监听
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const s = slotDragRef.current;
      if (!s) return;
      if (!s.active) {
        if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < 8) return;
        s.active = true;
        justSwappedRef.current = true;
        setDraggingSlot(s.slot);
      }
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      let over: "essay" | "photo" | null = null;
      for (const el of els) {
        const slotEl = (el as HTMLElement).closest?.("[data-edition-slot]") as HTMLElement | null;
        const target = slotEl?.dataset.editionSlot;
        if ((target === "essay" || target === "photo") && target !== s.slot) {
          over = target;
          break;
        }
      }
      setDragHoverSlot(over);
    };

    const onPointerUp = () => {
      const s = slotDragRef.current;
      if (!s) return;
      const wasActive = s.active;
      slotDragRef.current = null;

      if (wasActive && dragHoverSlot && dragHoverSlot !== s.slot) {
        persistConfig({ ...config, swap_sides: !config.swap_sides }, "已调换左右展示位置");
      }

      setDraggingSlot(null);
      setDragHoverSlot(null);

      if (wasActive) {
        window.setTimeout(() => {
          justSwappedRef.current = false;
        }, 120);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [config, dragHoverSlot, persistConfig]);

  if (!essay) return null;

  const startSlotDrag = (slot: "essay" | "photo", e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    if (!photo) return;
    slotDragRef.current = {
      slot,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  };

  const hasCustomConfig = Boolean(
    config.essay_slug ||
      config.photo_slug ||
      config.thought_slug ||
      config.hide_photo ||
      config.hide_thought ||
      config.swap_sides,
  );

  const essayIssue = issueMap.get(essay.id);
  const canDropEntry =
    dropHoverEntry &&
    (dropHoverEntry.type === "essay" ||
      dropHoverEntry.type === "photo" ||
      dropHoverEntry.type === "thought");

  // 判断文章封面是否为横图：优先使用图片真实加载尺寸，其次参考 aspect_ratio
  const essayOrientation = essay.cover_url
    ? naturalOrientations[`essay:${essay.id}`] ??
      inferOrientationFromAspect(essay.aspect_ratio) ??
      "portrait"
    : "portrait";
  const isEssayLandscape = Boolean(essay.cover_url && essayOrientation === "landscape");

  const essayCard = (
    <motion.div
      key="edition-essay"
      layout="position"
      transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.78 }}
      data-edition-slot="essay"
      onPointerDown={(e) => startSlotDrag("essay", e)}
      onPointerMove={handleGlowPointerMove}
      onClickCapture={(e) => {
        if (justSwappedRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={cn(
        "glow-card group/ed relative overflow-hidden rounded-[22px] bg-card shadow-card select-none",
        !isEssayLandscape && "flex flex-col sm:flex-row",
        photo && "cursor-grab active:cursor-grabbing",
        draggingSlot === "essay" && "opacity-55 ring-2 ring-dashed ring-accent/60",
        dragHoverSlot === "essay" && "ring-2 ring-accent",
        !photo && "lg:col-span-2",
      )}
    >
      <GlowBorder variant={isEssayLandscape ? "inverted" : "default"} />

      {photo && (
        <span
          aria-hidden
          className="pointer-events-none absolute right-3 top-3 z-20 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 font-mono text-[9.5px] text-white/90 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover/ed:opacity-100"
        >
          <GripVertical className="size-3" />
          <span>拖动换位</span>
        </span>
      )}

      {isEssayLandscape && essay.cover_url ? (
        /* 横图封面：完整保留横向比例绝不裁成竖图 + 底部半透明毛玻璃文字悬浮 */
        <button
          type="button"
          onClick={() => open(essay)}
          aria-label={`打开文章《${essay.title}》`}
          className="relative block w-full overflow-hidden bg-card text-left"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            style={coverPosition(essay.meta)}
            src={essay.cover_url}
            alt={essay.title}
            onLoad={(e) => recordImageOrientation(`essay:${essay.id}`, e)}
            className="pointer-events-none block h-auto max-h-[460px] w-full object-cover transition-transform duration-700 ease-out group-hover/ed:scale-[1.03]"
          />
          
          <div className="relative border-t border-subtle bg-card p-5 text-ink sm:p-6">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              <span className="text-accent">FEATURED ESSAY</span>
              <span>·</span>
              <span>{essay.created_at.slice(0, 10)}</span>
              {essay.reading_minutes > 0 && (
                <>
                  <span>·</span>
                  <span>{essay.reading_minutes} MIN</span>
                </>
              )}
            </div>
            <h3 className="mt-2 font-serif text-xl font-bold leading-snug tracking-wide text-ink [text-wrap:balance] sm:text-2xl">
              {essay.title}
            </h3>
            {essay.excerpt && (
              <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-6 text-muted">
                {essay.excerpt}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {essay.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-subtle bg-canvas px-2.5 py-0.5 font-mono text-[10px] text-muted"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-accent transition-transform duration-300 group-hover/ed:translate-x-0.5">
                <span>阅读全文</span>
                <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </div>
        </button>
      ) : (
        /* 竖图 / 杂志自动封面：保持竖向比例左右分栏，绝不把竖图剪成横图 */
        <>
          <button
            type="button"
            onClick={() => open(essay)}
            aria-label={`打开文章《${essay.title}》`}
            className="relative flex w-full shrink-0 items-center justify-center overflow-hidden bg-canvas text-left sm:w-[44%] sm:min-w-[190px]"
          >
            {essay.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                style={coverPosition(essay.meta)}
            src={essay.cover_url}
                alt={essay.title}
                onLoad={(e) => recordImageOrientation(`essay:${essay.id}`, e)}
                className="pointer-events-none block h-auto max-h-[460px] w-full object-cover transition-transform duration-700 ease-out group-hover/ed:scale-[1.03]"
              />
            ) : (
              <div className="aspect-[3/4] w-full">
                <AutoEditorialCover
                  template={essay.cover_template}
                  title={essay.title}
                  excerpt={essay.excerpt}
                  date={essay.created_at}
                  tags={essay.tags}
                  issue={essayIssue}
                  readingMinutes={essay.reading_minutes}
                />
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => open(essay)}
            className="flex flex-1 flex-col justify-between p-5 text-left sm:p-6"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 pr-20 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                <span className="text-accent">FEATURED ESSAY</span>
                <span>·</span>
                <span>{essay.created_at.slice(0, 10)}</span>
                {essay.reading_minutes > 0 && (
                  <>
                    <span>·</span>
                    <span>{essay.reading_minutes} MIN</span>
                  </>
                )}
              </div>
              <h3 className="mt-3 font-serif text-2xl font-bold leading-snug tracking-wide text-ink [text-wrap:balance] sm:text-[26px]">
                {essay.title}
              </h3>
              {essay.excerpt && (
                <p className="mt-3 line-clamp-3 text-[14px] leading-7 text-muted">
                  {essay.excerpt}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-subtle pt-4">
              <div className="flex flex-wrap gap-1.5">
                {essay.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-subtle bg-canvas/70 px-2.5 py-0.5 font-mono text-[10px] text-muted"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-accent transition-transform duration-300 group-hover/ed:translate-x-0.5">
                <span>阅读全文</span>
                <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </button>
        </>
      )}
    </motion.div>
  );

  // 精选影像卡片：同样完整保留原图横/竖比例，不裁切，底部悬浮半透明地点与日期标签
  const photoCard = photo ? (
    <motion.div
      key="edition-photo"
      layout="position"
      transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.78 }}
      data-edition-slot="photo"
      onPointerDown={(e) => startSlotDrag("photo", e)}
      onPointerMove={handleGlowPointerMove}
      onClickCapture={(e) => {
        if (justSwappedRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={cn(
        "glow-card group/plate relative overflow-hidden rounded-[22px] bg-[#0B0B10] shadow-card select-none cursor-grab active:cursor-grabbing",
        draggingSlot === "photo" && "opacity-55 ring-2 ring-dashed ring-accent/60",
        dragHoverSlot === "photo" && "ring-2 ring-accent",
      )}
    >
      <GlowBorder variant="inverted" />
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-3 z-20 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 font-mono text-[9.5px] text-white/90 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover/plate:opacity-100"
      >
        <GripVertical className="size-3" />
        <span>拖动换位</span>
      </span>

      <button
        type="button"
        onClick={() => open(photo)}
        aria-label={photo.title}
        className="relative flex w-full items-center justify-center bg-[#0B0B10] text-left"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          style={coverPosition(photo.meta)}
            src={photo.cover_url}
          alt={photo.title}
          onLoad={(e) => recordImageOrientation(`photo:${photo.id}`, e)}
          className="pointer-events-none block h-auto max-h-[520px] w-full object-contain transition-transform duration-700 ease-out group-hover/plate:scale-[1.02]"
        />
        <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-full border border-white/15 bg-black/45 px-4 py-2 text-white backdrop-blur-md sm:inset-x-4 sm:bottom-4">
          <p className="truncate font-mono text-[11px] tracking-[0.14em] text-white/90">
            {photo.location || photo.title}
            <span className="mx-2 opacity-55">/</span>
            {photo.created_at.slice(0, 10)}
          </p>
        </div>
      </button>
    </motion.div>
  ) : null;

  return (
    <section
      data-edition-dropzone="true"
      aria-label="每月选刊与精选展示"
      className={cn(
        "relative mb-10 rounded-[26px] border-b border-subtle pb-8 pt-2 transition-all duration-300",
        canDropEntry &&
          "border-2 border-dashed border-accent bg-accent/[0.06] p-4 shadow-[0_0_36px_color-mix(in_srgb,var(--accent)_18%,transparent)]",
      )}
    >
      {/* 拖拽投放提示条 */}
      <AnimatePresence>
        {canDropEntry && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mb-3 flex items-center justify-center gap-2 rounded-full border border-accent/45 bg-card/95 px-4 py-1.5 font-mono text-[11.5px] text-accent shadow-md"
          >
            <Sparkles className="size-3.5" />
            <span>松手将《{dropHoverEntry.title}》放到此处精选展示</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 顶部控制栏：期号翻页 + 自选展示 + 左右互换 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
          <span className="text-accent">
            VOL. {String(Math.max(1, issues.length - page)).padStart(2, "0")}
          </span>
          <span>/</span>
          <span>{month ? month.replace("-", " · ") : "CURATED"}</span>
          {issues.length > 1 && (
            <span className="ml-1 inline-flex items-center gap-0.5">
              <button
                type="button"
                aria-label="上一期"
                disabled={page >= issues.length - 1}
                onClick={() => setPage((p) => Math.min(issues.length - 1, p + 1))}
                className="grid size-6 place-items-center rounded-full border border-subtle text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-30"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="下一期"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="grid size-6 place-items-center rounded-full border border-subtle text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-30"
              >
                <ChevronRight size={14} />
              </button>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saveNote && (
            <span className="font-mono text-[11px] text-accent">{saveNote}</span>
          )}

          {photo && (
            <button
              type="button"
              onClick={() =>
                persistConfig({ ...config, swap_sides: !config.swap_sides }, "已调换左右位置")
              }
              title="也可以直接按住卡片拖动换位"
              className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] text-muted hover:border-accent/45 hover:text-ink"
            >
              <ArrowLeftRight className="size-3 text-accent" />
              <span className="hidden sm:inline">左右互换</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className={cn(
              "liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] transition-colors",
              pickerOpen
                ? "border-accent/60 bg-accent/15 text-accent"
                : "text-muted hover:border-accent/45 hover:text-ink",
            )}
          >
            <SlidersHorizontal className="size-3 text-accent" />
            <span>选择展示内容</span>
          </button>

          {hasCustomConfig && (
            <button
              type="button"
              onClick={() => persistConfig({}, "已恢复默认选刊")}
              title="恢复按月份自动选刊"
              className="liquid-glass-surface liquid-glass-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] text-muted hover:border-accent/45 hover:text-ink"
            >
              <RotateCcw className="size-3" />
              <span className="hidden sm:inline">恢复默认</span>
            </button>
          )}
        </div>
      </div>

      {/* 内联策展选择器：自由挑选展示的随笔、影像、闪念 */}
      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="mb-5 overflow-hidden"
          >
            <div className="rounded-[20px] border border-accent/30 bg-card/95 p-4 shadow-card backdrop-blur-xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: "essay", label: "主推随笔", icon: PenLine, count: allEssays.length },
                      { key: "photo", label: "精选影像", icon: ImageIcon, count: allPhotos.length },
                      { key: "thought", label: "底部金句", icon: Quote, count: allThoughts.length },
                    ] as const
                  ).map(({ key, label, icon: Icon, count }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPickerTab(key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] transition-colors",
                        pickerTab === key
                          ? "border-accent/60 bg-accent/15 text-ink"
                          : "border-subtle text-muted hover:text-ink",
                      )}
                    >
                      <Icon className="size-3 text-accent" />
                      <span>{label}</span>
                      <span className="font-mono text-[10px] opacity-65">{count}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="hidden md:inline">提示：也可以直接把下方画廊卡片拖到这里替换</span>
                  <button
                    type="button"
                    aria-label="关闭选择器"
                    onClick={() => setPickerOpen(false)}
                    className="grid size-7 place-items-center rounded-full border border-subtle text-muted hover:text-ink"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>

              {pickerTab === "essay" && (
                <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => persistConfig({ ...config, essay_slug: null }, "随笔已恢复当期默认")}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-[12.5px] transition-colors",
                      !config.essay_slug
                        ? "border-accent bg-accent/12 text-ink"
                        : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <Sparkles className="size-4 shrink-0 text-accent" />
                    <span className="flex-1 truncate">跟随当期默认随笔</span>
                    {!config.essay_slug && <Check className="size-3.5 text-accent" />}
                  </button>
                  {allEssays.map((item) => {
                    const selected = config.essay_slug === item.slug;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          persistConfig({ ...config, essay_slug: item.slug }, `主推随笔已设为《${item.title}》`)
                        }
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors",
                          selected
                            ? "border-accent bg-accent/12 text-ink"
                            : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                        )}
                      >
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-canvas">
                          {item.cover_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.cover_url} alt={item.title} className="size-full object-cover" />
                          ) : (
                            <AutoEditorialCover
                              template={item.cover_template}
                              title={item.title}
                              date={item.created_at}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-serif text-[13px] font-semibold text-ink">{item.title}</p>
                          <p className="font-mono text-[10px] text-muted">{item.created_at.slice(0, 10)}</p>
                        </div>
                        {selected && <Check className="size-3.5 shrink-0 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {pickerTab === "photo" && (
                <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  <button
                    type="button"
                    onClick={() =>
                      persistConfig({ ...config, photo_slug: null, hide_photo: false }, "影像已恢复当期默认")
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-[12.5px] transition-colors",
                      !config.photo_slug && !config.hide_photo
                        ? "border-accent bg-accent/12 text-ink"
                        : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <Sparkles className="size-4 shrink-0 text-accent" />
                    <span className="flex-1 truncate">跟随当期默认影像</span>
                    {!config.photo_slug && !config.hide_photo && <Check className="size-3.5 text-accent" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistConfig({ ...config, hide_photo: true }, "已隐藏精选影像位")
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-[12.5px] transition-colors",
                      config.hide_photo
                        ? "border-accent bg-accent/12 text-ink"
                        : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <EyeOff className="size-4 shrink-0 text-muted" />
                    <span className="flex-1 truncate">不展示影像位</span>
                    {config.hide_photo && <Check className="size-3.5 text-accent" />}
                  </button>
                  {allPhotos.map((item) => {
                    const selected = !config.hide_photo && config.photo_slug === item.slug;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          persistConfig(
                            { ...config, photo_slug: item.slug, hide_photo: false },
                            `精选影像已设为《${item.title}》`,
                          )
                        }
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors",
                          selected
                            ? "border-accent bg-accent/12 text-ink"
                            : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.cover_url}
                          alt={item.title}
                          className="size-10 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-serif text-[13px] font-semibold text-ink">
                            {item.location || item.title}
                          </p>
                          <p className="font-mono text-[10px] text-muted">{item.created_at.slice(0, 10)}</p>
                        </div>
                        {selected && <Check className="size-3.5 shrink-0 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {pickerTab === "thought" && (
                <div className="grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  <button
                    type="button"
                    onClick={() =>
                      persistConfig({ ...config, thought_slug: null, hide_thought: false }, "金句已恢复当期默认")
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-[12.5px] transition-colors",
                      !config.thought_slug && !config.hide_thought
                        ? "border-accent bg-accent/12 text-ink"
                        : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <Sparkles className="size-4 shrink-0 text-accent" />
                    <span className="flex-1 truncate">跟随当期默认金句</span>
                    {!config.thought_slug && !config.hide_thought && <Check className="size-3.5 text-accent" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistConfig({ ...config, hide_thought: true }, "已隐藏底部金句")
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-[12.5px] transition-colors",
                      config.hide_thought
                        ? "border-accent bg-accent/12 text-ink"
                        : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                    )}
                  >
                    <EyeOff className="size-4 shrink-0 text-muted" />
                    <span className="flex-1 truncate">不展示底部金句</span>
                    {config.hide_thought && <Check className="size-3.5 text-accent" />}
                  </button>
                  {allThoughts.map((item) => {
                    const selected = !config.hide_thought && config.thought_slug === item.slug;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          persistConfig(
                            { ...config, thought_slug: item.slug, hide_thought: false },
                            "已更新底部精选金句",
                          )
                        }
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors",
                          selected
                            ? "border-accent bg-accent/12 text-ink"
                            : "border-subtle text-muted hover:border-accent/40 hover:text-ink",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 font-serif text-[12.5px] text-ink">
                            {item.excerpt || item.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-muted">{item.created_at.slice(0, 10)}</p>
                        </div>
                        {selected && <Check className="size-3.5 shrink-0 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 主展台：保持图片原始横/竖比例（items-start 避免被相邻卡片拉变形） */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {config.swap_sides ? (
          <>
            {photoCard}
            {essayCard}
          </>
        ) : (
          <>
            {essayCard}
            {photoCard}
          </>
        )}
      </div>

      {/* 底部精选闪念金句：行楷书法字体 */}
      {thought && (
        <button
          type="button"
          onClick={() => open(thought)}
          className="mx-auto mt-7 block max-w-3xl text-center text-ink/90 transition-colors hover:text-accent"
        >
          <span
            style={{
              fontFamily:
                '"Xingkai SC", "STXingkai", "FZXingKai-S04S", var(--font-xingkai), "Kaiti SC", "STKaiti", serif',
              WebkitTextStroke: "0.35px currentColor",
            }}
            className="font-xingkai line-clamp-4 text-[clamp(20px,2.35vw,32px)] font-bold leading-[1.8] tracking-[0.06em]"
          >
            {thought.excerpt || thought.title}
          </span>
          <span className="mt-2 block font-mono text-xs text-accent">展开这段闪念 ↗</span>
        </button>
      )}
    </section>
  );
}
