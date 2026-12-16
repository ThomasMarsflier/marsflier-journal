"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Loader2, MessageSquareText, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ElasticDrawerCurve } from "@/components/common/ElasticDrawer";
import { useSensory } from "@/components/providers/SensoryProvider";
import { TYPE_LABEL } from "@/lib/mock-data";
import type { Entry } from "@/lib/types";

interface SourceRef {
  slug: string;
  title: string;
  type: Entry["type"];
  excerpt: string;
}

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[];
}

const STARTER_PROMPTS = [
  "我过去写过哪些关于自由与秩序的思考？",
  "从我的随笔里挑 3 句适合做金句海报的句子",
  "总结一下我最近写的随笔核心主题",
];

export function AskGardenDrawer({
  open,
  entries,
  onClose,
  onSelectEntry,
}: {
  open: boolean;
  entries: Entry[];
  onClose: () => void;
  onSelectEntry: (entry: Entry) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const turnSeqRef = useRef(0);
  const { playSound } = useSensory();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  useEffect(() => {
    if (!open) return;
    playSound("drawer");
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, playSound]);

  const ask = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    const userTurn: ChatTurn = { id: `u-${++turnSeqRef.current}`, role: "user", content: q };
    setTurns((prev) => [...prev, userTurn]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/ask-garden", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = (await res.json()) as {
        answer?: string;
        sources?: SourceRef[];
        error?: string;
      };
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${++turnSeqRef.current}`,
          role: "assistant",
          content: data.answer || data.error || "暂时无法回答，请稍后再试。",
          sources: data.sources ?? [],
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${++turnSeqRef.current}`,
          role: "assistant",
          content: "网络异常，暂时无法连接站内知识库。",
        },
      ]);
    } finally {
      setLoading(false);
      window.setTimeout(() => {
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        });
      }, 60);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="问问过去的自己"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-surface relative z-10 flex h-dvh w-full max-w-[460px] flex-col border-l border-subtle shadow-2xl"
          >
            <ElasticDrawerCurve fillClassName="fill-card/95" />
            {/* 顶栏 */}
            <header className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full bg-accent/15 text-accent">
                  <MessageSquareText className="size-4" strokeWidth={1.7} />
                </span>
                <div>
                  <h2 className="font-serif text-[16px] font-bold text-ink">问问过去的自己</h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                    Ask My Garden · {entries.length} Notes Indexed
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭对话抽屉"
                className="grid size-8 place-items-center rounded-full border border-subtle bg-card text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </header>

            {/* 对话内容区 */}
            <div
              ref={scrollRef}
              data-lenis-prevent
              className="flex-1 space-y-4 overflow-y-auto p-5"
            >
              {turns.length === 0 ? (
                <div className="space-y-4 pt-6">
                  <div className="rounded-[18px] border border-subtle bg-card/75 p-4 text-[13px] leading-6 text-muted">
                    <p className="flex items-center gap-1.5 font-serif text-[15px] font-bold text-ink">
                      <Sparkles className="size-4 text-accent" />
                      只读你自己的数字花园
                    </p>
                    <p className="mt-1.5">
                      向它提问你写过的观点、关键词或情绪记忆，它会直接从你的历史随笔与闪念中召回并引用原文。
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                      Try Asking · 试试这样问
                    </p>
                    {STARTER_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void ask(q)}
                        className="block w-full rounded-[14px] border border-subtle bg-card/70 px-3.5 py-2.5 text-left text-[12.5px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={turn.role === "user" ? "flex justify-end" : "space-y-2.5"}
                  >
                    <div
                      className={
                        turn.role === "user"
                          ? "max-w-[85%] rounded-[18px] bg-accent px-4 py-2.5 text-[13.5px] leading-relaxed text-[#171412]"
                          : "rounded-[18px] border border-subtle bg-card/90 px-4 py-3.5 text-[13.5px] leading-7 text-ink whitespace-pre-wrap"
                      }
                    >
                      {turn.content}
                    </div>

                    {turn.sources && turn.sources.length > 0 && (
                      <div className="space-y-1.5 pl-1">
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted">
                          Referenced Entries · 引用来源
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {turn.sources.map((src) => {
                            const matched = entries.find((e) => e.slug === src.slug);
                            return (
                              <button
                                key={src.slug}
                                type="button"
                                onClick={() => {
                                  if (matched) {
                                    onClose();
                                    onSelectEntry(matched);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 text-[11px] text-accent hover:bg-accent hover:text-[#171412]"
                              >
                                <span className="opacity-75">{TYPE_LABEL[src.type]}</span>
                                <span className="max-w-[180px] truncate">{src.title}</span>
                                <ArrowUpRight className="size-3" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-3.5 py-2 text-[12px] text-muted">
                  <Loader2 className="size-3.5 animate-spin text-accent" />
                  <span>正在翻阅你的数字花园…</span>
                </div>
              )}
            </div>

            {/* 底部输入框（适配 iPhone 底部安全区） */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="border-t border-subtle p-4 pb-[max(16px,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="问问过去的自己…"
                  className="flex-1 rounded-full border border-subtle bg-canvas px-4 py-2 text-[13px] text-ink placeholder:text-muted/65 focus:border-accent/55 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="发送"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-[#171412] transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  <Send className="size-4" strokeWidth={1.8} />
                </button>
              </div>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
