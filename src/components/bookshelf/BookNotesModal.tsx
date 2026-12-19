"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ExternalLink,
  Feather,
  Image as ImageIcon,
  Loader2,
  Quote,
  X,
} from "lucide-react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { useEffect, useState } from "react";
import type { WeReadHighlightItem, WeReadReviewItem } from "@/app/api/weread/notes/route";
import { PosterExportModal } from "@/components/share/PosterExportModal";
import { EASE } from "@/lib/motion";
import type { WeReadShelfBook } from "@/lib/types";

function formatUnixYMD(sec: number) {
  if (!sec || sec <= 0) return "";
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function BookNotesModal({
  book,
  onClose,
}: {
  book: WeReadShelfBook | null;
  onClose: () => void;
}) {
  const lenis = useLenis();
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retrySeq, setRetrySeq] = useState(0);
  const [brokenCoverId, setBrokenCoverId] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<WeReadHighlightItem[]>([]);
  const [reviews, setReviews] = useState<WeReadReviewItem[]>([]);
  const [posterQuote, setPosterQuote] = useState<string | null>(null);
  const coverBroken = Boolean(book && brokenCoverId === book.bookId);

  useEffect(() => {
    if (!book) return;
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !posterQuote) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);

    const load = async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const res = await fetch(
          `/api/weread/notes?bookId=${encodeURIComponent(book.bookId)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          highlights?: WeReadHighlightItem[];
          reviews?: WeReadReviewItem[];
        };
        if (!cancelled) {
          setHighlights(data.highlights ?? []);
          setReviews(data.reviews ?? []);
        }
      } catch {
        if (!cancelled) {
          setHighlights([]);
          setReviews([]);
          setLoadFailed(true);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      lenis?.start();
    };
  }, [book, lenis, onClose, posterQuote, retrySeq]);

  const readerHref = book?.readerLink || book?.deepLink || null;

  return (
    <AnimatePresence>
      {book && (
        <div
          key="book-notes-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`${book.title} 读书笔记与划线`}
          className="fixed inset-0 z-40 flex items-center justify-center p-3 [perspective:1800px] sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-md dark:bg-black/72"
          />

          <motion.article
            key={book.bookId}
            initial={{ opacity: 0, rotateY: -78, scale: 0.86 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: 72, scale: 0.88 }}
            transition={{ type: "spring", stiffness: 215, damping: 25, mass: 0.9 }}
            style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex max-h-[86dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-[28px] border border-subtle bg-glass shadow-2xl backdrop-blur-2xl"
          >
            {/* 顶栏 */}
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-subtle bg-card/75 px-5 py-4 backdrop-blur-xl sm:px-7">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex aspect-[3/4] w-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-subtle bg-card">
                  {book.cover && !coverBroken ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={book.cover}
                      alt={book.title}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenCoverId(book.bookId)}
                      className="size-full object-cover"
                    />
                  ) : (
                    <BookOpen className="size-4 text-accent/70" strokeWidth={1.6} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                    WeRead Highlights & Notes
                  </p>
                  <h2 className="truncate font-serif text-[18px] font-bold text-ink">
                    {book.title}
                  </h2>
                  <p className="truncate text-[12px] text-muted">{book.author}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {readerHref && (
                  <a
                    href={readerHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted hover:border-accent/45 hover:text-ink"
                  >
                    <BookOpen className="size-3.5 text-accent" strokeWidth={1.7} />
                    <span className="hidden sm:inline">打开阅读</span>
                    <ExternalLink className="size-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭书摘浮层"
                  className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted hover:border-accent/45 hover:text-ink"
                >
                  <X className="size-4" strokeWidth={1.7} />
                </button>
              </div>
            </header>

            {/* 内容区 */}
            <div data-lenis-prevent className="flex-1 space-y-6 overflow-y-auto p-6 sm:p-8">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted">
                  <Loader2 className="size-6 animate-spin text-accent" strokeWidth={1.7} />
                  <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.22em]">
                    Syncing WeRead Notes…
                  </p>
                </div>
              ) : loadFailed ? (
                <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-subtle bg-card/50 px-6 py-16 text-center">
                  <Quote className="size-7 text-accent/65" strokeWidth={1.4} />
                  <p className="mt-4 font-serif text-lg font-semibold text-ink">
                    暂时未能同步微信读书笔记
                  </p>
                  <p className="mt-1.5 max-w-md text-[13px] text-muted">
                    微信读书接口响应较慢或暂不可用，你可以稍后重试，或直接打开原书阅读。
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetrySeq((n) => n + 1)}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-4 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:border-accent/55 hover:text-accent"
                  >
                    重新同步
                  </button>
                </div>
              ) : highlights.length === 0 && reviews.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-subtle bg-card/50 px-6 py-16 text-center">
                  <Quote className="size-7 text-accent/65" strokeWidth={1.4} />
                  <p className="mt-4 font-serif text-lg font-semibold text-ink">
                    这本书还没有同步到划线或想法
                  </p>
                  <p className="mt-1.5 max-w-md text-[13px] text-muted">
                    在微信读书里划下喜欢的句子或写下想法后，重新打开这本书就能直接看到并生成金句海报。
                  </p>
                </div>
              ) : (
                <>
                  {/* 个人想法与点评 */}
                  {reviews.length > 0 && (
                    <section className="space-y-3">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-accent">
                        My Thoughts · 想法与点评 ({reviews.length})
                      </p>
                      <div className="space-y-3">
                        {reviews.map((rv) => (
                          <div
                            key={rv.id}
                            className="rounded-[18px] border border-subtle bg-card/85 p-4 shadow-sm"
                          >
                            {rv.abstract && (
                              <blockquote className="mb-2.5 border-l-2 border-accent/55 pl-3 font-serif text-[13.5px] leading-relaxed text-muted">
                                “{rv.abstract}”
                              </blockquote>
                            )}
                            <p className="text-[14.5px] leading-7 text-ink">{rv.content}</p>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                              <span className="font-mono">
                                {rv.chapterName ? `${rv.chapterName} · ` : ""}
                                {formatUnixYMD(rv.createTime)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPosterQuote(rv.abstract || rv.content)}
                                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/50 hover:text-ink"
                                >
                                  <ImageIcon className="size-3 text-accent" />
                                  <span>金句海报</span>
                                </button>
                                <Link
                                  href={`/admin/editor?quote=${encodeURIComponent(rv.abstract || rv.content)}&book=${encodeURIComponent(book.title)}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/50 hover:text-ink"
                                >
                                  <Feather className="size-3 text-accent" />
                                  <span>引用写随笔</span>
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 划线原文 */}
                  {highlights.length > 0 && (
                    <section className="space-y-3">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">
                        Highlights · 划线摘录 ({highlights.length})
                      </p>
                      <div className="space-y-2.5">
                        {highlights.map((hl) => (
                          <div
                            key={hl.id}
                            className="rounded-[18px] border border-subtle bg-card/80 p-4 transition-colors hover:border-accent/40"
                          >
                            <p className="font-serif text-[15px] leading-7 text-ink">
                              “{hl.text}”
                            </p>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                              <span className="font-mono">
                                {hl.chapterTitle ? `${hl.chapterTitle} · ` : ""}
                                {formatUnixYMD(hl.createTime)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPosterQuote(hl.text)}
                                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/50 hover:text-ink"
                                >
                                  <ImageIcon className="size-3 text-accent" />
                                  <span>金句海报</span>
                                </button>
                                <Link
                                  href={`/admin/editor?quote=${encodeURIComponent(hl.text)}&book=${encodeURIComponent(book.title)}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/50 hover:text-ink"
                                >
                                  <Feather className="size-3 text-accent" />
                                  <span>引用写随笔</span>
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          </motion.article>

          <PosterExportModal
            open={Boolean(posterQuote)}
            onClose={() => setPosterQuote(null)}
            quote={posterQuote ?? ""}
            title={`《${book.title}》`}
            author={book.author}
            category="微信读书划线"
            date={new Date().toISOString()}
            slug={`weread-${book.bookId}`}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
