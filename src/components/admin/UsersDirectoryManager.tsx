"use client";

import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe2,
  MapPin,
  MonitorSmartphone,
  Music2,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { downloadTextFile } from "@/lib/markdown-export";
import { formatDateTime, getBeijingDateKey } from "@/lib/motion";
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

export interface SiteVisitItem {
  id: string;
  visitor_id: string;
  ip_masked: string;
  country: string;
  region: string;
  city: string;
  location_label: string;
  path: string;
  referrer: string;
  device: string;
  is_logged_in: boolean;
  user_id: string | null;
  visited_at: string;
}

interface UsersDirectoryManagerProps {
  initialUsers: DirectoryUserItem[];
  initialVisits?: SiteVisitItem[];
  totalVisitsCount?: number;
  missingTable?: boolean;
  missingVisitsTable?: boolean;
  nowMs?: number;
}

const SITE_VISITS_SETUP_SQL = `create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null default '',
  ip_masked text not null default '',
  country text not null default '',
  region text not null default '',
  city text not null default '',
  location_label text not null default '未知地区',
  path text not null default '/',
  referrer text not null default '',
  device text not null default '',
  is_logged_in boolean not null default false,
  user_id uuid null references auth.users(id) on delete set null,
  visited_at timestamptz not null default now()
);
create index if not exists idx_site_visits_visited_at on public.site_visits (visited_at desc);
create index if not exists idx_site_visits_visitor_id on public.site_visits (visitor_id);
create index if not exists idx_site_visits_location on public.site_visits (location_label);
alter table public.site_visits enable row level security;
drop policy if exists "Only creator can read site visits" on public.site_visits;
create policy "Only creator can read site visits" on public.site_visits for select using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'ye970314@outlook.com');
drop policy if exists "Anyone can insert site visits" on public.site_visits;
create policy "Anyone can insert site visits" on public.site_visits for insert to anon, authenticated with check (true);
grant usage on schema public to anon, authenticated;
grant insert on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;
notify pgrst, 'reload schema';`;

export function UsersDirectoryManager({
  initialUsers,
  initialVisits = [],
  totalVisitsCount = 0,
  missingTable = false,
  missingVisitsTable = false,
  nowMs = 0,
}: UsersDirectoryManagerProps) {
  const [activeTab, setActiveTab] = useState<"visits" | "users">("visits");

  // 已登录用户筛选
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "reader" | "admin">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 全站访客筛选
  const [visitQuery, setVisitQuery] = useState("");
  const [visitAuthFilter, setVisitAuthFilter] = useState<"all" | "anonymous" | "logged_in">("all");
  const [copiedSql, setCopiedSql] = useState(false);

  const userMetrics = useMemo(() => {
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

  const visitMetrics = useMemo(() => {
    const todayKey = nowMs ? getBeijingDateKey(nowMs) : "";
    const uniqueAll = new Set<string>();
    const uniqueToday = new Set<string>();
    const uniqueAnonymous = new Set<string>();
    let todayPv = 0;

    const locationMap = new Map<string, { label: string; pv: number; visitors: Set<string> }>();

    for (const v of initialVisits) {
      const vid = v.visitor_id || v.ip_masked || v.id;
      uniqueAll.add(vid);
      if (!v.is_logged_in) uniqueAnonymous.add(vid);

      if (todayKey && getBeijingDateKey(v.visited_at) === todayKey) {
        todayPv += 1;
        uniqueToday.add(vid);
      }

      const locKey = v.location_label || "未知地区";
      const existing = locationMap.get(locKey);
      if (existing) {
        existing.pv += 1;
        existing.visitors.add(vid);
      } else {
        locationMap.set(locKey, { label: locKey, pv: 1, visitors: new Set([vid]) });
      }
    }

    const topLocations = Array.from(locationMap.values())
      .map((item) => ({
        label: item.label,
        pv: item.pv,
        uv: item.visitors.size,
      }))
      .sort((a, b) => b.uv - a.uv || b.pv - a.pv)
      .slice(0, 8);

    return {
      totalPv: Math.max(totalVisitsCount, initialVisits.length),
      uniqueUv: uniqueAll.size,
      anonymousUv: uniqueAnonymous.size,
      todayPv,
      todayUv: uniqueToday.size,
      topLocations,
    };
  }, [initialVisits, totalVisitsCount, nowMs]);

  const userNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of initialUsers) {
      map.set(u.user_id, u.display_name || u.email || "已登录用户");
    }
    return map;
  }, [initialUsers]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return initialUsers.filter((u) => {
      if (roleFilter !== "all" && u.account_role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.display_name.toLowerCase().includes(q) ||
        u.last_device.toLowerCase().includes(q)
      );
    });
  }, [initialUsers, userQuery, roleFilter]);

  const filteredVisits = useMemo(() => {
    const q = visitQuery.trim().toLowerCase();
    return initialVisits.filter((v) => {
      if (visitAuthFilter === "anonymous" && v.is_logged_in) return false;
      if (visitAuthFilter === "logged_in" && !v.is_logged_in) return false;
      if (!q) return true;
      const userLabel = v.user_id ? (userNameById.get(v.user_id) || "").toLowerCase() : "";
      return (
        v.location_label.toLowerCase().includes(q) ||
        v.ip_masked.toLowerCase().includes(q) ||
        v.path.toLowerCase().includes(q) ||
        v.device.toLowerCase().includes(q) ||
        v.referrer.toLowerCase().includes(q) ||
        userLabel.includes(q)
      );
    });
  }, [initialVisits, visitQuery, visitAuthFilter, userNameById]);

  const handleCopyEmail = async (id: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SITE_VISITS_SETUP_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      /* ignore */
    }
  };

  const handleExportCsv = () => {
    const stamp = getBeijingDateKey(Date.now()) || new Date().toISOString().slice(0, 10);

    if (activeTab === "visits") {
      if (initialVisits.length === 0) return;
      const header =
        "visited_at_bj,location,ip_masked,status,path,referrer,device,visitor_id\n";
      const rows = initialVisits
        .map((v) =>
          [
            formatDateTime(v.visited_at),
            v.location_label,
            v.ip_masked,
            v.is_logged_in ? "已登录" : "未登录访客",
            v.path,
            v.referrer || "直接访问",
            v.device,
            v.visitor_id,
          ]
            .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
            .join(","),
        )
        .join("\n");
      downloadTextFile(`marsflier-site-visits-${stamp}.csv`, header + rows, "text/csv;charset=utf-8");
      return;
    }

    if (initialUsers.length === 0) return;
    const header =
      "display_name,email,role,login_count,last_device,posts_count,tracks_count,last_seen_at_bj,created_at_bj\n";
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
          formatDateTime(u.last_seen_at),
          formatDateTime(u.created_at),
        ]
          .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    downloadTextFile(`marsflier-users-${stamp}.csv`, header + rows, "text/csv;charset=utf-8");
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-8 pb-16">
      {/* 顶栏 */}
      <header className="flex flex-col gap-5 border-b border-subtle pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-accent">
            Creator Eyes Only · Visitors &amp; IP Geo Analytics
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-wide sm:text-4xl">
            访客名册<span className="text-accent">.</span>
          </h1>
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[12px] text-muted">
            <span>
              <strong className="font-medium text-accent">{visitMetrics.uniqueUv}</strong> 真实访客
              (UV)
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{visitMetrics.totalPv}</strong> 累计访问
              (PV)
            </span>
            <span className="opacity-30">/</span>
            <span>
              今日 <strong className="font-medium text-ink">{visitMetrics.todayUv}</strong> 人 ·{" "}
              <strong className="font-medium text-ink">{visitMetrics.todayPv}</strong> 次
            </span>
            <span className="opacity-30">/</span>
            <span>
              <strong className="font-medium text-ink">{userMetrics.total}</strong> 已登录账号
            </span>
            <span className="opacity-30">/</span>
            <span className="text-[11px] opacity-80">北京时间 UTC+8</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={
            activeTab === "visits" ? initialVisits.length === 0 : initialUsers.length === 0
          }
          className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#171412] disabled:opacity-50"
        >
          <Download className="size-3.5" />
          <span>{activeTab === "visits" ? "导出全站访问 CSV" : "导出用户名单 CSV"}</span>
        </button>
      </header>

      {/* 顶部模式切换：全站访客（含未登录） vs 已登录名册 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-full border border-subtle bg-card p-1 text-[13px]">
          <button
            type="button"
            onClick={() => setActiveTab("visits")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 font-medium transition-colors",
              activeTab === "visits" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
            )}
          >
            <Globe2 className="size-3.5" />
            <span>全站访客（含未登录 · {visitMetrics.uniqueUv} 人）</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 font-medium transition-colors",
              activeTab === "users" ? "bg-ink text-canvas" : "text-muted hover:text-ink",
            )}
          >
            <Users className="size-3.5" />
            <span>已登录名册（{userMetrics.total}）</span>
          </button>
        </div>

        <div className="font-mono text-[11.5px] text-muted">
          24h 活跃账号 <strong className="text-ink">{userMetrics.active24h}</strong> · 7 日活跃{" "}
          <strong className="text-ink">{userMetrics.active7d}</strong>
        </div>
      </div>

      {activeTab === "visits" ? (
        <div className="space-y-6">
          {missingVisitsTable && (
            <div className="rounded-[22px] border border-amber-500/35 bg-amber-500/10 px-5 py-4 text-[13.5px] leading-6 text-amber-800 dark:text-amber-200">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">
                    尚未在 Supabase 初始化 <code className="font-mono">public.site_visits</code>{" "}
                    全站访客表
                  </p>
                  <p className="mt-1 text-[12.5px] opacity-90">
                    点击右侧按钮复制建表 SQL，前往 Supabase SQL Editor 运行一次后刷新此页，即可实时记录所有未登录访客与 IP 归属地名。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopySql();
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-4 py-2 font-mono text-[12px] font-medium transition-colors hover:bg-amber-500/25"
                >
                  {copiedSql ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  <span>{copiedSql ? "已复制 SQL" : "复制建表 SQL"}</span>
                </button>
              </div>
            </div>
          )}

          {/* 核心数据卡片 + IP 地域分布 */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-4 lg:col-span-5">
              <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  Unique Visitors
                </p>
                <p className="mt-2 font-serif text-3xl font-bold text-accent">
                  {visitMetrics.uniqueUv}
                </p>
                <p className="mt-1.5 text-[12px] text-muted">
                  其中未登录匿名访客 {visitMetrics.anonymousUv} 人
                </p>
              </div>

              <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  Total Pageviews
                </p>
                <p className="mt-2 font-serif text-3xl font-bold text-ink">
                  {visitMetrics.totalPv}
                </p>
                <p className="mt-1.5 text-[12px] text-muted">最近展示最多 1000 条访问明细</p>
              </div>

              <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  Today (UTC+8)
                </p>
                <p className="mt-2 font-serif text-3xl font-bold text-ink">
                  {visitMetrics.todayUv}
                  <span className="ml-1.5 font-mono text-sm font-normal text-muted">
                    人 / {visitMetrics.todayPv} 次
                  </span>
                </p>
                <p className="mt-1.5 text-[12px] text-muted">按北京时间零点起统计</p>
              </div>

              <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  Locations Seen
                </p>
                <p className="mt-2 font-serif text-3xl font-bold text-ink">
                  {visitMetrics.topLocations.length}
                </p>
                <p className="mt-1.5 text-[12px] text-muted">已通过 IP 识别的地区分布</p>
              </div>
            </div>

            {/* IP 地域分布排行 */}
            <div className="rounded-[22px] border border-subtle bg-card/90 p-5 shadow-card lg:col-span-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-accent" />
                  <h2 className="font-serif text-[16px] font-bold text-ink">
                    访客 IP 地区分布
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-muted">按独立访客数排序</span>
              </div>

              {visitMetrics.topLocations.length === 0 ? (
                <div className="flex h-40 items-center justify-center text-[13px] text-muted">
                  暂无地区记录，有人访问首页或文章页后会自动解析 IP 地名。
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {visitMetrics.topLocations.map((loc) => {
                    const ratio =
                      visitMetrics.uniqueUv > 0
                        ? Math.max(6, Math.round((loc.uv / visitMetrics.uniqueUv) * 100))
                        : 0;
                    return (
                      <div key={loc.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[12.5px]">
                          <span className="font-medium text-ink">{loc.label}</span>
                          <span className="font-mono text-[11.5px] text-muted">
                            <strong className="text-ink">{loc.uv}</strong> 人 · {loc.pv} 次访问
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                          <div
                            className="h-full rounded-full bg-accent/80 transition-all"
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 访客明细筛选与搜索 */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-full border border-subtle bg-card p-1 text-[12px]">
              {(
                [
                  ["all", `全部记录 (${initialVisits.length})`],
                  [
                    "anonymous",
                    `未登录访客 (${initialVisits.filter((v) => !v.is_logged_in).length})`,
                  ],
                  [
                    "logged_in",
                    `已登录 (${initialVisits.filter((v) => v.is_logged_in).length})`,
                  ],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setVisitAuthFilter(k)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 font-medium transition-colors",
                    visitAuthFilter === k ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative flex items-center sm:w-80">
              <Search className="pointer-events-none absolute left-3.5 size-3.5 text-muted" />
              <input
                type="text"
                value={visitQuery}
                onChange={(e) => setVisitQuery(e.target.value)}
                placeholder="搜索地名、IP、页面路径或设备…"
                className="w-full rounded-full border border-subtle bg-card py-2 pl-9 pr-4 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* 访客明细列表 */}
          <section className="overflow-hidden rounded-[24px] border border-subtle bg-card/90 shadow-card">
            {filteredVisits.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-20 text-center text-muted">
                <Eye className="size-8 opacity-40" strokeWidth={1.4} />
                <p className="mt-3 font-serif text-lg text-ink">暂无匹配的访问记录</p>
                <p className="mt-1 text-[13px]">
                  建表完成后，任何读者打开首页或文章页（无需登录）都会自动收录于此。
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {filteredVisits.map((v) => {
                  const matchedUser = v.user_id ? userNameById.get(v.user_id) : null;
                  return (
                    <li
                      key={v.id}
                      className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-canvas/55 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                          <MapPin className="size-4" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-serif text-[15px] font-bold text-ink">
                              {v.location_label || "未知地区"}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em]",
                                v.is_logged_in
                                  ? "border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "border border-subtle bg-canvas text-muted",
                              )}
                            >
                              {v.is_logged_in ? (
                                <UserCheck className="size-2.5" />
                              ) : (
                                <UserRound className="size-2.5" />
                              )}
                              <span>
                                {v.is_logged_in
                                  ? matchedUser
                                    ? `已登录 · ${matchedUser}`
                                    : "已登录"
                                  : "未登录访客"}
                              </span>
                            </span>
                            {v.ip_masked && (
                              <span className="font-mono text-[11px] text-muted">
                                IP {v.ip_masked}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-muted">
                            <span className="truncate text-ink/85" title={v.path}>
                              页面：{v.path}
                            </span>
                            {v.device && (
                              <span className="inline-flex items-center gap-1">
                                <MonitorSmartphone className="size-3 opacity-60" />
                                {v.device}
                              </span>
                            )}
                            {v.referrer && (
                              <span className="inline-flex items-center gap-1">
                                <ExternalLink className="size-2.5 opacity-60" />
                                来源：{v.referrer}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 font-mono text-[12px] text-ink md:shrink-0">
                        <Clock className="size-3 text-accent" />
                        <span>{formatDateTime(v.visited_at)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-6">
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
                  [
                    "reader",
                    `访客 (${initialUsers.filter((u) => u.account_role !== "admin").length})`,
                  ],
                  [
                    "admin",
                    `创作者 (${initialUsers.filter((u) => u.account_role === "admin").length})`,
                  ],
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
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="搜索昵称、邮箱或设备…"
                className="w-full rounded-full border border-subtle bg-card py-2 pl-9 pr-4 text-[13px] text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* 用户列表 */}
          <section className="overflow-hidden rounded-[24px] border border-subtle bg-card/90 shadow-card">
            {filteredUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-20 text-center text-muted">
                <Users className="size-8 opacity-40" strokeWidth={1.4} />
                <p className="mt-3 font-serif text-lg text-ink">暂无匹配的已登录用户</p>
                <p className="mt-1 text-[13px]">新访客注册或登录后会自动收录于此。</p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {filteredUsers.map((u) => {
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
      )}
    </div>
  );
}
