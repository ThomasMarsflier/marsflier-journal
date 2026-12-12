"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, HandHeart, Loader2, MessageSquarePlus, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { SubscribeInline } from "@/components/common/SubscribeInline";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { EASE, formatDate } from "@/lib/motion";

export interface ApprovedReaction {
  id: string;
  author_name: string;
  content: string;
  created_at: string;
}

interface EntryEngagementProps {
  slug: string;
  initialClaps?: number;
  /** 紧凑模式：用于阅读弹窗与访客作品下方，隐藏鼓掌/订阅行，聚焦精选评论与审核留言 */
  compact?: boolean;
}

export function EntryEngagement({
  slug,
  initialClaps = 0,
  compact = false,
}: EntryEngagementProps) {
  const { user, displayName } = useReaderAuth();
  const [claps, setClaps] = useState(initialClaps);
  const [justClapped, setJustClapped] = useState(false);
  const [reactions, setReactions] = useState<ApprovedReaction[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);

  const [authorNameDraft, setAuthorNameDraft] = useState<string | null>(null);
  const authorName = authorNameDraft ?? (user ? displayName : "");
  const setAuthorName = (val: string) => setAuthorNameDraft(val);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/entries/${encodeURIComponent(slug)}/reactions`)
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data.reactions)) {
          setReactions(data.reactions);
        }
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleClap = async () => {
    setClaps((c) => c + 1);
    setJustClapped(true);
    window.setTimeout(() => setJustClapped(false), 550);

    try {
      const res = await fetch(`/api/entries/${encodeURIComponent(slug)}/clap`, {
        method: "POST",
      });
      const data = await res.json();
      if (typeof data.count === "number") {
        setClaps(data.count);
      }
    } catch {
      /* keep optimistic count */
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || submitting) return;

    setSubmitting(true);
    setSubmitState(null);

    try {
      const res = await fetch(`/api/entries/${encodeURIComponent(slug)}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: authorName.trim() || "匿名读者",
          content: content.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitState({ kind: "err", text: data.error || "提交失败，请稍后重试。" });
        return;
      }

      setAuthorName("");
      setContent("");
      setSubmitState({
        kind: "ok",
        text: data.message || "留言已收到，精选后将在此展示。",
      });
    } catch {
      setSubmitState({ kind: "err", text: "网络异常，请稍后再试。" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="读者互动与精选评论"
      className={
        compact
          ? "mt-6 space-y-5 border-t border-subtle pt-5"
          : "mt-14 space-y-8 border-t border-subtle pt-10"
      }
    >
      {/* 已精选展示的读者留言 */}
      {reactions.length > 0 && (
        <div className="space-y-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-muted">
            Selected Notes · 精选留言 ({reactions.length})
          </p>
          <ul className="space-y-3">
            {reactions.map((item) => (
              <li
                key={item.id}
                className="rounded-[18px] border border-subtle bg-card px-5 py-4 shadow-card"
              >
                <p className="font-serif text-[15px] leading-7 text-ink">{item.content}</p>
                <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-muted">
                  <span>— {item.author_name}</span>
                  <span>{formatDate(item.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 鼓掌 + 写下你的想法 触发行 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!compact ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={handleClap}
            className="group inline-flex items-center gap-2.5 rounded-full border border-subtle bg-card px-5 py-2.5 text-[13.5px] text-ink shadow-card transition-colors hover:border-accent/50"
          >
            <motion.span
              animate={justClapped ? { scale: [1, 1.35, 1], rotate: [0, -10, 0] } : {}}
              transition={{ duration: 0.4, ease: EASE }}
              className="text-accent"
            >
              <HandHeart className="size-4" strokeWidth={1.7} />
            </motion.span>
            <span className="font-serif tracking-wide">鼓掌</span>
            <span className="font-mono text-[12px] text-accent">+{claps}</span>
          </motion.button>
        ) : (
          <span className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
            COMMENTS · 精选评论 ({reactions.length})
          </span>
        )}

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-4 py-2 text-[12.5px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
        >
          <MessageSquarePlus className="size-4" strokeWidth={1.6} />
          <span>{composerOpen ? "收起评论框" : "写下评论"}</span>
        </button>
      </div>

      {/* 折叠留言框 */}
      <AnimatePresence>
        {composerOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            onSubmit={handleSubmitComment}
            className="overflow-hidden"
          >
            <div className="space-y-3 rounded-[20px] border border-subtle bg-card p-5 shadow-card">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="你的称呼（留空即为匿名读者）"
                  maxLength={32}
                  className="rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] text-ink placeholder:text-muted/65 focus:border-accent/50 focus:outline-none sm:w-64"
                />
                <span className="self-center font-mono text-[11px] text-muted">
                  无需登录 · 精选审核后公开
                </span>
              </div>

              <textarea
                rows={3}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="读完这篇，你想到了什么？"
                maxLength={600}
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas p-3.5 text-[14px] leading-7 text-ink placeholder:text-muted/65 focus:border-accent/50 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                {submitState ? (
                  <span
                    className={
                      submitState.kind === "ok"
                        ? "inline-flex items-center gap-1.5 text-[12.5px] text-accent"
                        : "text-[12.5px] text-red-600 dark:text-red-400"
                    }
                  >
                    {submitState.kind === "ok" && <Check className="size-3.5" />}
                    {submitState.text}
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-muted">{content.length} / 600</span>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Send className="size-3.5" strokeWidth={1.6} />
                  )}
                  <span>递交留言</span>
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* 文末邮件订阅（紧凑模式下不重复显示） */}
      {!compact && <SubscribeInline source="entry" variant="editorial" />}
    </section>
  );
}
