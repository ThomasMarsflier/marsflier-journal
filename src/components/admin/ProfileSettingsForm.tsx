"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Film,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { saveProfileAction } from "@/app/admin/actions";
import { uploadToMediaBucket, uploadVideoToMediaBucket } from "@/lib/supabase/storage";
import type {
  DailyLuminaireItem,
  DbEntry,
  DbSiteProfile,
  GalleryFilter,
  SectionBannerConfig,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface ProfileSettingsFormProps {
  initialProfile: DbSiteProfile | null;
  publishedEntries: Pick<
    DbEntry,
    "id" | "slug" | "title" | "card_type" | "cover_url" | "meta"
  >[];
}

const DEFAULT_SOCIALS = [
  { label: "GitHub", url: "https://github.com/ThomasMarsflier" },
  { label: "RSS", url: "/rss.xml" },
];

export function ProfileSettingsForm({
  initialProfile,
  publishedEntries,
}: ProfileSettingsFormProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const portraitInputRef = useRef<HTMLInputElement>(null);
  const heroBackdropInputRef = useRef<HTMLInputElement>(null);
  const galleryBannerInputRef = useRef<HTMLInputElement>(null);
  const portalVideoInputRef = useRef<HTMLInputElement>(null);
  const sectionVideoInputRef = useRef<HTMLInputElement>(null);
  const activeSectionUploadRef = useRef<GalleryFilter | null>(null);
  const sectionBannerInputRef = useRef<HTMLInputElement>(null);
  const activeBannerUploadRef = useRef<GalleryFilter | null>(null);

  const [displayName, setDisplayName] = useState(initialProfile?.display_name ?? "Marsflier");
  const [monogram, setMonogram] = useState(initialProfile?.monogram ?? "墨");
  const [location, setLocation] = useState(initialProfile?.location ?? "Beijing");
  const [slogan, setSlogan] = useState(
    initialProfile?.slogan ?? "把生活过成一篇不必迎合算法的随笔。",
  );
  const [bio, setBio] = useState(
    initialProfile?.bio ??
      "一个习惯在公式推演与文学阅读之间切换频道的普通人。\n比起追逐转瞬即逝的热点，更愿意花时间拆解一本书的叙事结构，或者留住某个冬日午后的光影。\n这是我的数字花园，存放所有不愿被快餐时代消化的思考。",
  );
  const [liveStatus, setLiveStatus] = useState(
    initialProfile?.live_status ?? "Online · 沉浸写作中",
  );
  const [avatarUrl, setAvatarUrl] = useState(initialProfile?.avatar_url ?? "");
  const [portraitUrl, setPortraitUrl] = useState(initialProfile?.portrait_url ?? "");
  const [heroBackdropUrl, setHeroBackdropUrl] = useState(
    initialProfile?.start_here_config?.hero_backdrop_url ?? "",
  );
  const [galleryBannerUrl, setGalleryBannerUrl] = useState(
    initialProfile?.start_here_config?.gallery_banner_url ?? "",
  );
  const [galleryBannerTitle, setGalleryBannerTitle] = useState(
    initialProfile?.start_here_config?.gallery_banner_title ??
      "光影、文字与不被算法驯化的时间",
  );
  const [galleryBannerSubtitle, setGalleryBannerSubtitle] = useState(
    initialProfile?.start_here_config?.gallery_banner_subtitle ??
      "这里陈列着正在读的书、深夜写下的随笔、定格的胶片与私藏唱片。",
  );
  const [sectionBanners, setSectionBanners] = useState<
    Partial<Record<GalleryFilter, SectionBannerConfig>>
  >(initialProfile?.start_here_config?.section_banners ?? {});
  const [activeBannerTab, setActiveBannerTab] = useState<GalleryFilter>("all");
  const [dailyFigureHeading, setDailyFigureHeading] = useState(
    initialProfile?.start_here_config?.daily_figure_heading ?? "Portrait in Focus",
  );
  const [dailyLuminaires, setDailyLuminaires] = useState<DailyLuminaireItem[]>(
    initialProfile?.start_here_config?.daily_luminaires ?? [],
  );
  const luminaireInputRef = useRef<HTMLInputElement>(null);
  const activeLuminaireUploadIdRef = useRef<string | null>(null);
  const [portalHeadline, setPortalHeadline] = useState(
    initialProfile?.start_here_config?.portal_headline ?? "Embrace your own life",
  );
  const [portalVideoUrl, setPortalVideoUrl] = useState(
    initialProfile?.start_here_config?.portal_video_url ?? "",
  );
  const [portalSectionVideos, setPortalSectionVideos] = useState<
    Partial<Record<GalleryFilter, string>>
  >(initialProfile?.start_here_config?.portal_section_videos ?? {});
  const [nowText, setNowText] = useState(() =>
    (initialProfile?.start_here_config?.now_items ?? [])
      .map((i) => `${i.title} | ${i.detail}`)
      .join("\n"),
  );
  const [usesText, setUsesText] = useState(() =>
    (initialProfile?.start_here_config?.uses_items ?? [])
      .map((i) => `${i.name} | ${i.category} | ${i.note}`)
      .join("\n"),
  );
  const [linksText, setLinksText] = useState(() =>
    (initialProfile?.start_here_config?.friend_links ?? [])
      .map((i) => `${i.name} | ${i.url}${i.note ? ` | ${i.note}` : ""}`)
      .join("\n"),
  );
  const [socialJson, setSocialJson] = useState(
    JSON.stringify(initialProfile?.social_links ?? DEFAULT_SOCIALS, null, 2),
  );
  const [startHereTitle, setStartHereTitle] = useState(
    initialProfile?.start_here_config?.title ?? "Start Here",
  );
  const [startHereSubtitle, setStartHereSubtitle] = useState(
    initialProfile?.start_here_config?.subtitle ??
      "初次见面，从这三篇认识我。",
  );
  const [featuredSlugs, setFeaturedSlugs] = useState<string[]>(
    initialProfile?.start_here_config?.featured_slugs ?? [],
  );

  type UploadField =
    | "avatar"
    | "portrait"
    | "hero_backdrop"
    | "gallery_banner"
    | "portal_video"
    | `section_video:${GalleryFilter}`
    | `section_banner:${GalleryFilter}`
    | `luminaire:${string}`;
  const [uploadingField, setUploadingField] = useState<UploadField | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isSaving, startSave] = useTransition();

  const flash = (kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const handleUpload = async (field: UploadField, file: File) => {
    setUploadingField(field);
    const isVideoField = field === "portal_video" || field.startsWith("section_video:");
    const res = isVideoField
      ? await uploadVideoToMediaBucket(file)
      : await uploadToMediaBucket(file, "profile");
    setUploadingField(null);
    if (res.error) {
      flash("err", res.error);
      return;
    }
    if (res.url) {
      if (field === "avatar") setAvatarUrl(res.url);
      else if (field === "portrait") setPortraitUrl(res.url);
      else if (field === "hero_backdrop") setHeroBackdropUrl(res.url);
      else if (field === "gallery_banner") setGalleryBannerUrl(res.url);
      else if (field === "portal_video") setPortalVideoUrl(res.url);
      else if (field.startsWith("section_video:")) {
        const key = field.slice("section_video:".length) as GalleryFilter;
        setPortalSectionVideos((prev) => ({ ...prev, [key]: res.url }));
      } else if (field.startsWith("section_banner:")) {
        const key = field.slice("section_banner:".length) as GalleryFilter;
        setSectionBanners((prev) => ({
          ...prev,
          [key]: { ...(prev[key] ?? {}), image_url: res.url },
        }));
      } else if (field.startsWith("luminaire:")) {
        const itemId = field.slice("luminaire:".length);
        setDailyLuminaires((prev) =>
          prev.map((item) => (item.id === itemId ? { ...item, photo_url: res.url! } : item)),
        );
      }
      flash("ok", "素材已上传，点击右上角「保存并刷新前台」生效");
    }
  };

  const toggleFeaturedSlug = (slug: string) => {
    setFeaturedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 3) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let parsedSocials: { label: string; url: string }[];
    try {
      const parsed = JSON.parse(socialJson);
      if (!Array.isArray(parsed)) throw new Error("需为 JSON 数组");
      parsedSocials = parsed.map((item) => ({
        label: String(item.label ?? "").trim(),
        url: String(item.url ?? "").trim(),
      }));
    } catch {
      flash("err", "社交外链 JSON 格式有误，请检查括号与引号。");
      return;
    }

    startSave(async () => {
      const res = await saveProfileAction({
        display_name: displayName,
        monogram,
        slogan,
        bio,
        avatar_url: avatarUrl || null,
        portrait_url: portraitUrl || null,
        live_status: liveStatus,
        location,
        social_links: parsedSocials,
        start_here_config: {
          title: startHereTitle.trim() || "Start Here",
          subtitle: startHereSubtitle.trim(),
          featured_slugs: featuredSlugs.slice(0, 3),
          hero_backdrop_url: heroBackdropUrl.trim() || undefined,
          gallery_banner_url: galleryBannerUrl.trim() || undefined,
          gallery_banner_title: galleryBannerTitle.trim() || undefined,
          gallery_banner_subtitle: galleryBannerSubtitle.trim() || undefined,
          section_banners: Object.fromEntries(
            Object.entries(sectionBanners)
              .map(([k, cfg]) => [
                k,
                {
                  heading: cfg?.heading?.trim() || undefined,
                  eyebrow: cfg?.eyebrow?.trim() || undefined,
                  image_url: cfg?.image_url?.trim() || undefined,
                  title: cfg?.title?.trim() || undefined,
                  subtitle: cfg?.subtitle?.trim() || undefined,
                },
              ])
              .filter(
                ([, cfg]) =>
                  typeof cfg === "object" &&
                  Boolean(
                    cfg.heading || cfg.eyebrow || cfg.image_url || cfg.title || cfg.subtitle,
                  ),
              ),
          ),
          daily_figure_heading: dailyFigureHeading.trim() || undefined,
          daily_luminaires: dailyLuminaires
            .map((item) => ({
              id: item.id,
              name: item.name.trim(),
              photo_url: item.photo_url.trim(),
              subtitle: item.subtitle?.trim() || undefined,
              intro: item.intro.trim(),
              danmaku: item.danmaku?.map((s) => s.trim()).filter(Boolean),
              link_slug: item.link_slug?.trim() || undefined,
            }))
            .filter((item) => Boolean(item.name && item.photo_url)),
          portal_headline: portalHeadline.trim() || undefined,
          portal_video_url: portalVideoUrl.trim() || undefined,
          portal_section_videos: Object.fromEntries(
            Object.entries(portalSectionVideos)
              .map(([k, v]) => [k, (v ?? "").trim()])
              .filter(([, v]) => Boolean(v)),
          ),
          now_items: nowText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const [title, ...rest] = line.split("|").map((s) => s.trim());
              return { title: title || "近况", detail: rest.join(" | ") };
            })
            .filter((i) => i.title && i.detail),
          uses_items: usesText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const [name, category, ...rest] = line.split("|").map((s) => s.trim());
              return {
                name: name || "",
                category: category || "工具",
                note: rest.join(" | "),
              };
            })
            .filter((i) => i.name),
          friend_links: linksText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const [name, url, ...rest] = line.split("|").map((s) => s.trim());
              return {
                name: name || "",
                url: url || "#",
                note: rest.join(" | ") || undefined,
              };
            })
            .filter((i) => i.name && i.url),
        },
      });

      if (res.error) {
        flash("err", `保存失败：${res.error}`);
        return;
      }

      flash("ok", "报刊与头版配置已保存，前台首页已触发秒级更新");
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* 顶栏 */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-muted">
            Broadsheet Masthead & Front Page · Live Config
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-wide">
            报刊与头版设置<span className="text-accent">.</span>
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            配置报头大字、头版编者按、右栏「每日人物」专栏以及各版面眉标；前台版面将实时同步更新。
          </p>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-2.5 text-[13.5px] font-medium text-canvas transition-colors hover:bg-accent hover:text-[#FBF3EA] disabled:opacity-60"
        >
          {isSaving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" strokeWidth={1.7} />
          )}
          <span>保存并刷新前台</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 左栏：报头与头版编者按文案、侧栏头像、社交外链、Now / Uses / Links */}
        <div className="space-y-6 lg:col-span-6">
          <section className="space-y-4 rounded-[22px] border border-subtle bg-card p-6 shadow-card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-lg font-semibold">报头与头版编者按文案</h2>
              <span className="font-mono text-[10.5px] text-muted">PAGE A1 · MASTHEAD</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  报头大字署名（Masthead）
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 font-serif text-[15px] focus:border-accent/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  报头印章 / 刊徽
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={monogram}
                  onChange={(e) => setMonogram(e.target.value)}
                  className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 font-serif text-[15px] focus:border-accent/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  出版地 / 坐标
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 font-mono text-[13.5px] focus:border-accent/50 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                报头副刊口号（Slogan · 展示于报头大字下方）
              </label>
              <input
                type="text"
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 font-serif text-[15.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                头版左栏编者按（Colophon · 按回车分行）
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 text-[14px] leading-7 focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                  报头实时状态栏（建议用 · 分隔状态与详情）
                </label>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[11.5px] text-muted">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  实时状态
                </span>
              </div>
              <input
                type="text"
                value={liveStatus}
                onChange={(e) => setLiveStatus(e.target.value)}
                placeholder="例如：在线 · 正在构思下一篇随笔"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2.5 text-[14px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            {/* 侧栏与作者头像 */}
            <div className="flex items-center gap-4 border-t border-subtle pt-4">
              <div className="size-14 shrink-0 overflow-hidden rounded-full border border-subtle bg-canvas">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatarUrl || "/images/hero-portrait.jpg"}
                  alt="头像预览"
                  className="size-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload("avatar", f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingField === "avatar"}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3.5 py-1.5 text-[12px] text-ink hover:border-accent/50"
                  >
                    {uploadingField === "avatar" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" strokeWidth={1.6} />
                    )}
                    <span>上传作者头像</span>
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl("")}
                      title="恢复默认"
                      className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                    >
                      <RotateCcw className="size-3" />
                      <span>默认</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="或粘贴头像 URL（用于侧栏与文章署名）"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 社交外链 JSON */}
          <section className="space-y-3 rounded-[22px] border border-subtle bg-card p-6 shadow-card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-lg font-semibold">社交外链 JSON</h2>
              <span className="font-mono text-[10.5px] text-muted">
                {`[{"label": "...", "url": "..."}]`}
              </span>
            </div>
            <textarea
              rows={6}
              value={socialJson}
              onChange={(e) => setSocialJson(e.target.value)}
              spellCheck={false}
              className="w-full rounded-[14px] border border-subtle bg-canvas p-4 font-mono text-[12.5px] leading-6 text-ink focus:border-accent/50 focus:outline-none"
            />
          </section>

          {/* Start Here 精选配置 */}
          <section className="space-y-4 rounded-[22px] border border-subtle bg-card p-6 shadow-card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-lg font-semibold">Start Here 导览推荐</h2>
              <span className="font-mono text-[11px] text-accent">
                已选 {featuredSlugs.length} / 3 篇
              </span>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={startHereTitle}
                onChange={(e) => setStartHereTitle(e.target.value)}
                placeholder="Start Here"
                className="w-full rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[13px] focus:border-accent/50 focus:outline-none"
              />
              <textarea
                rows={2}
                value={startHereSubtitle}
                onChange={(e) => setStartHereSubtitle(e.target.value)}
                placeholder="初次见面，从这三篇认识我。"
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[13.5px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                点选最多 3 篇已发布代表作
              </p>
              {publishedEntries.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-subtle p-4 text-xs text-muted">
                  暂无已发布文章。先在写作台发布内容后，即可在此勾选推荐。
                </p>
              ) : (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {publishedEntries.map((item) => {
                    const order = featuredSlugs.indexOf(item.slug);
                    const selected = order !== -1;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleFeaturedSlug(item.slug)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2 text-left text-[13px] transition-colors",
                            selected
                              ? "border-accent bg-accent/10 text-ink"
                              : "border-subtle bg-canvas/60 text-muted hover:text-ink",
                          )}
                        >
                          <span className="truncate font-serif">
                            {item.title || item.slug}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                            {selected ? (
                              <span className="inline-flex items-center gap-1 text-accent">
                                <Check className="size-3.5" strokeWidth={2} />
                                0{order + 1}
                              </span>
                            ) : (
                              <span className="opacity-50">{item.card_type}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Now / 常用工具 / 友链 配置（驱动 /now 页面） */}
          <section className="space-y-4 rounded-[22px] border border-subtle bg-card p-6 shadow-card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-lg font-semibold">Now · 此时此刻与友链</h2>
              <span className="font-mono text-[10.5px] text-muted">/now 页面</span>
            </div>

            <div className="space-y-2">
              <label className="block font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                近期专注（每行一条：标题 | 说明，留空使用默认文案）
              </label>
              <textarea
                rows={3}
                value={nowText}
                onChange={(e) => setNowText(e.target.value)}
                placeholder={"长期写作 | 持续打磨 Marsflier 数字报刊\n深度阅读 | 每天安静读完一章好书"}
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[12.5px] leading-relaxed focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                常用工具 Uses（每行一条：工具名 | 分类 | 简介）
              </label>
              <textarea
                rows={3}
                value={usesText}
                onChange={(e) => setUsesText(e.target.value)}
                placeholder={"Antigravity | AI 工程 | 主力 AI 编程搭档\n微信读书 | 阅读 | 同步站内数字书架"}
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 text-[12.5px] leading-relaxed focus:border-accent/50 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                友链 Links（每行一条：名称 | 链接 | 一句话简介）
              </label>
              <textarea
                rows={3}
                value={linksText}
                onChange={(e) => setLinksText(e.target.value)}
                placeholder={"某位朋友的博客 | https://example.com | 写得很好的独立创作者"}
                className="w-full resize-none rounded-[12px] border border-subtle bg-canvas px-3.5 py-2 font-mono text-[12px] leading-relaxed focus:border-accent/50 focus:outline-none"
              />
            </div>
          </section>
        </div>

        {/* 右栏：头版「每日人物」专栏 + 各版面眉标与大标题 + 旧版素材归档 */}
        <div className="space-y-6 lg:col-span-6">
          {/* 1. 头版右栏「Portrait in Focus · 每日人物」专栏（独立顶层配置卡） */}
          <section className="space-y-4 rounded-[22px] border border-accent/30 bg-card p-6 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
                  PAGE A1 RIGHT COLUMN · PORTRAIT IN FOCUS
                </p>
                <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
                  头版「每日人物」专栏
                </h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  展示在头版右侧纪念/人物专栏。照片完整保持原始比例（不裁剪、不加黑边），姓名自动渲染行楷/花体，多位人物支持点击切换。
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDailyLuminaires((prev) => [
                    ...prev,
                    {
                      id: `lum-${Date.now()}`,
                      name: "",
                      photo_url: "",
                      subtitle: "",
                      intro: "",
                      danmaku: [],
                    },
                  ])
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-[#11100E] transition-all hover:brightness-110"
              >
                <Plus className="size-3.5" strokeWidth={2} />
                <span>添加人物</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                专栏眉标（显示在头版右栏顶部，如 Portrait in Focus）
              </label>
              <input
                type="text"
                value={dailyFigureHeading}
                onChange={(e) => setDailyFigureHeading(e.target.value)}
                placeholder="Portrait in Focus"
                className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-2 text-[14px] focus:border-accent/50 focus:outline-none"
              />
            </div>

            {/* 隐藏文件选择器，供所有每日人物卡片共用 */}
            <input
              ref={luminaireInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                const targetId = activeLuminaireUploadIdRef.current;
                if (f && targetId) {
                  void handleUpload(`luminaire:${targetId}`, f);
                }
                e.target.value = "";
              }}
            />

            {dailyLuminaires.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-subtle bg-canvas/50 px-4 py-6 text-center text-[12px] text-muted">
                尚未添加任何头版人物。点击右上角「添加人物」上传原比例照片、姓名与简介；未添加时头版右栏将自动用精选文章补齐。
              </div>
            ) : (
              <div className="space-y-3">
                {dailyLuminaires.map((item, idx) => {
                  const isUploadingThis = uploadingField === `luminaire:${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className="rounded-[14px] border border-subtle bg-canvas/70 p-3.5 shadow-sm"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent">
                          #{String(idx + 1).padStart(2, "0")} · {item.name || "未命名人物"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setDailyLuminaires((prev) => {
                                const next = [...prev];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return next;
                              })
                            }
                            title="上移"
                            className="grid size-7 place-items-center rounded-full border border-subtle text-muted hover:text-ink disabled:opacity-30"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === dailyLuminaires.length - 1}
                            onClick={() =>
                              setDailyLuminaires((prev) => {
                                const next = [...prev];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                return next;
                              })
                            }
                            title="下移"
                            className="grid size-7 place-items-center rounded-full border border-subtle text-muted hover:text-ink disabled:opacity-30"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDailyLuminaires((prev) =>
                                prev.filter((x) => x.id !== item.id),
                              )
                            }
                            title="删除此人物"
                            className="grid size-7 place-items-center rounded-full border border-subtle text-muted hover:border-red-400/50 hover:text-red-500"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-[130px_1fr]">
                        {/* 照片预览与上传（完整原比例展示） */}
                        <div className="space-y-2">
                          <div className="relative overflow-hidden rounded-[10px] border border-subtle bg-card/80">
                            {item.photo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.photo_url}
                                alt={item.name || "预览"}
                                className="block h-auto w-full"
                              />
                            ) : (
                              <div className="grid aspect-[3/4] place-items-center px-2 text-center text-[11px] text-muted">
                                原比例完整展示（不裁剪）
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isUploadingThis}
                            onClick={() => {
                              activeLuminaireUploadIdRef.current = item.id;
                              luminaireInputRef.current?.click();
                            }}
                            className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-subtle bg-card px-2.5 py-1.5 text-[11.5px] font-medium text-ink transition-colors hover:border-accent/50"
                          >
                            {isUploadingThis ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Upload className="size-3.5" />
                            )}
                            <span>{isUploadingThis ? "上传中…" : "上传照片"}</span>
                          </button>
                        </div>

                        {/* 文案表单 */}
                        <div className="space-y-2.5">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                setDailyLuminaires((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id ? { ...x, name: e.target.value } : x,
                                  ),
                                )
                              }
                              placeholder="人物姓名（中文行楷 / 英文花体）"
                              className="w-full rounded-[8px] border border-subtle bg-card px-3 py-1.5 text-[13px] focus:border-accent/50 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={item.subtitle ?? ""}
                              onChange={(e) =>
                                setDailyLuminaires((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, subtitle: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                              placeholder="身份 / 年份（如 华人厨师 / 1930–2026）"
                              className="w-full rounded-[8px] border border-subtle bg-card px-3 py-1.5 text-[13px] focus:border-accent/50 focus:outline-none"
                            />
                          </div>

                          <input
                            type="url"
                            value={item.photo_url}
                            onChange={(e) =>
                              setDailyLuminaires((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, photo_url: e.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder="或直接粘贴照片 URL"
                            className="w-full rounded-[8px] border border-subtle bg-card px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                          />

                          <textarea
                            rows={3}
                            value={item.intro}
                            onChange={(e) =>
                              setDailyLuminaires((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, intro: e.target.value } : x,
                                ),
                              )
                            }
                            placeholder="人物简介 / 纪念文字（印在照片下方，支持多句正文）"
                            className="w-full rounded-[8px] border border-subtle bg-card px-3 py-1.5 text-[12.5px] leading-relaxed focus:border-accent/50 focus:outline-none"
                          />

                          <div className="space-y-1">
                            <select
                              value={item.link_slug ?? ""}
                              onChange={(e) =>
                                setDailyLuminaires((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, link_slug: e.target.value || undefined }
                                      : x,
                                  ),
                                )
                              }
                              className="w-full rounded-[8px] border border-subtle bg-card px-2.5 py-1.5 text-[12px] focus:border-accent/50 focus:outline-none"
                            >
                              <option value="">不关联站内文章（纯头版人物专栏）</option>
                              {publishedEntries.map((entry) => (
                                <option key={entry.id} value={entry.slug}>
                                  关联文章：{entry.title || entry.slug}
                                </option>
                              ))}
                            </select>
                            <p className="text-[10.5px] text-muted">
                              关联后，点击头版人物照片或标题可直接进入对应文章阅读。
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. 各版面眉标与大标题（Section Banners） */}
          <section className="space-y-4 rounded-[22px] border border-subtle bg-card p-6 shadow-card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-semibold">各版面眉标与大标题</h2>
                <p className="mt-0.5 text-[12px] text-muted">
                  自定义切换到不同栏目（随笔 / 闪念 / 胶片 / 藏书 / 黑胶等）时顶部显示的版面眉标与标题。
                </p>
              </div>
              <input
                ref={sectionBannerInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  const targetKey = activeBannerUploadRef.current;
                  if (f && targetKey) {
                    void handleUpload(`section_banner:${targetKey}`, f);
                  }
                  e.target.value = "";
                }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "LIBRARY"],
                  ["essay", "ESSAYS"],
                  ["thought", "FRAGMENTS"],
                  ["photo", "FRAMES"],
                  ["media", "MEDIA"],
                  ["figures", "LUMINAIRES"],
                  ["politics", "DISCOURSE"],
                  ["prompts", "VIBE PROMPTS"],
                  ["tech", "ENGINEERING"],
                  ["study", "STUDY NOTES"],
                  ["music", "VINYL"],
                  ["bookshelf", "EX LIBRIS"],
                  ["archive", "CHRONICLE"],
                  ["now", "NOW"],
                  ["graph", "CONSTELLATION"],
                  ["annual", "ANNUAL"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveBannerTab(k)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] transition-colors",
                    activeBannerTab === k
                      ? "bg-accent text-[#171412]"
                      : "border border-subtle bg-canvas text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {(() => {
              const current = sectionBanners[activeBannerTab] ?? {};
              const fieldKey: UploadField = `section_banner:${activeBannerTab}`;
              return (
                <div className="space-y-2.5 rounded-[14px] border border-subtle bg-canvas/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                      当前编辑版面：{activeBannerTab}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingField === fieldKey}
                        onClick={() => {
                          activeBannerUploadRef.current = activeBannerTab;
                          sectionBannerInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-subtle bg-card px-2.5 py-1 text-[11px] text-ink hover:border-accent/50"
                      >
                        {uploadingField === fieldKey ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Upload className="size-3" strokeWidth={1.6} />
                        )}
                        <span>上传横幅图</span>
                      </button>
                      {(current.heading ||
                        current.eyebrow ||
                        current.image_url ||
                        current.title ||
                        current.subtitle) && (
                        <button
                          type="button"
                          onClick={() =>
                            setSectionBanners((prev) => {
                              const next = { ...prev };
                              delete next[activeBannerTab];
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                        >
                          <RotateCcw className="size-3" />
                          <span>重置</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={current.eyebrow ?? ""}
                      onChange={(e) =>
                        setSectionBanners((prev) => ({
                          ...prev,
                          [activeBannerTab]: {
                            ...(prev[activeBannerTab] ?? {}),
                            eyebrow: e.target.value,
                          },
                        }))
                      }
                      placeholder="版面英文眉标（如 SECTION B · ESSAYS）"
                      className="w-full rounded-[10px] border border-subtle bg-card px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={current.heading ?? ""}
                      onChange={(e) =>
                        setSectionBanners((prev) => ({
                          ...prev,
                          [activeBannerTab]: {
                            ...(prev[activeBannerTab] ?? {}),
                            heading: e.target.value,
                          },
                        }))
                      }
                      placeholder="版面大标题（如 随笔 / 闪念 / 藏书）"
                      className="w-full rounded-[10px] border border-subtle bg-card px-3 py-1.5 font-serif text-[13px] font-semibold focus:border-accent/50 focus:outline-none"
                    />
                  </div>

                  {current.image_url && (
                    <div className="aspect-[24/8] w-full overflow-hidden rounded-[10px] border border-subtle bg-[#07070A]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={current.image_url}
                        alt=""
                        className="size-full object-cover"
                      />
                    </div>
                  )}

                  <input
                    type="url"
                    value={current.image_url ?? ""}
                    onChange={(e) =>
                      setSectionBanners((prev) => ({
                        ...prev,
                        [activeBannerTab]: {
                          ...(prev[activeBannerTab] ?? {}),
                          image_url: e.target.value,
                        },
                      }))
                    }
                    placeholder="可选：版面横幅图 URL（留空即使用纯排印报刊眉标）"
                    className="w-full rounded-[10px] border border-subtle bg-card px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={current.title ?? ""}
                    onChange={(e) =>
                      setSectionBanners((prev) => ({
                        ...prev,
                        [activeBannerTab]: {
                          ...(prev[activeBannerTab] ?? {}),
                          title: e.target.value,
                        },
                      }))
                    }
                    placeholder="版面副刊导语标题（留空使用默认文案）"
                    className="w-full rounded-[10px] border border-subtle bg-card px-3 py-1.5 font-serif text-[13px] focus:border-accent/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={current.subtitle ?? ""}
                    onChange={(e) =>
                      setSectionBanners((prev) => ({
                        ...prev,
                        [activeBannerTab]: {
                          ...(prev[activeBannerTab] ?? {}),
                          subtitle: e.target.value,
                        },
                      }))
                    }
                    placeholder="版面副刊简介（留空使用默认文案）"
                    className="w-full rounded-[10px] border border-subtle bg-card px-3 py-1.5 text-[12px] text-muted focus:border-accent/50 focus:outline-none"
                  />
                </div>
              );
            })()}
          </section>

          {/* 3. 旧版背景与悬停视频归档（默认折叠，保留数据库字段不丢失） */}
          <details className="group rounded-[22px] border border-subtle bg-card/70 shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4">
              <div>
                <h2 className="font-serif text-[15px] font-semibold text-muted group-open:text-ink">
                  旧版背景图与悬停视频归档
                </h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  当前已切换为纯报刊头版与通栏排版，以下旧版全屏底图、3:4 扉页肖像和门厅视频暂未展示，但数据完整保留。
                </p>
              </div>
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>

            <div className="space-y-5 border-t border-subtle px-6 py-5">
              {/* 3:4 主视觉肖像 */}
              <div className="flex items-start gap-4">
                <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-[10px] border border-subtle bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={portraitUrl || "/images/hero-portrait.jpg"}
                    alt="肖像预览"
                    className="size-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUpload("portrait", f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingField === "portrait"}
                      onClick={() => portraitInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3 py-1 text-[11.5px] text-ink hover:border-accent/50"
                    >
                      {uploadingField === "portrait" ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Upload className="size-3" strokeWidth={1.6} />
                      )}
                      <span>上传 3:4 扉页肖像</span>
                    </button>
                    {portraitUrl && (
                      <button
                        type="button"
                        onClick={() => setPortraitUrl("")}
                        className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                      >
                        <RotateCcw className="size-3" />
                        <span>默认</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={portraitUrl}
                    onChange={(e) => setPortraitUrl(e.target.value)}
                    placeholder="或粘贴 3:4 肖像 URL"
                    className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                  />
                </div>
              </div>

              {/* 旧版全幅暗夜底图 */}
              <div className="space-y-2 border-t border-subtle pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                    旧版全幅背景底图（16:9）
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={heroBackdropInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUpload("hero_backdrop", f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingField === "hero_backdrop"}
                      onClick={() => heroBackdropInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11px] text-ink hover:border-accent/50"
                    >
                      {uploadingField === "hero_backdrop" ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Upload className="size-3" strokeWidth={1.6} />
                      )}
                      <span>更换</span>
                    </button>
                    {heroBackdropUrl && (
                      <button
                        type="button"
                        onClick={() => setHeroBackdropUrl("")}
                        className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                      >
                        <RotateCcw className="size-3" />
                        <span>默认</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="url"
                  value={heroBackdropUrl}
                  onChange={(e) => setHeroBackdropUrl(e.target.value)}
                  placeholder="首页背景底图 URL"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                />
              </div>

              {/* 旧版画廊看板图与标题 */}
              <div className="space-y-2 border-t border-subtle pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                    旧版画廊看板图与标语
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={galleryBannerInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUpload("gallery_banner", f);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingField === "gallery_banner"}
                      onClick={() => galleryBannerInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11px] text-ink hover:border-accent/50"
                    >
                      {uploadingField === "gallery_banner" ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Upload className="size-3" strokeWidth={1.6} />
                      )}
                      <span>更换</span>
                    </button>
                    {galleryBannerUrl && (
                      <button
                        type="button"
                        onClick={() => setGalleryBannerUrl("")}
                        className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                      >
                        <RotateCcw className="size-3" />
                        <span>默认</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="url"
                  value={galleryBannerUrl}
                  onChange={(e) => setGalleryBannerUrl(e.target.value)}
                  placeholder="画廊看板图 URL"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                />
                <input
                  type="text"
                  value={galleryBannerTitle}
                  onChange={(e) => setGalleryBannerTitle(e.target.value)}
                  placeholder="画廊看板主标题"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-serif text-[13px] focus:border-accent/50 focus:outline-none"
                />
                <input
                  type="text"
                  value={galleryBannerSubtitle}
                  onChange={(e) => setGalleryBannerSubtitle(e.target.value)}
                  placeholder="画廊看板副标题"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 text-[12px] text-muted focus:border-accent/50 focus:outline-none"
                />
              </div>

              {/* 旧版门厅标语与悬停视频 */}
              <div className="space-y-3 border-t border-subtle pt-4">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                  <Film className="size-3.5 text-accent" strokeWidth={1.6} />
                  旧版门厅标语与悬停视频
                </span>
                <input
                  type="text"
                  value={portalHeadline}
                  onChange={(e) => setPortalHeadline(e.target.value)}
                  placeholder="Embrace your own life"
                  className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 text-[13px] focus:border-accent/50 focus:outline-none"
                />
                <input
                  ref={portalVideoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload("portal_video", f);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={sectionVideoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    const targetKey = activeSectionUploadRef.current;
                    if (f && targetKey) {
                      void handleUpload(`section_video:${targetKey}`, f);
                    }
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={portalVideoUrl}
                    onChange={(e) => setPortalVideoUrl(e.target.value)}
                    placeholder="默认循环视频 URL"
                    className="w-full rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 font-mono text-[11.5px] focus:border-accent/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={uploadingField === "portal_video"}
                    onClick={() => portalVideoInputRef.current?.click()}
                    className="shrink-0 rounded-full border border-subtle bg-canvas px-3 py-1.5 text-[11px] text-ink hover:border-accent/50"
                  >
                    上传
                  </button>
                </div>

                <div className="grid gap-2">
                  {(
                    [
                      { key: "all", label: "全部" },
                      { key: "essay", label: "随笔" },
                      { key: "thought", label: "闪念" },
                      { key: "photo", label: "影像" },
                      { key: "media", label: "书影音" },
                      { key: "music", label: "音乐" },
                      { key: "bookshelf", label: "书架" },
                    ] as const
                  ).map(({ key, label }) => {
                    const val = portalSectionVideos[key] ?? "";
                    const fieldKey: UploadField = `section_video:${key}`;
                    return (
                      <div key={key} className="flex items-center gap-2">
                        <span className="w-14 shrink-0 text-[11.5px] text-muted">{label}</span>
                        <input
                          type="url"
                          value={val}
                          onChange={(e) =>
                            setPortalSectionVideos((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder={`悬停「${label}」视频 URL`}
                          className="w-full rounded-[8px] border border-subtle bg-canvas px-2.5 py-1 font-mono text-[11px] focus:border-accent/50 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={uploadingField === fieldKey}
                          onClick={() => {
                            activeSectionUploadRef.current = key;
                            sectionVideoInputRef.current?.click();
                          }}
                          className="shrink-0 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11px] text-ink hover:border-accent/50"
                        >
                          上传
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={cn(
            "fixed bottom-6 right-6 z-50 rounded-full px-5 py-2.5 text-[13px] shadow-xl",
            notice.kind === "ok" ? "bg-ink text-canvas" : "bg-red-600 text-white",
          )}
        >
          {notice.text}
        </div>
      )}
    </form>
  );
}
