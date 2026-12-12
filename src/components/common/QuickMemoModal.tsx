"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Send, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveEntryAction } from "@/app/admin/actions";
import { EASE } from "@/lib/motion";
import type { Entry } from "@/lib/types";

interface QuickMemoModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (entry: Entry) => void;
}

export function QuickMemoModal({ open, onClose, onCreated }: QuickMemoModalProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => textareaRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    setErrorMsg(null);
    setNeedLogin(false);

    const parsedTags = tagInput
      .split(/[,，\s#]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const now = new Date();
    const slug = `memo-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6)}`;
    const firstLine = trimmed.split("\n")[0].slice(0, 48);

    const res = await saveEntryAction({
      slug,
      card_type: "memo",
      aspect_ratio: "1:1",
      title: firstLine,
      excerpt: trimmed,
      content_md: trimmed,
      cover_url: null,
      cover_template: "editorial-classic",
      tags: parsedTags.length > 0 ? parsedTags : ["闪念"],
      meta: {},
      status: "published",
      is_pinned: false,
    });

    setSaving(false);

    if (res.error) {
      if (res.error.includes("登录") || res.error.includes("授权")) {
        setNeedLogin(true);
      } else {
        setErrorMsg(`发布失败：${res.error}`);
      }
      return;
    }

    if (res.data) {
      const created: Entry = {
        id: res.data.id,
        slug: res.data.slug,
        type: "thought",
        title: res.data.title || firstLine,
        excerpt: res.data.excerpt || trimmed,
        content: res.data.content_md || trimmed,
        created_at: res.data.published_at || res.data.created_at,
        tags: res.data.tags ?? [],
        status: "published",
        aspect_ratio: "1:1",
      };
      onCreated(created);
      setDone(true);
      setText("");
      setTagInput("");
      window.setTimeout(() => {
        setDone(false);
        onClose();
      }, 650);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="灵感速记"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.28, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-surface relative z-10 w-full max-w-[540px] overflow-hidden rounded-[24px] p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-accent" strokeWidth={1.7} />
                <span className="font-serif text-[17px] font-bold text-ink">一秒记闪念</span>
                <kbd className="rounded-md border border-subtle bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted">
                  ⌘J
                </kbd>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭速记"
                className="grid size-7 place-items-center rounded-full text-muted hover:bg-card hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <textarea
              ref={textareaRef}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="记下此刻闪过脑海的一句话、一个观察，或一段书摘…"
              className="w-full resize-none rounded-[16px] border border-subtle bg-canvas/90 p-3.5 font-serif text-[15.5px] leading-7 text-ink placeholder:text-muted/60 focus:border-accent/55 focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="#标签（空格分隔，可选）"
                className="min-w-[160px] flex-1 rounded-full border border-subtle bg-canvas/80 px-3.5 py-1.5 font-mono text-[11.5px] text-ink placeholder:text-muted/60 focus:border-accent/50 focus:outline-none"
              />

              <button
                type="button"
                disabled={saving || !text.trim()}
                onClick={() => void handleSubmit()}
                className="liquid-glass-btn inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[12.5px] text-[#171412] transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : done ? (
                  <Check className="size-3.5" strokeWidth={2.2} />
                ) : (
                  <Send className="size-3.5" strokeWidth={1.8} />
                )}
                <span>{done ? "已入库" : "发布闪念"}</span>
                <kbd className="hidden font-mono text-[10px] opacity-70 sm:inline">⌘↵</kbd>
              </button>
            </div>

            {needLogin && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-[12px] border border-accent/35 bg-accent/10 px-3 py-2 text-[12px] text-ink">
                <span>发布闪念需要管理员登录态。</span>
                <Link
                  href="/login"
                  className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-[#171412]"
                >
                  前往登录 →
                </Link>
              </div>
            )}

            {errorMsg && (
              <p className="mt-2.5 text-[12px] text-red-400">{errorMsg}</p>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
