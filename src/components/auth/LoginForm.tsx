"use client";

import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ResendVerificationButton } from "@/components/auth/ResendVerificationButton";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { useTheme } from "@/components/providers/ThemeProvider";
import { isAdminUser } from "@/lib/auth/roles";
import { EASE } from "@/lib/motion";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

export function LoginThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={theme === "dark" ? "切换到亮色模式" : "切换到暗夜模式"}
      className="grid size-9 place-items-center rounded-full border border-subtle bg-glass text-muted backdrop-blur-xl transition-colors hover:border-accent/40 hover:text-ink"
    >
      {theme === "dark" ? (
        <Sun className="size-4" strokeWidth={1.6} />
      ) : (
        <Moon className="size-4" strokeWidth={1.6} />
      )}
    </button>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const configured = isSupabaseConfigured();

  const initialTab = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = useState<"signin" | "signup">(initialTab);
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState<string | null>(null);

  const rawRedirect = searchParams.get("redirect") || "";
  const safeRedirect =
    rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setResendEmail(null);

    if (!email.trim() || !password) {
      setError("请填写邮箱与密码。");
      return;
    }

    if (mode === "signup" && password.length < 6) {
      setError("密码至少需要 6 位字符。");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("尚未配置 Supabase 环境变量。");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const cleanName = nickname.trim() || email.trim().split("@")[0];
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              account_role: "reader",
              display_name: cleanName,
              bookmarks: [],
            },
          },
        });

        if (signUpError) {
          if (signUpError.message.toLowerCase().includes("already registered")) {
            setError("该邮箱已经注册过，请直接切换到「邮箱登录」。");
          } else {
            setError(signUpError.message);
          }
          return;
        }

        // 若开启了邮箱验证，Supabase 会发送确认邮件而非直接下发 session
        if (!data.session) {
          setInfo("访客注册已提交！请前往你的邮箱点击确认链接，完成后即可登录解锁收藏与足迹功能。");
          setResendEmail(email.trim());
          setMode("signin");
          return;
        }

        router.push("/");
        router.refresh();
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        if (signInError.message.toLowerCase().includes("invalid login credentials")) {
          setError("邮箱或密码不正确，请检查后重试。");
        } else if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setError("邮箱尚未验证，请先查收验证邮件后再登录。");
          setResendEmail(email.trim());
        } else {
          setError(signInError.message);
        }
        return;
      }

      const admin = isAdminUser(data.user);
      if (admin) {
        router.push(safeRedirect || "/admin");
      } else {
        // 访客严格隔离：即便地址栏带了 /admin 跳转参数也只回到公开画廊
        const guestTarget =
          safeRedirect && !safeRedirect.startsWith("/admin") ? safeRedirect : "/";
        router.push(guestTarget);
      }
      router.refresh();
    } catch {
      setError("登录请求失败，请检查网络连接。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="w-full max-w-[440px] rounded-[26px] border border-subtle bg-glass p-7 shadow-card backdrop-blur-2xl sm:p-9"
    >
      {/* 印章与标题 */}
      <div className="mb-6 text-center">
        <BrandEmblem className="mx-auto mb-4 size-14" />
        <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
          {mode === "signup" ? "Reader Pass · Join" : "Reader Pass & Studio Access"}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold tracking-wide">
          {mode === "signup" ? "注册访客通行证" : "通行证登录"}
          <span className="text-accent">.</span>
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          {mode === "signup"
            ? "使用邮箱注册访客身份，解锁跨设备收藏夹、阅读足迹与快捷留言。"
            : "访客登录后可收藏文章与同步足迹；创作者账号将自动进入后台。"}
        </p>
      </div>

      {/* 登录 / 注册双模式切换 */}
      <div className="mb-6 grid grid-cols-2 rounded-full border border-subtle bg-card p-1 text-[12.5px]">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          className={cn(
            "rounded-full py-2 font-medium transition-colors",
            mode === "signin" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
          )}
        >
          邮箱登录
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "rounded-full py-2 font-medium transition-colors",
            mode === "signup" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
          )}
        >
          新访客注册
        </button>
      </div>

      {!configured && (
        <div className="mb-5 rounded-[14px] border border-accent/25 bg-accent/8 px-4 py-3 text-[12.5px] leading-6 text-ink/90">
          <p className="font-medium text-accent">尚未检测到 Supabase 配置</p>
        </div>
      )}

      {/* 表单 */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <div>
            <label
              htmlFor="nickname"
              className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted"
            >
              Nickname · 昵称（选填）
            </label>
            <div className="relative flex items-center">
              <UserRound
                className="pointer-events-none absolute left-3.5 size-4 text-muted"
                strokeWidth={1.6}
              />
              <input
                id="nickname"
                type="text"
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="例如：林间来信"
                className="w-full rounded-[14px] border border-subtle bg-card py-3 pl-10 pr-4 text-[14px] text-ink placeholder:text-muted/60 transition-colors focus:border-accent/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted"
          >
            Email · 邮箱
          </label>
          <div className="relative flex items-center">
            <Mail
              className="pointer-events-none absolute left-3.5 size-4 text-muted"
              strokeWidth={1.6}
            />
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-[14px] border border-subtle bg-card py-3 pl-10 pr-4 text-[14px] text-ink placeholder:text-muted/60 transition-colors focus:border-accent/60 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted"
          >
            Password · 密码
          </label>
          <div className="relative flex items-center">
            <Lock
              className="pointer-events-none absolute left-3.5 size-4 text-muted"
              strokeWidth={1.6}
            />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "设置至少 6 位密码" : "输入账号密码"}
              className="w-full rounded-[14px] border border-subtle bg-card py-3 pl-10 pr-11 text-[14px] text-ink placeholder:text-muted/60 transition-colors focus:border-accent/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              className="absolute right-3 grid size-7 place-items-center rounded-full text-muted transition-colors hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="size-4" strokeWidth={1.6} />
              ) : (
                <Eye className="size-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[12px] border border-red-500/25 bg-red-500/8 px-3.5 py-2.5 text-[13px] leading-5 text-red-600 dark:text-red-300"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.7} />
              <span>{error}</span>
            </div>
            {resendEmail && <ResendVerificationButton email={resendEmail} />}
          </div>
        )}

        {info && (
          <div
            role="status"
            className="rounded-[12px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[13px] leading-5 text-emerald-700 dark:text-emerald-300"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.7} />
              <span>{info}</span>
            </div>
            {resendEmail && <ResendVerificationButton email={resendEmail} initialCooldown={60} />}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="group mt-2 flex w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-5 py-3 text-[14.5px] font-medium text-canvas transition-all duration-300 hover:bg-accent hover:text-[#171412] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" strokeWidth={1.8} />
              <span>{mode === "signup" ? "正在签发通行证…" : "正在验证身份…"}</span>
            </>
          ) : (
            <>
              <span className="font-serif tracking-widest">
                {mode === "signup" ? "注册访客通行证" : "登录"}
              </span>
              <ArrowRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                strokeWidth={1.7}
              />
            </>
          )}
        </button>
      </form>

      {/* 权限边界声明 */}
      <p className="mt-5 border-t border-subtle pt-4 text-center font-mono text-[10.5px] leading-5 text-muted/80">
        访客账号仅可浏览已公开发布作品并管理个人收藏，无法访问草稿、隐藏内容及创作后台。
      </p>
    </motion.div>
  );
}
