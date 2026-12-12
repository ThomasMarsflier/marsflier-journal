"use client";

import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Moon, Sun } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BrandEmblem } from "@/components/common/BrandEmblem";
import { useTheme } from "@/components/providers/ThemeProvider";
import { EASE } from "@/lib/motion";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export function LoginThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={theme === "dark" ? "切换到暖纸模式" : "切换到炭墨模式"}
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

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawRedirect = searchParams.get("redirect") || "/admin";
  const safeRedirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "/admin";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("请填写管理员邮箱与密码。");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("尚未配置 Supabase 环境变量，请先复制 .env.local.example 为 .env.local 并填入凭证。");
      return;
    }

    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        if (signInError.message.toLowerCase().includes("invalid login credentials")) {
          setError("邮箱或密码不正确，请检查后重试。");
        } else {
          setError(signInError.message);
        }
        return;
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setError("登录请求失败，请检查网络连接与 Supabase 配置。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="w-full max-w-[420px] rounded-[26px] border border-subtle bg-glass p-7 shadow-card backdrop-blur-2xl sm:p-9"
    >
      {/* 印章与标题 */}
      <div className="mb-8 text-center">
        <BrandEmblem className="mx-auto mb-5 size-14" />
        <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
          Admin Access · Ink Journal
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold tracking-wide">
          创作者登录<span className="text-accent">.</span>
        </h1>
        <p className="mt-2 text-[13.5px] text-muted">
          仅限本人进入，管理画廊内容与个人扉页。
        </p>
      </div>

      {/* 未配置环境变量时的温和提示 */}
      {!configured && (
        <div className="mb-6 rounded-[14px] border border-accent/25 bg-accent/8 px-4 py-3 text-[12.5px] leading-6 text-ink/90">
          <p className="font-medium text-accent">尚未检测到 Supabase 配置</p>
          <p className="mt-0.5 text-muted">
            请将 <code className="font-mono text-[11.5px]">.env.local.example</code> 复制为{" "}
            <code className="font-mono text-[11.5px]">.env.local</code> 并填入项目 URL 与 Anon Key 后重启服务。
          </p>
        </div>
      )}

      {/* 登录表单 */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Email · 邮箱
          </label>
          <div className="relative flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 size-4 text-muted" strokeWidth={1.6} />
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-[14px] border border-subtle bg-card py-3 pl-10 pr-4 text-[14.5px] text-ink placeholder:text-muted/60 transition-colors focus:border-accent/60 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Password · 密码
          </label>
          <div className="relative flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 size-4 text-muted" strokeWidth={1.6} />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入管理员密码"
              className="w-full rounded-[14px] border border-subtle bg-card py-3 pl-10 pr-11 text-[14.5px] text-ink placeholder:text-muted/60 transition-colors focus:border-accent/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              className="absolute right-3 grid size-7 place-items-center rounded-full text-muted transition-colors hover:text-ink"
            >
              {showPassword ? <EyeOff className="size-4" strokeWidth={1.6} /> : <Eye className="size-4" strokeWidth={1.6} />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-red-500/25 bg-red-500/8 px-3.5 py-2.5 text-[13px] leading-5 text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.7} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="group mt-2 flex w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-5 py-3 text-[14.5px] font-medium text-canvas transition-all duration-300 hover:bg-accent hover:text-[#FBF3EA] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" strokeWidth={1.8} />
              <span>正在进入书房…</span>
            </>
          ) : (
            <>
              <span className="font-serif tracking-widest">进入创作后台</span>
              <ArrowRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                strokeWidth={1.7}
              />
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
