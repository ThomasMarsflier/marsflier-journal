"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  Feather,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { EASE } from "@/lib/motion";
import type { Entry } from "@/lib/types";

interface ReaderPassDrawerProps {
  open: boolean;
  entries: Entry[];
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
  onClose,
  onSelectEntry,
}: ReaderPassDrawerProps) {
  const { user, isAdmin, displayName, bookmarks, recentSlugs, signOut } = useReaderAuth();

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

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="访客通行证与个人收藏"
          className="fixed inset-0 z-50 flex justify-end"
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
            transition={{ type: "spring", stiffness: 280, damping: 30 }}
            data-lenis-prevent
            className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-subtle bg-card/95 text-ink shadow-2xl backdrop-blur-2xl"
          >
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
            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-6 pb-[max(24px,env(safe-area-inset-bottom))]">
              {!user ? (
                /* 未登录引导卡 */
                <div className="rounded-[22px] border border-accent/30 bg-accent/[0.06] p-6">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-card px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                    <Sparkles className="size-3" />
                    <span>Reader Pass</span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-bold leading-snug">
                    用邮箱登录，拥有你的私人书签与阅读足迹
                  </h3>
                  <ul className="mt-4 space-y-2 text-[13px] leading-6 text-muted">
                    <li>· 跨手机与电脑同步收藏喜欢的随笔、人物与提示词</li>
                    <li>· 留言时自动带入你的认证昵称，一键互动</li>
                    <li>· 仅浏览已公开发布作品，保护创作者草稿与私密内容</li>
                  </ul>

                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    <Link
                      href="/login"
                      onClick={onClose}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412]"
                    >
                      <LogIn className="size-3.5" />
                      <span>邮箱登录</span>
                    </Link>
                    <Link
                      href="/login?mode=signup"
                      onClick={onClose}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-subtle bg-card px-4 py-2.5 text-[13px] text-ink transition-colors hover:border-accent/50 hover:text-accent"
                    >
                      <UserPlus className="size-3.5" />
                      <span>访客注册</span>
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
    </AnimatePresence>
  );
}
