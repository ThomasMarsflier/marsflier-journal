"use client";

import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { cn } from "@/lib/utils";

interface DiscourseVaultGateProps {
  /** 独立文章页模式会展示返回画廊按钮并在解锁后 router.refresh() */
  mode?: "panel" | "page";
  title?: string;
  onUnlocked?: () => void;
}

export function DiscourseVaultGate({
  mode = "panel",
  title,
  onUnlocked,
}: DiscourseVaultGateProps) {
  const router = useRouter();
  const { user, displayName } = useReaderAuth();
  const [tab, setTab] = useState<"passcode" | "request">("passcode");
  const [passcode, setPasscode] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [reqName, setReqName] = useState(user ? displayName : "");
  const [reqEmail, setReqEmail] = useState(user?.email ?? "");
  const [reqReason, setReqReason] = useState("");
  const [sendingReq, setSendingReq] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || unlocking) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch("/api/discourse/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.error || "密码不正确");
        return;
      }
      onUnlocked?.();
      if (mode === "page") {
        router.refresh();
      }
    } catch {
      setUnlockError("网络异常，请重试");
    } finally {
      setUnlocking(false);
    }
  };

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (sendingReq) return;
    setSendingReq(true);
    setReqFeedback(null);
    try {
      const res = await fetch("/api/discourse/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: reqName.trim() || displayName || "访客",
          email: reqEmail.trim() || user?.email || "",
          reason: reqReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReqFeedback({ ok: false, text: data.error || "申请提交失败" });
        return;
      }
      setReqReason("");
      setReqFeedback({
        ok: true,
        text: data.message || "访问申请已送达创作者后台！",
      });
    } catch {
      setReqFeedback({ ok: false, text: "网络异常，请稍后重试。" });
    } finally {
      setSendingReq(false);
    }
  };

  const card = (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-[26px] border border-accent/30 bg-card/92 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/12 px-3 py-0.5 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
          <Lock className="size-3" />
          <span>DISCOURSE VAULT</span>
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
          PASSCODE PROTECTED
        </span>
      </div>

      <h2 className="mt-4 font-serif text-2xl font-bold leading-snug text-ink">
        {title ? `解锁《${title}》` : "政见专栏 · 凭密码或申请访问"}
      </h2>
      <p className="mt-2 text-[13.5px] leading-6 text-muted">
        本专栏收录创作者关于公共议题、社会观察与个人立场的深度记录，仅对持有访问密码或经创作者批准的读者开放。
      </p>

      {/* 双态切换：输入密码 / 提交访问申请 */}
      <div className="mt-5 grid grid-cols-2 rounded-full border border-subtle bg-canvas/85 p-1 text-[12.5px]">
        <button
          type="button"
          onClick={() => {
            setTab("passcode");
            setUnlockError(null);
          }}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-full py-2 font-medium transition-colors",
            tab === "passcode" ? "bg-ink text-canvas shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          <KeyRound className="size-3.5" />
          <span>输入访问密码</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("request");
            setReqFeedback(null);
          }}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-full py-2 font-medium transition-colors",
            tab === "request" ? "bg-ink text-canvas shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          <Send className="size-3.5" />
          <span>申请访问权限</span>
        </button>
      </div>

      {tab === "passcode" ? (
        <form onSubmit={handleUnlock} className="mt-5 space-y-3.5">
          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              访问密码（Passcode）
            </span>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="password"
                inputMode="numeric"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="请输入 6 位访问密码"
                className="w-full rounded-[14px] border border-subtle bg-canvas py-3 pl-10 pr-4 font-mono text-[15px] tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:text-muted/55 focus:border-accent focus:outline-none"
              />
            </div>
          </label>

          {unlockError && (
            <p className="flex items-start gap-2 rounded-[12px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-500">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{unlockError}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
          >
            {unlocking ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-3.5" />}
            <span>验证密码并解锁政见专栏</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleRequest} className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                你的称呼
              </span>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="怎么称呼你"
                  className="w-full rounded-[12px] border border-subtle bg-canvas py-2 pl-8 pr-3 text-[13px] text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                联系邮箱
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="email"
                  required
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder="接收密码的邮箱"
                  className="w-full rounded-[12px] border border-subtle bg-canvas py-2 pl-8 pr-3 text-[13px] text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              申请说明
            </span>
            <textarea
              rows={3}
              required
              maxLength={400}
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              placeholder="简单介绍一下自己，或说说想阅读政见专栏的原因…"
              className="w-full resize-none rounded-[12px] border border-subtle bg-canvas p-3 text-[13px] leading-6 text-ink focus:border-accent focus:outline-none"
            />
          </label>

          {reqFeedback && (
            <p
              className={cn(
                "flex items-start gap-2 rounded-[12px] border px-3 py-2 text-[12px]",
                reqFeedback.ok
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-red-500/30 bg-red-500/10 text-red-500",
              )}
            >
              {reqFeedback.ok && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />}
              <span>{reqFeedback.text}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={sendingReq}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
          >
            {sendingReq ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-3.5" />}
            <span>向创作者提交访问申请</span>
          </button>
        </form>
      )}
    </div>
  );

  if (mode === "page") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
        <div className="mb-6 w-full max-w-[480px]">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[13px] text-muted hover:border-accent/45 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" />
            <span>返回画廊</span>
          </Link>
        </div>
        {card}
      </div>
    );
  }

  return <div className="py-10">{card}</div>;
}
