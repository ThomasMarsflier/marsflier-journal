"use client";

import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Sparkles,
  UserPlus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ResendVerificationButton } from "@/components/auth/ResendVerificationButton";
import { createClient } from "@/lib/supabase/client";

interface EntryLoginGateProps {
  title: string;
  collectionTitle: string;
  dateLabel: string;
  coverUrl?: string;
  excerpt?: string;
}

/**
 * 独立文章页（/entry/[slug]）未登录拦截门禁
 * 服务端在未登录时不会下发正文内容，仅渲染此优雅登录卡片；
 * 访客完成邮箱登录或注册后自动刷新页面并解锁全文。
 */
export function EntryLoginGate({
  title,
  collectionTitle,
  dateLabel,
  coverUrl,
  excerpt,
}: EntryLoginGateProps) {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setResendEmail(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthError("请填写邮箱和密码");
      return;
    }
    if (authMode === "signup" && password.length < 6) {
      setAuthError("密码至少需要 6 位字符");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setAuthError("当前环境未连接认证服务");
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === "signup") {
        const cleanName = nickname.trim() || trimmedEmail.split("@")[0] || "访客";
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              display_name: cleanName,
              account_role: "reader",
              bookmarks: [],
            },
          },
        });
        if (error) {
          setAuthError(error.message);
          return;
        }
        if (!data.session) {
          setAuthNotice("注册成功！请查收验证邮件，激活后即可登录阅读全文。");
          setResendEmail(trimmedEmail);
          return;
        }
        router.refresh();
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes("email not confirmed")) {
            setAuthError("该邮箱尚未完成验证，请先点击邮件里的确认链接。");
            setResendEmail(trimmedEmail);
          } else {
            setAuthError("邮箱或密码不正确，请重试");
          }
          return;
        }
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-16">
      {/* 极淡封面氛围底图 */}
      {coverUrl && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt=""
            className="size-full scale-110 object-cover opacity-[0.12] blur-2xl"
          />
          <div className="absolute inset-0 bg-canvas/85" />
        </div>
      )}

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card/85 px-3.5 py-1.5 text-[13px] text-muted backdrop-blur-md transition-colors hover:border-accent/45 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.6} />
            <span>返回画廊</span>
          </Link>
        </div>

        <div className="overflow-hidden rounded-[26px] border border-accent/30 bg-card/90 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/12 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
              <KeyRound className="size-3" />
              <span>Reader Pass Required</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              {collectionTitle}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-2xl font-bold leading-snug text-ink">{title}</h1>
          <p className="mt-1.5 font-mono text-[11px] text-muted">{dateLabel}</p>

          {excerpt?.trim() && (
            <section aria-label="文章试读" className="mt-4 border-y border-subtle py-3">
              <p className="font-mono text-[10px] tracking-widest text-accent">PREVIEW · 试读</p>
              <p className="mt-1 whitespace-pre-line font-serif text-[16px] leading-relaxed text-ink">{excerpt}</p>
            </section>
          )}
          <p className="mt-4 rounded-[14px] border border-subtle bg-canvas/70 px-3.5 py-2.5 text-[12.5px] leading-5 text-muted">
            <Sparkles className="mr-1.5 inline size-3.5 text-accent" />
            全文需登录。登录后也可跨设备同步收藏和阅读足迹。
          </p>

          {/* 登录 / 注册双态切换 */}
          <div className="mt-5 grid grid-cols-2 rounded-full border border-subtle bg-canvas/80 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("signin");
                setAuthError(null);
                setAuthNotice(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium transition-all ${
                authMode === "signin"
                  ? "bg-ink text-canvas shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              <LogIn className="size-3.5" />
              <span>邮箱登录</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("signup");
                setAuthError(null);
                setAuthNotice(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium transition-all ${
                authMode === "signup"
                  ? "bg-ink text-canvas shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              <UserPlus className="size-3.5" />
              <span>访客注册</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {authMode === "signup" && (
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                  昵称（可选）
                </span>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="你的称呼"
                    maxLength={24}
                    className="w-full rounded-[13px] border border-subtle bg-canvas/90 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                邮箱地址
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-[13px] border border-subtle bg-canvas/90 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                密码
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="password"
                  required
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === "signup" ? "至少 6 位字符" : "输入登录密码"}
                  className="w-full rounded-[13px] border border-subtle bg-canvas/90 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
                />
              </div>
            </label>

            {authError && (
              <div className="rounded-[12px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-500">
                <p>{authError}</p>
                {resendEmail && <ResendVerificationButton email={resendEmail} />}
              </div>
            )}

            {authNotice && (
              <div className="rounded-[12px] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-[12px] text-emerald-600 dark:text-emerald-400">
                <p className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                  <span>{authNotice}</span>
                </p>
                {resendEmail && (
                  <ResendVerificationButton email={resendEmail} initialCooldown={60} />
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : authMode === "signin" ? (
                <LogIn className="size-3.5" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              <span>{authMode === "signin" ? "登录并解锁全文" : "注册并解锁全文"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
