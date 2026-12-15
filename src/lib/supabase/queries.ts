import { isListedEntry } from "@/lib/entry-access";
import { normalizeAspectRatio } from "@/lib/aspect";
import { resolveDbEntryCollection } from "@/lib/collections";
import { entries as mockEntries, profile as mockProfile } from "@/lib/mock-data";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import type {
  CoverTemplate,
  DbEntry,
  DbSiteProfile,
  Entry,
  FavoriteTrack,
  MediaKind,
  Profile,
  SocialLink,
} from "@/lib/types";

/* ------------------------------------------------------------------
 * 同域图片代理包装：将 Supabase Storage / Wikimedia 图片转为自有域名代理，
 * 让国内访客无需直连海外域名也能稳定加载封面与肖像。
 * ------------------------------------------------------------------ */
function proxifyPublicMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return trimmed;
  try {
    const u = new URL(trimmed);
    const supaHost = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : "";
    const isSupaPublic =
      supaHost &&
      u.hostname === supaHost &&
      u.pathname.startsWith("/storage/v1/object/public/");
    const isWikiMedia = u.hostname === "upload.wikimedia.org";
    if (isSupaPublic || isWikiMedia) {
      const encoded = Buffer.from(trimmed, "utf8").toString("base64url");
      return `/api/media-proxy/${encoded}`;
    }
  } catch {
    /* ignore */
  }
  return trimmed;
}

function proxifyMarkdownImages(md: string): string {
  return md.replace(
    /!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/g,
    (full, alt: string, url: string) => {
      const next = proxifyPublicMediaUrl(url);
      return next !== url ? `![${alt}](${next})` : full;
    },
  );
}

/* ------------------------------------------------------------------
 * DB 行 -> 前端模型映射
 * ------------------------------------------------------------------ */

function inferSocialIcon(label: string, url: string): SocialLink["icon"] {
  const hay = `${label} ${url}`.toLowerCase();
  if (hay.includes("github")) return "github";
  if (hay.includes("mail") || hay.includes("email") || url.startsWith("mailto:")) return "mail";
  if (hay.includes("rss") || hay.includes("feed")) return "rss";
  if (hay.includes("x") || hay.includes("twitter") || hay.includes("douyin") || hay.includes("weibo")) {
    return "at";
  }
  return "globe";
}

function parseLiveStatus(raw: string): { label: string; detail: string } {
  const parts = raw.split(/[·•|]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { label: parts[0], detail: parts.slice(1).join(" · ") };
  }
  return { label: "在线", detail: raw.trim() || mockProfile.status.detail };
}

function mapProfile(row: DbSiteProfile): Profile {
  const bioLines = row.bio
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const socials: SocialLink[] =
    Array.isArray(row.social_links) && row.social_links.length > 0
      ? row.social_links
          .filter((item) => item && typeof item.label === "string" && typeof item.url === "string")
          .filter(({ url }) => !/^(mailto:hello@example\.com|https?:\/\/example\.com\/?)$/i.test(url.trim()))
          .map((item) => ({
            label: item.label,
            href: /^https?:\/\/github\.com\/?$/i.test(item.url.trim())
              ? "https://github.com/ThomasMarsflier"
              : item.url,
            icon: inferSocialIcon(item.label, item.url),
          }))
      : mockProfile.socials;

  const startHere = row.start_here_config ?? {};

  return {
    name: row.display_name || mockProfile.name,
    name_en: row.location ? `${row.monogram} · ${row.location}` : mockProfile.name_en,
    seal: row.monogram || mockProfile.seal,
    slogan: row.slogan || mockProfile.slogan,
    bio: bioLines.length > 0 ? bioLines : mockProfile.bio,
    location: row.location || undefined,
    avatar_url: proxifyPublicMediaUrl(row.avatar_url) || mockProfile.avatar_url,
    portrait_url: proxifyPublicMediaUrl(row.portrait_url) || mockProfile.portrait_url,
    hero_backdrop_url:
      proxifyPublicMediaUrl(startHere.hero_backdrop_url) || mockProfile.hero_backdrop_url,
    gallery_banner_url:
      proxifyPublicMediaUrl(startHere.gallery_banner_url) || mockProfile.gallery_banner_url,
    gallery_banner_title:
      (startHere.gallery_banner_title?.trim() || mockProfile.gallery_banner_title).replace(/Enbrace your freedom\.Refuse to care emotions of others/g, "Embrace your freedom. Live beyond the expectations of others."),
    gallery_banner_subtitle:
      startHere.gallery_banner_subtitle?.trim() || mockProfile.gallery_banner_subtitle,
    section_banners: startHere.section_banners ?? undefined,
    now_updated_at: row.updated_at,
    now_items: Array.isArray(startHere.now_items) ? startHere.now_items : undefined,
    uses_items: Array.isArray(startHere.uses_items) ? startHere.uses_items : undefined,
    friend_links: Array.isArray(startHere.friend_links) ? startHere.friend_links : undefined,
    daily_figure_heading: startHere.daily_figure_heading?.trim() || "Daily Luminaire.",
    daily_figure_slugs: Array.isArray(startHere.daily_figure_slugs)
      ? startHere.daily_figure_slugs.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      : undefined,
    daily_luminaires: Array.isArray(startHere.daily_luminaires)
      ? startHere.daily_luminaires
          .filter((item) => item && typeof item.photo_url === "string" && item.photo_url.trim())
          .map((item) => ({
            ...item,
            photo_url: proxifyPublicMediaUrl(item.photo_url) || item.photo_url,
          }))
      : [],
    edition_config: startHere.edition_config ?? undefined,
    portal_headline: startHere.portal_headline?.trim() || mockProfile.portal_headline,
    portal_video_url: startHere.portal_video_url?.trim() || mockProfile.portal_video_url,
    portal_section_videos: {
      ...(mockProfile.portal_section_videos ?? {}),
      ...(startHere.portal_section_videos ?? {}),
    },
    status: parseLiveStatus(row.live_status),
    socials,
    start_here: {
      title: startHere.title || "Start Here",
      intro: startHere.subtitle || mockProfile.start_here.intro,
      featured_slugs:
        Array.isArray(startHere.featured_slugs) && startHere.featured_slugs.length > 0
          ? startHere.featured_slugs
          : mockProfile.start_here.featured_slugs,
    },
  };
}

function estimateReadingMinutes(content: string): number {
  const plain = content.replace(/[#*`>\-\[\]()!]/g, "").trim();
  return Math.max(1, Math.round(plain.length / 320));
}

function normalizeCoverTemplate(t: DbEntry["cover_template"]): CoverTemplate {
  if (t === "editorial-classic" || t === "editorial-minimal" || t === "editorial-accent") {
    return t;
  }
  return "editorial-classic";
}

function normalizeMediaKind(v: unknown): MediaKind {
  if (v === "book" || v === "film" || v === "music") return v;
  return "book";
}

function mapEntry(row: DbEntry): Entry {
  const meta = row.meta ?? {};
  const createdAt = row.published_at || row.created_at;
  const content = proxifyMarkdownImages(row.content_md || "");
  const proxiedCover = proxifyPublicMediaUrl(row.cover_url) || null;
  const excerpt =
    row.excerpt?.trim() ||
    content
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, "").trim())
      .find(Boolean) ||
    "";

  const aspectRatio = normalizeAspectRatio(
    row.aspect_ratio,
    row.card_type === "memo" ? "1:1" : "3:4",
  );

  const proxiedOriginal =
    typeof meta.original_url === "string" && meta.original_url.trim()
      ? proxifyPublicMediaUrl(meta.original_url)
      : undefined;

  const base = {
    id: row.id,
    slug: row.slug,
    title: row.title?.trim() || excerpt.slice(0, 16) || "无题",
    excerpt,
    original_url: proxiedOriginal,
    content,
    tags: Array.isArray(row.tags) ? row.tags : [],
    created_at: createdAt,
    status: row.status,
    aspect_ratio: aspectRatio,
    is_pinned: row.is_pinned,
    views_count: row.views_count,
    collection: resolveDbEntryCollection(row),
    meta,
  };

  if (row.card_type === "memo") {
    return {
      ...base,
      type: "thought",
      cover_url: proxiedCover,
    };
  }

  if (row.card_type === "photo") {
    return {
      ...base,
      type: "photo",
      cover_url: proxiedCover || mockProfile.portrait_url,
      aspect: aspectRatio,
      location: typeof meta.location === "string" ? meta.location : "某处",
      camera: typeof meta.camera === "string" ? meta.camera : undefined,
    };
  }

  if (row.card_type === "media") {
    const rawRating = Number(meta.rating);
    const rating = Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 4.5;
    const creator =
      typeof meta.author === "string"
        ? meta.author
        : typeof meta.creator === "string"
          ? meta.creator
          : "";
    const verdict = typeof meta.verdict === "string" && meta.verdict.trim() ? meta.verdict : excerpt;

    return {
      ...base,
      type: "media",
      cover_url: proxiedCover || mockProfile.portrait_url,
      media_kind: normalizeMediaKind(meta.media_type),
      creator,
      rating,
      verdict,
    };
  }

  // essay
  const metaMinutes = Number(meta.reading_minutes);
  return {
    ...base,
    type: "essay",
    cover_url: proxiedCover,
    cover_template: normalizeCoverTemplate(row.cover_template),
    reading_minutes:
      Number.isFinite(metaMinutes) && metaMinutes > 0
        ? Math.round(metaMinutes)
        : estimateReadingMinutes(content),
  };
}

/* ------------------------------------------------------------------
 * 公开数据读取（环境变量未配置或库为空时优雅降级至 mock-data.ts）
 * ------------------------------------------------------------------ */

export async function getHomeData(): Promise<{
  profile: Profile;
  entries: Entry[];
  tracks: FavoriteTrack[];
  source: "supabase" | "mock";
}> {
  const supabase = createPublicClient();
  const fallbackEntries = mockEntries.filter((e) => e.status === "published");

  if (!supabase) {
    return { profile: mockProfile, entries: fallbackEntries, tracks: [], source: "mock" };
  }

  try {
    const [profileRes, entriesRes, memoBodiesRes, tracksRes] = await Promise.all([
      supabase.from("site_profile").select("*").eq("id", 1).maybeSingle<DbSiteProfile>(),
      supabase
        .from("entry_cards")
        // 首页仅需卡片元数据，不拉取动辄数万字的长文 content_md，将首屏 HTML 从 500KB+ 压缩至 ~25KB
        .select(
          "id, slug, card_type, aspect_ratio, title, excerpt, cover_url, cover_template, tags, meta, status, is_pinned, views_count, published_at, created_at",
        )
        .eq("status", "published")
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .returns<Omit<DbEntry, "content_md">[]>(),
      // FRAGMENTS 闪念卡片或未单独填写摘要的作品，单独轻量拉取文本以保证卡片正面永不空白
      supabase
        .from("entry_cards")
        .select("id, card_type, content_md")
        .eq("status", "published")
        .or("card_type.eq.memo,excerpt.is.null,excerpt.eq.")
        .returns<{ id: string; card_type: string; content_md: string | null }[]>(),
      supabase
        .from("favorite_tracks")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .returns<FavoriteTrack[]>(),
    ]);

    const resolvedProfile =
      !profileRes.error && profileRes.data ? mapProfile(profileRes.data) : mockProfile;
    const resolvedTracks = !tracksRes.error && tracksRes.data ? tracksRes.data : [];
    const memoBodyMap = new Map<string, string>(
      (!memoBodiesRes.error && memoBodiesRes.data ? memoBodiesRes.data : []).map((m) => [
        m.id,
        // 闪念保留全文；其他缺摘要的长文仅截前 320 字用于生成卡片摘要，避免首屏体积膨胀
        m.card_type === "memo" ? (m.content_md ?? "") : (m.content_md ?? "").slice(0, 320),
      ]),
    );

    if (!entriesRes.error && entriesRes.data) {
      const mapped = entriesRes.data.map((row) =>
        mapEntry({ ...row, content_md: memoBodyMap.get(row.id) ?? "" }),
      );
      if (
        mapped.length > 0 &&
        resolvedProfile.start_here.featured_slugs.every(
          (slug) => !mapped.some((e) => e.slug === slug),
        )
      ) {
        resolvedProfile.start_here.featured_slugs = mapped.slice(0, 3).map((e) => e.slug);
      }
      return {
        profile: resolvedProfile,
        entries: mapped.filter(isListedEntry),
        tracks: resolvedTracks,
        source: "supabase",
      };
    }

    return {
      profile: resolvedProfile,
      entries: fallbackEntries,
      tracks: resolvedTracks,
      source: "mock",
    };
  } catch {
    return { profile: mockProfile, entries: fallbackEntries, tracks: [], source: "mock" };
  }
}

export async function getPublishedEntryBySlug(slug: string, sessionClient?: Awaited<ReturnType<typeof createClient>>): Promise<{
  entry: Entry | null;
  profile: Profile;
  essayIssue?: number;
}> {
  const { profile, entries } = await getHomeData();
  const essayIssueIdx = entries
    .filter((e) => e.type === "essay")
    .findIndex((e) => e.slug === slug);
  const essayIssue = essayIssueIdx >= 0 ? essayIssueIdx + 1 : undefined;

  // 单篇文章页直接查完整 content_md
  const supabase = sessionClient ?? createPublicClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from("entries")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle<DbEntry>();
      if (data?.meta?.reading_access === "private") return { entry: null, profile };
      if (data) {
        return { entry: mapEntry(data), profile, essayIssue };
      }
    } catch {
      /* ignore and fall through */
    }
  }

  const listed = entries.find(e => e.slug === slug);
  if (listed) return { entry: listed, profile, essayIssue };
  const fallback = mockEntries.find((e) => e.slug === slug && e.status === "published") ?? null;
  return { entry: fallback, profile, essayIssue };
}

export async function getAllPublishedSlugs(): Promise<string[]> {
  const supabase = createPublicClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("entry_cards")
        .select("slug")
        .eq("status", "published");
      if (!error && data && data.length > 0) {
        return data.map((row) => row.slug);
      }
    } catch {
      /* fallback below */
    }
  }
  const fallback = mockEntries.filter((e) => e.status === "published").map((e) => e.slug);
  return fallback.length > 0 ? fallback : ["__placeholder__"];
}
