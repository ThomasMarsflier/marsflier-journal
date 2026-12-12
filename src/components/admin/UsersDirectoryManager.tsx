"use client";

import {
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  MonitorSmartphone,
  Music2,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { downloadTextFile } from "@/lib/markdown-export";
import { formatDateTime } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface DirectoryUserItem {
  user_id: string;
  email: string;
  display_name: string;
  avatar_url: string;
  account_role: string;
  login_count: number;
  last_device: string;
  last_seen_at: string;
  created_at: string;
  posts_count: number;
  tracks_count: number;
}

interface UsersDirectoryManagerProps {
  initialUsers: DirectoryUserItem[];
  missingTable?: boolean;
  nowMs?: number;
}

export function UsersDirectoryManager({
  initialUsers,
  missingTable = false,
  nowMs = 0,
}: UsersDirectoryManagerProps) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "reader" | "admin">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const active24h = nowMs
      ? initialUsers.filter((u) => nowMs - new Date(u.last_seen_at).getTime() <= dayMs).length
      : 0;
    const active7d = nowMs
      ? initialUsers.filter((u) => nowMs - new Date(u.last_seen_at).getTime() <= 7 * dayMs).length
      : 0;
    const totalPosts = initialUsers.reduce((s, u) => s + u.posts_count, 0);
    const totalTracks = initialUsers.reduce((s, u) => s + u.tracks_count, 0);
    return {
      total: initialUsers.length,
      active24h,
      active7d,
      totalPosts,
      totalTracks,
    };
  }, [initialUsers, nowMs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialUsers.filter((u) => {
      if (roleFilter !== "all" && u.account_role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.display_name.toLowerCase().includes(q) ||
        u.last_device.toLowerCase().includes(q)
      );
    });
  }, [initialUsers, query, roleFilter]);

  const handleCopyEmail = async (id: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleExportCsv = () => {
    if (initialUsers.length === 0) return;
    const header =
      "display_name,email,role,login_count,last_device,posts_count,tracks_count,last_seen_at,created_at\n";
    const rows = initialUsers
      .map((u) =>
        [
          u.display_name,
          u.email,
          u.account_role,
          String(u.login_count),
          u.last_device,
          String(u.posts_count),
          String(u.tracks_count),
          u.last_seen_at,
          u.created_at,
        ]
          .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`marsflier-users-${stamp}.csv`, header + rows, "text/csv;charset=utf-8");
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-8 pb-16">
      {/* 顶栏 */}
      <header className="flex flex-col gap-5 border-b border-subtle pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-accent">
            Creator Eyes Only · Registered Readers
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-wide sm:text-4xl">
            访客名册<span className="text-accent">.</span>
          </h1>
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[12px] text-muted">
            <span>
              <strong className="font-medium text-accent">{metrics.total}</strong> 已登录用户
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{metrics.active24h}</strong> 24h 活跃
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{metrics.active7d}</strong> 7 日活跃
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{metrics.totalPosts}</strong> 访客作品 ·{" "}
              <strong className="font-medium text-ink">{metrics.totalTracks}</strong> 访客黑胶
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={initialUsers.length === 0}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
        >
          <Download className="size-3.5" />
          <span>导出用户名单 CSV</span>
        </button>
      </header>

      {missingTable && (
        <div className="rounded-[20px] border border-amber-500/35 bg-amber-500/10 px-5 py-4 text-[13.5px] leading-6 text-amber-700 dark:text-amber-300">
          尚未在 Supabase 初始化 <code className="font-mono">public.user_directory</code>{" "}
          表。请先在 Supabase SQL Editor 运行建表 SQL（会自动把历史已注册用户全部回填进来）后刷新此页。
        </div>
      )}

      {/* 筛选与搜索栏 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-full border border-subtle bg-card p-1 text-[12px]">
          {(
            [
              ["all", `全部 (${initialUsers.length})`],
              ["reader", `访客 (${initialUsers.filter((u) => u.account_role !== "admin").length})`],
              ["admin", `创作者 (${initialUsers.filter((u) => u.account_role === "admin").length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setRoleFilter(k)}
              className={cn(
                "rounded-full px-3.5 py-1.5 font-medium transition-colors",
                roleFilter === k ? "bg-ink text-canvas" : "text-muted hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative flex items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 size-3.5 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索昵称、邮箱或设备…"
            className="w-full rounded-full border border-subtle bg-card py-2 pl-9 pr-4 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {/* 用户列表 */}
      <section className="overflow-hidden rounded-[24px] border border-subtle bg-card/90 shadow-card">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center text-muted">
            <Users className="size-8 opacity-40" strokeWidth={1.4} />
            <p className="mt-3 font-serif text-lg text-ink">暂无匹配的已登录用户</p>
            <p className="mt-1 text-[13px]">新访客注册或登录后会自动收录于此。</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((u) => {
              const isCreator = u.account_role === "admin";
              return (
                <li
                  key={u.user_id}
                  className="flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-canvas/55 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {u.avatar_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={u.avatar_url}
                        alt={u.display_name}
                        className="size-11 shrink-0 rounded-full border border-subtle object-cover"
                      />
                    ) : (
                      <div className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/35 bg-accent/12 font-serif text-base font-bold text-accent">
                        {(u.display_name || u.email || "R").slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-serif text-[16px] font-bold text-ink">
                          {u.display_name || "未命名访客"}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.16em]",
                            isCreator
                              ? "border border-accent/40 bg-accent/12 text-accent"
                              : "border border-subtle bg-canvas text-muted",
                          )}
                        >
                          {isCreator ? (
                            <ShieldCheck className="size-2.5" />
                          ) : (
                            <UserRound className="size-2.5" />
                          )}
                          <span>{isCreator ? "CREATOR" : "READER"}</span>
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-muted">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyEmail(u.user_id, u.email);
                          }}
                          title="点击复制邮箱"
                          className="inline-flex items-center gap-1 hover:text-accent"
                        >
                          <span>{u.email}</span>
                          {copiedId === u.user_id ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Copy className="size-3 opacity-55" />
                          )}
                        </button>
                        {u.last_device && (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <MonitorSmartphone className="size-3 opacity-60" />
                            {u.last_device}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 font-mono text-[11.5px] text-muted md:justify-end">
                    <span className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1">
                      <FileText className="size-3 text-accent" />
                      <span>{u.posts_count} 作品</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1">
                      <Music2 className="size-3 text-accent" />
                      <span>{u.tracks_count} 黑胶</span>
                    </span>
                    <div className="text-right leading-5">
                      <div className="inline-flex items-center gap-1 text-ink">
                        <Clock className="size-3 text-accent" />
                        <span>最近活跃：{formatDateTime(u.last_seen_at)}</span>
                      </div>
                      <div className="text-[10.5px] text-muted">
                        注册：{formatDateTime(u.created_at)} · 登录 {u.login_count} 次
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
