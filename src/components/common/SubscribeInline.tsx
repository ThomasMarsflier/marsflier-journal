"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface SubscribeInlineProps {
  source?: "colophon" | "entry";
  variant?: "compact" | "editorial";
  className?: string;
}

export function SubscribeInline({
  source = "colophon",
  variant = "compact",
  className,
}: SubscribeInlineProps) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || state === "loading") return;

    setState("loading");
    setMessage(null);

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source }),
      });
      const data = await res.json();

      if (!res.ok) {
        setState("error");
        setMessage(data.error || "订阅失败，请稍后再试。");
        return;
      }

      setState("done");
      setMessage(data.message || "订阅成功");
      setEmail("");
    } catch {
      setState("error");
      setMessage("网络异常，请稍后再试。");
    }
  };

  if (variant === "editorial") {
    return (
      <div
        className={cn(
          "rounded-[20px] border border-subtle bg-card p-6 shadow-card sm:p-7",
          className,
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-accent">
              Newsletter · 慢速来信
            </p>
            <p className="mt-1 font-serif text-[15.5px] text-ink">
              不定期寄出一封长信，无算法推荐，随时可退订。
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex w-full max-w-sm items-center gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (state !== "idle") setState("idle");
              }}
              placeholder="输入邮箱地址…"
              className="min-w-0 flex-1 rounded-full border border-subtle bg-canvas px-4 py-2 text-[13px] text-ink placeholder:text-muted/70 focus:border-accent/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={state === "loading"}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
            >
              {state === "loading" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : state === "done" ? (
                <Check className="size-3.5" />
              ) : null}
              <span>订阅</span>
            </button>
          </form>
        </div>

        <AnimatePresence>
          {message && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              className={cn(
                "mt-3 text-[12.5px]",
                state === "error" ? "text-red-600 dark:text-red-400" : "text-accent",
              )}
            >
              {message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // compact: 用于第 1 屏社交链接旁
  return (
    <div className={cn("inline-flex flex-col", className)}>
      <form
        onSubmit={handleSubmit}
        className="flex items-center rounded-full border border-subtle bg-glass p-1 pl-3.5 backdrop-blur-xl transition-colors focus-within:border-accent/50"
      >
        <Mail className="mr-2 size-3.5 shrink-0 text-muted" strokeWidth={1.6} />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state !== "idle") setState("idle");
          }}
          placeholder="邮箱订阅更新…"
          className="w-36 bg-transparent text-[12.5px] text-ink placeholder:text-muted/70 focus:outline-none sm:w-44"
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
        >
          {state === "loading" ? (
            <Loader2 className="size-3 animate-spin" />
          ) : state === "done" ? (
            <Check className="size-3" />
          ) : null}
          <span>订阅</span>
        </button>
      </form>

      <AnimatePresence>
        {message && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className={cn(
              "mt-1.5 pl-3 text-[11.5px]",
              state === "error" ? "text-red-600 dark:text-red-400" : "text-accent",
            )}
          >
            {message}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
