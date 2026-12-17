"use client";
import { coverPosition } from "@/lib/entry-access";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  BookOpen,
  Camera,
  Check,
  Clock,
  Disc3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  MapPin,
  Share2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CollectionMetaPlaque } from "@/components/common/CollectionMetaPlaque";
import { ReadingPreferences } from "@/components/common/ReadingPreferences";
import { isPublicEntry } from "@/lib/entry-access";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import { ClipButton } from "@/components/site/ClippingControls";
import { EntryEngagement } from "@/components/entry/EntryEngagement";
import {
  ArticleTOC,
  BacklinksSection,
  ReadingProgressBar,
  RelatedEntries,
} from "@/components/common/ReadingEnhancements";
import { AutoEditorialCover } from "@/components/gallery/AutoEditorialCover";
import { RatingStars } from "@/components/gallery/EntryCard";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { PosterExportModal } from "@/components/share/PosterExportModal";
import { SelectionQuoteBar } from "@/components/share/SelectionQuoteBar";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { extractMarkdownHeadings, pickRelatedEntries } from "@/lib/markdown-toc";
import { findBacklinks } from "@/lib/wikilinks";
import { EASE, formatDate } from "@/lib/motion";
import type { Entry, MediaKind } from "@/lib/types";

interface ReadingModalProps {
  entry: Entry | null;
  allEntries?: Entry[];
  issueNumber?: number;
  onSelectEntry?: (entry: Entry) => void;
  onOpenReaderPass?: () => void;
  onClose: () => void;
}

const MEDIA_KIND_LABEL: Record<MediaKind, { label: string; icon: typeof BookOpen }> = {
  book: { label: "书 · BOOK", icon: BookOpen },
  film: { label: "影 · FILM", icon: Film },
  music: { label: "音 · MUSIC", icon: Disc3 },
};

export function ReadingModal({
  entry,
  allEntries = [],
  issueNumber,
  onSelectEntry,
  onOpenReaderPass,
  onClose,
}: ReadingModalProps) {
  const lenis = useLenis();
  const { user, isBookmarked, toggleBookmark } = useReaderAuth();
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterQuote, setPosterQuote] = useState("");
  const [result, setResult] = useState<{
    entry: Entry;
    userId: string;
    content: string | null;
  } | null>(null);

  // 每次打开都通过服务端校验，避免把预览或其他账号的缓存当成全文。
  useEffect(() => {
    if (!entry || (!user && !isPublicEntry(entry))) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch(`/api/entries/${encodeURIComponent(entry.slug)}`, { signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load entry");
        const data = await res.json();
        if (typeof data.content !== "string") throw new Error("Invalid entry");
        if (!signal.aborted) setResult({ entry, userId: user?.id ?? "public", content: data.content });
      })
      .catch(() => {
        if (!signal.aborted) setResult({ entry, userId: user?.id ?? "public", content: null });
      });
    return () => controller.abort();
  }, [entry, user]);

  if (result && (result.entry !== entry || result.userId !== (user?.id ?? "public"))) setResult(null);
  const current = result && result.entry === entry && result.userId === (user?.id ?? "public") ? result : null;
  const resolvedContent = current?.content ?? "";
  const isLoadingContent = Boolean(entry && (user || isPublicEntry(entry)) && !current);

  const headings = useMemo(
    () => (resolvedContent ? extractMarkdownHeadings(resolvedContent) : []),
    [resolvedContent],
  );
  const related = useMemo(
    () => (entry ? pickRelatedEntries(entry, allEntries, 2) : []),
    [entry, allEntries],
  );
  const backlinks = useMemo(
    () => (entry ? findBacklinks(entry, allEntries) : []),
    [entry, allEntries],
  );

  // 切换延伸阅读文章时自动回到正文顶部
  useEffect(() => {
    if (entry && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [entry]);

  // 暂停 Lenis 并锁定页面滚动，监听 ESC 退出
  useEffect(() => {
    if (!entry) return;

    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !posterOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      lenis?.start();
    };
  }, [entry, lenis, onClose, posterOpen]);

  const copied = Boolean(entry && copiedSlug === entry.slug);

  const handleCopyShare = async () => {
    if (!entry) return;
    const shareUrl = `${window.location.origin}/entry/${entry.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(entry.slug);
      window.setTimeout(() => {
        setCopiedSlug((prev) => (prev === entry.slug ? null : prev));
      }, 2000);
    } catch {
      /* 剪贴板不可用时静默忽略 */
    }
  };

  return (
    <AnimatePresence>
      {entry && (user || isPublicEntry(entry)) && (
        <div
          key="reading-modal-layer"
          role="dialog"
          aria-modal="true"
          aria-label={entry.title}
          className="fixed inset-0 z-40 flex items-end justify-center p-0 [perspective:1800px] sm:items-center sm:p-6 md:p-10"
        >
          {/* 毛玻璃暗色遮罩 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, ease: EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-md dark:bg-black/70"
          />

          {/* 3D 旋转翻面展开阅读卡片 */}
          <motion.article
            key={entry.id}
            initial={{ opacity: 0, rotateY: -94, rotateX: 5, scale: 0.82 }}
            animate={{ opacity: 1, rotateY: 0, rotateX: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: 88, rotateX: -4, scale: 0.84 }}
            transition={{
              type: "spring",
              stiffness: 205,
              damping: 25,
              mass: 0.92,
              opacity: { duration: 0.28, ease: EASE },
            }}
            style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
            onClick={(e) => e.stopPropagation()}
            className="reading-modal relative z-10 flex max-h-[93dvh] w-full max-w-[810px] flex-col overflow-hidden rounded-t-[26px] border border-subtle bg-card shadow-2xl backdrop-blur-2xl sm:max-h-[88dvh] sm:rounded-[28px]"
          >
            {/* 翻面瞬间掠过的斜向反光高光 */}
            <motion.div
              aria-hidden
              initial={{ x: "-120%", opacity: 0.55 }}
              animate={{ x: "140%", opacity: 0 }}
              transition={{ duration: 0.78, ease: EASE }}
              className="pointer-events-none absolute inset-y-0 left-0 z-30 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
            {/* 顶部固定工具栏 */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-subtle bg-card/70 px-4 py-3 backdrop-blur-xl sm:gap-3 sm:px-8 sm:py-3.5">
              <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
                <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">
                  {COLLECTION_MAP[resolveEntryCollection(entry)].title}
                </span>
                <span className="font-mono text-[11.5px] text-muted">
                  {formatDate(entry.created_at)}
                </span>
                {entry.type === "essay" && (
                  <span className="hidden items-center gap-1 font-mono text-[11px] text-muted sm:inline-flex">
                    <span>·</span>
                    <Clock className="size-3" strokeWidth={1.6} />
                    <span>{entry.reading_minutes} min</span>
                  </span>
                )}
                {entry.type === "photo" && (
                  <span className="hidden items-center gap-1 truncate font-mono text-[11px] text-muted sm:inline-flex">
                    <span>·</span>
                    <MapPin className="size-3 text-accent" strokeWidth={1.6} />
                    <span className="truncate">{entry.location}</span>
                  </span>
                )}
                {entry.type === "media" && (
                  <span className="hidden truncate font-mono text-[11px] text-muted sm:inline">
                    · {entry.creator}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {entry.status==="published"&&isPublicEntry(entry)&&resolveEntryCollection(entry)!=="politics"&&
                  <ClipButton key={entry.id} kind="entry" id={entry.id} onLogin={onOpenReaderPass?()=>{onClose();onOpenReaderPass()}:undefined}/>}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await toggleBookmark(entry.slug);
                    if (res.needsLogin && onOpenReaderPass) {
                      onClose();
                      onOpenReaderPass();
                    }
                  }}
                  title={isBookmarked(entry.slug) ? "取消收藏" : "收藏到访客书签"}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] transition-colors ${
                    isBookmarked(entry.slug)
                      ? "border-accent/50 bg-accent/15 text-accent"
                      : "border-subtle bg-card text-muted hover:border-accent/40 hover:text-ink"
                  }`}
                >
                  <Bookmark
                    className={`size-3.5 ${isBookmarked(entry.slug) ? "fill-accent" : ""}`}
                    strokeWidth={1.6}
                  />
                  <span className="hidden sm:inline">
                    {isBookmarked(entry.slug) ? "已收藏" : "收藏"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPosterQuote(entry.excerpt || entry.title);
                    setPosterOpen(true);
                  }}
                  title="生成分享卡片"
                  className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ImageIcon className="size-3.5" strokeWidth={1.6} />
                  <span className="hidden sm:inline">生成分享卡片</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5 text-emerald-500" strokeWidth={2} />
                      <span className="text-ink">已复制</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="size-3.5" strokeWidth={1.6} />
                      <span className="hidden sm:inline">分享链接</span>
                    </>
                  )}
                </button>

                <Link
                  href={`/entry/${entry.slug}`}
                  aria-label="独立页面打开"
                  className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted transition-colors hover:border-accent/40 hover:text-ink"
                >
                  <ExternalLink className="size-3.5" strokeWidth={1.6} />
                </Link>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭阅读浮层"
                  className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-2.5 py-1.5 text-muted transition-colors hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <X className="size-4" strokeWidth={1.6} />
                  <kbd className="hidden font-mono text-[10px] opacity-65 sm:inline">ESC</kbd>
                </button>
              </div>
            </header>

            {/* 极细燕麦色阅读进度条 */}
            <ReadingProgressBar containerRef={scrollBodyRef} className="shrink-0" />

            {/* 可滚动杂志正文区 */}
            <div
              ref={scrollBodyRef}
              data-lenis-prevent
              className="flex-1 overflow-y-auto px-5 py-6 pb-[calc(28px+env(safe-area-inset-bottom))] sm:px-12 sm:py-6"
            >
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08, ease: EASE }}
                className="mx-auto max-w-[680px]"
              >
                <ModalEntryHeader entry={entry} issueNumber={issueNumber} />

                <div className="my-4 h-px bg-[var(--border-subtle)]" />

                {user || isPublicEntry(entry) ? (
                  <>
                    <ArticleTOC headings={headings} containerRef={scrollBodyRef} mode="modal" />

                    <CollectionMetaPlaque
                      collection={resolveEntryCollection(entry)}
                      meta={entry.meta}
                    />

                    <ReadingPreferences slug={entry.slug} containerRef={scrollBodyRef} ready={!isLoadingContent}>
                    <SelectionQuoteBar
                      onCreatePoster={(selected) => {
                        setPosterQuote(selected);
                        setPosterOpen(true);
                      }}
                    >
                      {isLoadingContent ? (
                        <div className="space-y-3 py-6">
                          <div className="h-4 w-3/4 animate-pulse rounded bg-ink/10" />
                          <div className="h-4 w-full animate-pulse rounded bg-ink/10" />
                          <div className="h-4 w-5/6 animate-pulse rounded bg-ink/10" />
                        </div>
                      ) : current?.content === null ? (
                        <p role="alert">正文加载失败，请关闭后重新打开。</p>
                      ) : (
                        <MarkdownViewer
                          content={resolvedContent}
                          dropCap={entry.type === "essay"}
                          allEntries={allEntries}
                          onSelectEntrySlug={
                            onSelectEntry
                              ? (targetSlug) => {
                                  const matched = allEntries.find((e) => e.slug === targetSlug);
                                  if (matched) onSelectEntry(matched);
                                }
                              : undefined
                          }
                        />
                      )}
                    </SelectionQuoteBar>
                    </ReadingPreferences>

                    {/* 精选评论（所有作品开放评论，需创作者在后台审核后精选公开） */}
                    <div className="byline">Marsflier</div>
        <EntryEngagement
                      slug={entry.slug}
                      initialClaps={entry.views_count ?? 0}
                      compact
                    />

                    {/* 双向链接 · 反向引用 */}
                    <BacklinksSection backlinks={backlinks} onSelectEntry={onSelectEntry} />

                    {/* 标签匹配延伸阅读（2 篇） */}
                    <RelatedEntries entries={related} onSelectEntry={onSelectEntry} />
                  </>
                ) : (
                  <div className="my-10 rounded-[22px] border border-accent/30 bg-accent/[0.06] px-6 py-10 text-center">
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-accent">
                      READER PASS REQUIRED
                    </p>
                    <h2 className="mt-3 font-serif text-xl font-bold text-ink">
                      请先登录访客通行证后阅读全文
                    </h2>
                    <p className="mt-2 text-[13px] text-muted">
                      使用邮箱登录或 10 秒免费注册，即可解锁全站所有已发布作品。
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReaderPass?.();
                      }}
                      className="mt-6 inline-flex items-center justify-center rounded-full bg-ink px-6 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
                    >
                      立即登录 / 注册
                    </button>
                  </div>
                )}

                {/* 文末标签与尾花 */}
                <footer className="mt-12 border-t border-subtle pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2">
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-subtle bg-card px-3 py-1 font-mono text-[11px] text-muted"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-accent"
                    >
                      {copied ? "Link Copied ✓" : "Copy Permalink"}
                    </button>
                  </div>

                  <div className="mt-8 text-center font-serif text-sm tracking-[0.6em] text-accent/65">
                    — ❦ —
                  </div>
                </footer>
              </motion.div>
            </div>
          </motion.article>

          <PosterExportModal
            open={posterOpen}
            onClose={() => setPosterOpen(false)}
            title={entry.title}
            quote={posterQuote || entry.excerpt || entry.title}
            slug={entry.slug}
            date={entry.created_at}
            category={COLLECTION_MAP[resolveEntryCollection(entry)].title}
          />
        </div>
      )}
    </AnimatePresence>
  );
}

function ModalEntryHeader({ entry, issueNumber }: { entry: Entry; issueNumber?: number }) {
  if (entry.type === "essay") {
    if (entry.cover_url) {
      const isPortraitLayout =
        entry.collection === "figures" ||
        entry.aspect_ratio === "3:4" ||
        entry.aspect_ratio === "2:3" ||
        entry.aspect_ratio === "9:16";

      if (isPortraitLayout) {
        return (
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-[16px] border border-subtle bg-card shadow-card sm:w-44">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                style={coverPosition(entry.meta)}
            src={entry.cover_url}
                alt={entry.title}
                className="size-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-accent">
                {COLLECTION_MAP[resolveEntryCollection(entry)].title} · {entry.reading_minutes} Min
                Read
              </div>
              <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                {entry.title}
              </h1>
              <p className="mt-3 font-serif text-[16px] leading-relaxed text-muted">
                {entry.excerpt}
              </p>
            </div>
          </div>
        );
      }

      return (
        <div>
          <div className="mb-4 overflow-hidden rounded-[18px] border border-subtle bg-card/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              style={coverPosition(entry.meta)}
            src={entry.cover_url}
              alt={entry.title}
              className="mx-auto max-h-[min(24vh,200px)] w-full object-cover object-[50%_20%]"
            />
          </div>
          <h1 className="font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
            {entry.title}
          </h1>
          <p className="mt-4 font-serif text-lg leading-relaxed text-muted">{entry.excerpt}</p>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="aspect-[3/4] w-28 shrink-0 overflow-hidden rounded-[12px] border border-subtle shadow-card sm:w-32">
          <AutoEditorialCover
            template={entry.cover_template}
            title={entry.title}
            excerpt={entry.excerpt}
            date={entry.created_at}
            tags={entry.tags}
            issue={issueNumber}
            readingMinutes={entry.reading_minutes}
          />
        </div>
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-accent">
            Issue {String(issueNumber ?? 1).padStart(2, "0")} · {entry.reading_minutes} Min Read
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
            {entry.title}
          </h1>
          <p className="mt-3 font-serif text-[16px] leading-relaxed text-muted">{entry.excerpt}</p>
        </div>
      </div>
    );
  }

  if (entry.type === "photo") {
    return (
      <div>
        <div className="overflow-hidden rounded-[18px] border border-subtle bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.original_url || entry.cover_url}
            alt={entry.title}
            className="max-h-[60vh] w-full object-cover [filter:sepia(0.1)_contrast(1.03)]"
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-bold tracking-wide sm:text-3xl">{entry.title}</h1>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 text-accent" strokeWidth={1.6} />
              {entry.location}
            </span>
            {entry.camera && (
              <span className="inline-flex items-center gap-1">
                <Camera className="size-3.5" strokeWidth={1.6} />
                {entry.camera}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (entry.type === "media") {
    const kind = MEDIA_KIND_LABEL[entry.media_kind];
    const KindIcon = kind.icon;
    return (
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <div className="aspect-[3/4] w-32 shrink-0 overflow-hidden rounded-[14px] border border-subtle shadow-card sm:w-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img style={coverPosition(entry.meta)}
            src={entry.cover_url} alt={entry.title} className="size-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.22em] text-accent">
            <KindIcon className="size-3.5" strokeWidth={1.7} />
            <span>{kind.label}</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide">
            {entry.title}
          </h1>
          <p className="mt-1.5 text-sm text-muted">{entry.creator}</p>
          <div className="mt-4 flex items-center gap-3">
            <RatingStars rating={entry.rating} />
            <span className="font-mono text-xs text-muted">{entry.rating.toFixed(1)} / 5.0</span>
          </div>
          <p className="mt-4 border-l-2 border-accent pl-3.5 font-serif text-[16px] leading-relaxed text-ink/90">
            {entry.verdict}
          </p>
        </div>
      </div>
    );
  }

  // thought
  return (
    <div>
      <span aria-hidden className="block font-serif text-5xl leading-none text-accent/45">
        “
      </span>
      <h1 className="mt-2 font-serif text-2xl font-bold leading-snug tracking-wide sm:text-3xl">
        {entry.title}
      </h1>
    </div>
  );
}
