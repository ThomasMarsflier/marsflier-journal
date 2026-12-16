"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Feather,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { LibraryPass } from "./LibraryPass";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ResendVerificationButton } from "@/components/auth/ResendVerificationButton";
import { ElasticDrawerCurve } from "@/components/common/ElasticDrawer";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { useSensory } from "@/components/providers/SensoryProvider";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { EASE } from "@/lib/motion";
import { printDeck } from "@/lib/print-deck";
import { createClient } from "@/lib/supabase/client";
import type { Entry } from "@/lib/types";

interface ReaderPassDrawerProps {
  open: boolean;
  entries: Entry[];
  pendingEntry?: Entry | null;
  onClose: () => void;
  onSelectEntry: (entry: Entry) => void;
}

/**
 * 访客通行证与个人阅读空间抽屉（Reader Pass）
 * - 未登录：引导访客用邮箱登录或注册（解锁收藏夹、阅读足迹与快捷留言）
 * - 已登录访客：展示访客身份卡、跨设备收藏列表、最近阅读足迹与退出按钮（严禁露出后台入口）
 * - 创作者本人：额外展示直达 /admin 创作后台的快捷入口
 */
export function ReaderPassDrawer({
  open,
  entries,
  pendingEntry,
  onClose,
  onSelectEntry,
}: ReaderPassDrawerProps) {
  const { user, isAdmin, displayName, bookmarks, recentSlugs, signOut } = useReaderAuth();
  const { playSound } = useSensory();

  useEffect(() => {
    if (open) playSound("drawer");
  }, [open, playSound]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  const preview = pendingEntry && resolveEntryCollection(pendingEntry) !== "politics"
    ? printDeck(pendingEntry).join("\n\n")
    : "";
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState<string | null>(null);

  const handleAuthSubmit = async (e: FormEvent) => {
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
          setAuthNotice("注册成功！请查收验证邮件，激活后即可登录你的访客通行证。");
          setResendEmail(trimmedEmail);
        } else {
          setPassword("");
          setNickname("");
        }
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
        setPassword("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const savedEntries = useMemo(() => {
    const bySlug = new Map(entries.map((e) => [e.slug, e]));
    return bookmarks.map((slug) => bySlug.get(slug)).filter((e): e is Entry => Boolean(e));
  }, [bookmarks, entries]);

  const recentEntries = useMemo(() => {
    const bySlug = new Map(entries.map((e) => [e.slug, e]));
    return recentSlugs
      .map((slug) => bySlug.get(slug))
      .filter((e): e is Entry => Boolean(e))
      .slice(0, 6);
  }, [recentSlugs, entries]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="访客通行证与个人收藏"
          className="fixed inset-0 z-50 flex max-w-[100dvw] justify-end overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="relative z-10 flex h-full min-w-0 w-full max-w-[400px] [overflow-wrap:anywhere] flex-col border-l border-subtle bg-card/95 text-ink shadow-2xl backdrop-blur-2xl"
          >
            <ElasticDrawerCurve fillClassName="fill-card/95" />
            {/* 顶栏 */}
            <header className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full border border-accent/40 bg-accent/12 text-accent">
                  <UserRound className="size-4" strokeWidth={1.7} />
                </span>
                <div>
                  <h2 className="font-serif text-[16px] font-bold tracking-wide">
                    {user ? displayName : "访客通行证"}
                  </h2>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-muted">
                    {user ? (isAdmin ? "CREATOR · ADMIN" : "READER PASS") : "GUEST ACCESS"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭访客空间"
                className="grid size-8 place-items-center rounded-full border border-subtle text-muted hover:border-accent/45 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </header>

            {/* 主体内容 */}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-6 pb-[max(24px,env(safe-area-inset-bottom))]">
              {!user ? (
                /* 未登录：内置极简精致访客通行证登录/注册卡片 */
                <div className="relative overflow-hidden rounded-[22px] border border-accent/30 bg-gradient-to-br from-accent/[0.08] via-card/90 to-canvas/85 p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-card/90 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.22em] text-accent">
                      <Sparkles className="size-3" />
                      <span>Reader Pass</span>
                    </div>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                      GUEST ONLY
                    </span>
                  </div>

                  <h3 className="mt-3 font-serif text-[19px] font-bold leading-snug text-ink">
                    {pendingEntry
                      ? pendingEntry.title
                      : authMode === "signin"
                        ? "欢迎回来，开启你的阅读书签"
                        : "领取专属访客通行证"}
                  </h3>
                  {preview && (
                    <section aria-label="文章试读" className="mt-3 border-y border-subtle py-3">
                      <p className="font-mono text-[10px] tracking-widest text-accent">PREVIEW · 试读</p>
                      <p className="mt-1 whitespace-pre-line font-serif text-[15px] leading-relaxed text-ink">{preview}</p>
                    </section>
                  )}
                  <p className="mt-2 text-[12.5px] leading-5 text-muted">
                    {pendingEntry
                      ? "全文需登录。完成登录后会自动打开这篇文章。"
                      : "登录即可阅读全站公开作品，跨设备同步收藏与阅读足迹。"}
                  </p>

                  {/* 登录 / 注册双态切换胶囊 */}
                  <div className="mt-4 grid grid-cols-2 rounded-full border border-subtle bg-canvas/75 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("signin");
                        setAuthError(null);
                        setAuthNotice(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-medium transition-all ${
                        authMode === "signin"
                          ? "bg-ink text-canvas shadow-sm"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <LogIn className="size-3" />
                      <span>邮箱登录</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("signup");
                        setAuthError(null);
                        setAuthNotice(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[12px] font-medium transition-all ${
                        authMode === "signup"
                          ? "bg-ink text-canvas shadow-sm"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <UserPlus className="size-3" />
                      <span>访客注册</span>
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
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
                            placeholder="留言与名片展示的称呼"
                            maxLength={24}
                            className="w-full rounded-[13px] border border-subtle bg-canvas/85 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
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
                          className="w-full rounded-[13px] border border-subtle bg-canvas/85 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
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
                          className="w-full rounded-[13px] border border-subtle bg-canvas/85 py-2.5 pl-9 pr-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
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
                      <span>{authMode === "signin" ? "登录访客空间" : "创建访客通行证"}</span>
                    </button>
                  </form>

                  <div className="mt-4 flex items-center justify-between border-t border-subtle/80 pt-3 text-[11px] text-muted">
                    <span>仅公开内容 · 草稿私密隔离</span>
                    <Link
                      href={authMode === "signup" ? "/login?mode=signup" : "/login"}
                      onClick={onClose}
                      className="inline-flex items-center gap-0.5 font-mono text-[10.5px] text-accent hover:underline"
                    >
                      <span>完整登录页</span>
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                /* 已登录身份卡 */
                <div className="rounded-[20px] border border-subtle bg-canvas/75 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/12 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-accent">
                        <ShieldCheck className="size-3" />
                        <span>{isAdmin ? "CREATOR" : "VERIFIED READER"}</span>
                      </span>
                      <p className="mt-2 truncate font-serif text-lg font-bold text-ink">
                        {displayName}
                      </p>
                      <p className="truncate font-mono text-[11.5px] text-muted">{user.email}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void signOut();
                      }}
                      title="退出登录"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-subtle bg-card px-3 py-1.5 text-[11.5px] text-muted hover:border-red-500/40 hover:text-red-500"
                    >
                      <LogOut className="size-3" />
                      <span>退出</span>
                    </button>
                  </div>

                  <LibraryPass name={displayName} number={user.id.slice(0,8).toUpperCase()} date={user.created_at.slice(0,10)} read={recentSlugs.length} saved={bookmarks.length}/>
                  {/* 仅对创作者本人展示进入后台入口 */}
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={onClose}
                      className="mt-4 flex items-center justify-between rounded-[14px] border border-accent/35 bg-accent/10 px-4 py-2.5 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent hover:text-[#171412]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Feather className="size-3.5" />
                        <span>进入创作者后台（Studio）</span>
                      </span>
                      <ArrowUpRight className="size-4" />
                    </Link>
                  )}
                </div>
              )}

              {/* 我的收藏（登录后可用） */}
              {user && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
                      <Bookmark className="size-3.5 text-accent" />
                      <span>SAVED · 我的收藏 ({savedEntries.length})</span>
                    </span>
                  </div>

                  {savedEntries.length === 0 ? (
                    <p className="rounded-[16px] border border-dashed border-subtle bg-canvas/40 px-4 py-6 text-center text-[12.5px] text-muted">
                      还没有收藏任何作品。打开任意文章点击右上角「收藏」即可加入这里。
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {savedEntries.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectEntry(item);
                            }}
                            className="group flex w-full items-center justify-between gap-3 rounded-[14px] border border-subtle bg-canvas/70 px-3.5 py-2.5 text-left transition-colors hover:border-accent/45 hover:bg-card"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-accent">
                                {COLLECTION_MAP[resolveEntryCollection(item)].title}
                              </span>
                              <p className="truncate font-serif text-[14px] font-semibold text-ink group-hover:text-accent">
                                {item.title}
                              </p>
                            </div>
                            <ArrowUpRight className="size-3.5 shrink-0 text-muted group-hover:text-accent" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* 最近阅读足迹 */}
              {recentEntries.length > 0 && (
                <section className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
                    <Clock className="size-3.5 text-accent" />
                    <span>RECENT READS · 阅读足迹</span>
                  </span>
                  <ul className="space-y-1.5">
                    {recentEntries.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectEntry(item);
                          }}
                          className="group flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
                        >
                          <span className="truncate font-serif">{item.title}</span>
                          <ArrowUpRight className="size-3 shrink-0 opacity-50 group-hover:text-accent group-hover:opacity-100" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
