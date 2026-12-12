"use client";

import { Check, Download, Mail, MessageSquare, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { deleteReactionAction, toggleReactionApprovalAction } from "@/app/admin/actions";
import { downloadTextFile } from "@/lib/markdown-export";
import { formatDateTime } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface DbReactionRow {
  id: string;
  entry_slug: string;
  author_name: string;
  content: string;
  is_approved: boolean;
  created_at: string;
}

export interface DbSubscriberRow {
  id: string;
  email: string;
  source: string;
  created_at: string;
}

interface InteractionsManagerProps {
  initialReactions: DbReactionRow[];
  initialSubscribers: DbSubscriberRow[];
}

export function InteractionsManager({
  initialReactions,
  initialSubscribers,
}: InteractionsManagerProps) {
  const [reactions, setReactions] = useState(initialReactions);
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const pendingCount = useMemo(
    () => reactions.filter((r) => !r.is_approved).length,
    [reactions],
  );

  const visibleReactions = useMemo(() => {
    if (filter === "pending") return reactions.filter((r) => !r.is_approved);
    if (filter === "approved") return reactions.filter((r) => r.is_approved);
    return reactions;
  }, [reactions, filter]);

  const handleToggleApprove = (item: DbReactionRow) => {
    const next = !item.is_approved;
    setPendingId(item.id);
    startTransition(async () => {
      const res = await toggleReactionApprovalAction(item.id, next);
      setPendingId(null);
      if (res.error) {
        notify(`操作失败：${res.error}`);
        return;
      }
      setReactions((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, is_approved: next } : r)),
      );
      notify(next ? "已批准并精选展示到文章底部" : "已撤回精选展示");
    });
  };

  const handleDelete = (id: string) => {
    setPendingId(id);
    startTransition(async () => {
      const res = await deleteReactionAction(id);
      setPendingId(null);
      if (res.error) {
        notify(`删除失败：${res.error}`);
        return;
      }
      setReactions((prev) => prev.filter((r) => r.id !== id));
      notify("留言已删除");
    });
  };

  const handleExportCsv = () => {
    if (initialSubscribers.length === 0) {
      notify("暂无可导出的订阅邮箱");
      return;
    }
    const header = "email,source,subscribed_at\n";
    const rows = initialSubscribers
      .map((s) => `"${s.email.replaceAll('"', '""')}","${s.source}","${s.created_at}"`)
      .join("\n");
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`marsflier-subscribers-${stamp}.csv`, header + rows, "text/csv;charset=utf-8");
    notify(`已导出 ${initialSubscribers.length} 条订阅邮箱 CSV`);
  };

  return (
    <div className="space-y-8">
      {/* 标题与导出 */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
            Private Readers & Notes
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-wide">
            互动与订阅<span className="text-accent">.</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA]"
        >
          <Download className="size-3.5" strokeWidth={1.7} />
          <span>导出订阅邮箱 CSV</span>
        </button>
      </div>

      {/* 指标卡 */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] border border-subtle bg-card p-6 shadow-card">
          <div className="text-[13px] text-muted">待审核留言</div>
          <div className="mt-2 font-mono text-4xl font-medium text-accent">{pendingCount}</div>
        </div>
        <div className="rounded-[20px] border border-subtle bg-card p-6 shadow-card">
          <div className="text-[13px] text-muted">已精选展示留言</div>
          <div className="mt-2 font-mono text-4xl font-medium">
            {reactions.length - pendingCount}
          </div>
        </div>
        <div className="rounded-[20px] border border-subtle bg-card p-6 shadow-card">
          <div className="text-[13px] text-muted">邮件订阅读者</div>
          <div className="mt-2 font-mono text-4xl font-medium">{initialSubscribers.length}</div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左侧：读者留言审核 */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-serif text-xl font-semibold">
              <MessageSquare className="size-4 text-accent" strokeWidth={1.7} />
              <span>读者留言审核</span>
            </h2>

            <div className="flex items-center gap-1 rounded-full border border-subtle bg-card p-1 text-[12px]">
              {(
                [
                  ["all", "全部"],
                  ["pending", "待审核"],
                  ["approved", "已精选"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    filter === k ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card">
            {visibleReactions.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-muted">
                当前分类下暂无读者留言。
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {visibleReactions.map((item) => {
                  const busy = pendingId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={cn("space-y-3 p-5 transition-opacity", busy && "opacity-60")}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px]",
                              item.is_approved
                                ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                            )}
                          >
                            {item.is_approved ? "已精选" : "待审核"}
                          </span>
                          <span className="font-medium text-ink">{item.author_name}</span>
                          <span>·</span>
                          {item.entry_slug === "discourse-access-request" ? (
                            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                              🔐 政见访问申请
                            </span>
                          ) : item.entry_slug.startsWith("guest-post:") ? (
                            <span className="rounded-full border border-accent/35 bg-accent/10 px-2 py-0.5 text-[10px] text-accent">
                              访客广场作品
                            </span>
                          ) : (
                            <Link
                              href={`/entry/${item.entry_slug}`}
                              target="_blank"
                              className="hover:text-accent"
                            >
                              /entry/{item.entry_slug}
                            </Link>
                          )}
                        </div>
                        <span>{formatDateTime(item.created_at)}</span>
                      </div>

                      <p className="font-serif text-[15px] leading-7 text-ink">{item.content}</p>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleApprove(item)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[12px] transition-colors",
                            item.is_approved
                              ? "border-subtle bg-canvas text-muted hover:text-ink"
                              : "border-accent/40 bg-accent/10 text-accent hover:bg-accent hover:text-[#FBF3EA]",
                          )}
                        >
                          {item.is_approved ? (
                            <>
                              <Undo2 className="size-3.5" strokeWidth={1.6} />
                              <span>撤回展示</span>
                            </>
                          ) : (
                            <>
                              <Check className="size-3.5" strokeWidth={1.8} />
                              <span>批准精选</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-3 py-1 text-[12px] text-muted transition-colors hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.6} />
                          <span>删除</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* 右侧：邮件订阅名单 */}
        <section className="space-y-4 lg:col-span-5">
          <h2 className="inline-flex items-center gap-2 font-serif text-xl font-semibold">
            <Mail className="size-4 text-accent" strokeWidth={1.7} />
            <span>邮件订阅名单 ({initialSubscribers.length})</span>
          </h2>

          <div className="overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card">
            {initialSubscribers.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-muted">
                还没有读者留下邮箱。
              </div>
            ) : (
              <ul className="max-h-[540px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
                {initialSubscribers.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 text-[13px]"
                  >
                    <span className="truncate font-mono text-ink">{sub.email}</span>
                    <span className="shrink-0 font-mono text-[11px] text-muted">
                      {formatDateTime(sub.created_at).slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 rounded-full bg-ink px-5 py-2.5 text-[13px] text-canvas shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
