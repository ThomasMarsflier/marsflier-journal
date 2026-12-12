"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

type RepurposeMode = "threads" | "script" | "xiaohongshu";

const MODES: { key: RepurposeMode; label: string; sub: string }[] = [
  { key: "threads", label: "短帖串", sub: "Threads / X" },
  { key: "script", label: "短视频口播", sub: "抖音旁白稿" },
  { key: "xiaohongshu", label: "图文笔记", sub: "小红书 / 朋友圈" },
];

interface AiRepurposeDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  content: string;
}

export function AiRepurposeDrawer({ open, onClose, title, content }: AiRepurposeDrawerProps) {
  const abortRef = useRef<AbortController | null>(null);
  const [mode, setMode] = useState<RepurposeMode>("threads");
  const [outputs, setOutputs] = useState<Record<RepurposeMode, string>>({
    threads: "",
    script: "",
    xiaohongshu: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const currentText = outputs[mode];

  const blocks = useMemo(() => {
    if (!currentText.trim()) return [];
    return currentText
      .split(/\n---+\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [currentText]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      /* ignore */
    }
  };

  const generate = async (targetMode: RepurposeMode) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setMode(targetMode);
    setLoading(true);
    setError(null);
    setOutputs((prev) => ({ ...prev, [targetMode]: "" }));

    try {
      const res = await fetch("/api/ai/repurpose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, mode: targetMode }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || `生成失败 (${res.status})`);
        setLoading(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        setError("未收到流式响应。");
        setLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setOutputs((prev) => ({ ...prev, [targetMode]: prev[targetMode] + chunk }));
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError("生成过程被中断，请稍后重试。");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          key="ai-repurpose-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="AI 一稿多发改写台"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.36, ease: EASE }}
            data-lenis-prevent
            className="relative z-10 flex h-full w-full max-w-[520px] flex-col border-l border-subtle bg-glass shadow-2xl backdrop-blur-2xl"
          >
            {/* 顶栏 */}
            <header className="flex items-center justify-between border-b border-subtle bg-card/80 px-6 py-4 backdrop-blur-xl">
              <div className="flex items-center gap-2.5">
                <Sparkles className="size-4 text-accent" strokeWidth={1.7} />
                <div>
                  <h2 className="font-serif text-[16px] font-semibold tracking-wide">
                    AI 一稿多发改写台
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    Content Leverage Engine
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  onClose();
                }}
                aria-label="关闭改写台"
                className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted hover:text-ink"
              >
                <X className="size-4" strokeWidth={1.6} />
              </button>
            </header>

            {/* 3 种平台模式切换 */}
            <div className="border-b border-subtle px-6 py-4">
              <div className="grid grid-cols-3 gap-2">
                {MODES.map((m) => {
                  const active = mode === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        setMode(m.key);
                        setError(null);
                      }}
                      className={cn(
                        "rounded-[14px] border px-3 py-2.5 text-left transition-all",
                        active
                          ? "border-accent bg-accent/10 ring-1 ring-accent/25"
                          : "border-subtle bg-card/70 hover:border-accent/40",
                      )}
                    >
                      <div className="font-serif text-[13.5px] font-semibold text-ink">
                        {m.label}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-muted">{m.sub}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void generate(mode)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>正在流式改写…</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="size-3.5" strokeWidth={1.7} />
                      <span>{currentText ? "重新生成" : "开始生成分发文案"}</span>
                    </>
                  )}
                </button>

                {currentText && (
                  <button
                    type="button"
                    onClick={() => void copyText("all", currentText)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-card px-4 py-2 text-[12.5px] text-ink transition-colors hover:border-accent/40"
                  >
                    {copiedKey === "all" ? (
                      <>
                        <Check className="size-3.5 text-emerald-500" />
                        <span>已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" strokeWidth={1.6} />
                        <span>复制全文</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* 生成结果流式展示区 */}
            <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
              {error && (
                <div className="rounded-[14px] border border-red-500/25 bg-red-500/8 px-4 py-3 text-[13px] leading-6 text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              {!currentText && !loading && !error && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Sparkles className="size-7 text-accent/40" strokeWidth={1.4} />
                  <p className="mt-3 font-serif text-[15px] text-ink">
                    保持原作者克制语调，一次写作多端分发
                  </p>
                  <p className="mt-1.5 max-w-xs text-xs leading-6 text-muted">
                    点击上方「开始生成分发文案」，系统将读取当前编辑器的标题与 Markdown 正文进行流式改写。
                  </p>
                </div>
              )}

              {blocks.length > 0 && (
                <div className="space-y-3">
                  {blocks.map((block, idx) => {
                    const key = `${mode}-${idx}`;
                    return (
                      <div
                        key={key}
                        className="group relative rounded-[16px] border border-subtle bg-card p-4 shadow-card"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                            Part {String(idx + 1).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(key, block)}
                            className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
                          >
                            {copiedKey === key ? (
                              <>
                                <Check className="size-3 text-emerald-500" />
                                <span>已复制</span>
                              </>
                            ) : (
                              <>
                                <Copy className="size-3" strokeWidth={1.6} />
                                <span>复制</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="whitespace-pre-wrap font-serif text-[14px] leading-7 text-ink">
                          {block}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
