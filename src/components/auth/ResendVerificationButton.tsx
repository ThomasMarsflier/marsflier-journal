"use client";

import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface ResendVerificationButtonProps {
  email: string;
  initialCooldown?: number;
}

/**
 * 重新发送注册验证邮件按钮（带 60 秒防刷冷却倒计时）
 */
export function ResendVerificationButton({
  email,
  initialCooldown = 0,
}: ResendVerificationButtonProps) {
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    const trimmed = email.trim();
    if (!trimmed || sending || cooldown > 0) return;

    const supabase = createClient();
    if (!supabase) {
      setFeedback({ ok: false, text: "未连接认证服务" });
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: trimmed,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("rate") || lower.includes("limit") || lower.includes("seconds")) {
          setFeedback({
            ok: false,
            text: "发送过于频繁，请稍等 1 分钟后再试（免费邮局有每小时频控）。",
          });
        } else {
          setFeedback({ ok: false, text: error.message });
        }
        return;
      }

      setCooldown(60);
      setFeedback({ ok: true, text: "已重新发送验证邮件，请检查收件箱及垃圾箱。" });
    } finally {
      setSending(false);
    }
  };

  if (!email.trim()) return null;

  return (
    <div className="mt-2.5 flex flex-col gap-1.5 border-t border-current/15 pt-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] opacity-80">没收到或链接过期？</span>
        <button
          type="button"
          onClick={() => {
            void handleResend();
          }}
          disabled={sending || cooldown > 0}
          className="inline-flex items-center gap-1 rounded-full border border-current/30 bg-card/60 px-2.5 py-1 text-[11.5px] font-medium transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-55"
        >
          {sending ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <RefreshCw className="size-3" />
          )}
          <span>{cooldown > 0 ? `${cooldown}s 后可重发` : "重新发送验证邮件"}</span>
        </button>
      </div>

      {feedback && (
        <p
          className={`flex items-center gap-1 text-[11.5px] ${
            feedback.ok ? "text-emerald-600 dark:text-emerald-300" : "text-red-500 dark:text-red-300"
          }`}
        >
          {feedback.ok && <CheckCircle2 className="size-3 shrink-0" />}
          <span>{feedback.text}</span>
        </p>
      )}
    </div>
  );
}
