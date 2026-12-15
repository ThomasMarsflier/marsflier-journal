/* ------------------------------------------------------------------
 * 墨记 · 数据类型
 * 字段命名与后续 Supabase 表结构保持一致（snake_case）
 * ------------------------------------------------------------------ */

export type EntryType = "essay" | "thought" | "photo" | "media";

export type ContentCollection =
  | EntryType
  | "figures"
  | "politics"
  | "prompts"
  | "tech"
  | "study";

export type CoverTemplate = "editorial-classic" | "editorial-minimal" | "editorial-accent";

export type MediaKind = "book" | "film" | "music";

export type EntryStatus = "published" | "hidden" | "draft";

export type AspectRatio = "3:4" | "1:1" | "4:3" | "2:3" | "3:2" | "16:9" | "9:16";

interface EntryBase {
  id: string;
  slug: string;
  type: EntryType;
  title: string;
  /** 卡片上的短摘要 / 一句话 */
  excerpt: string;
  /** 完整 Markdown 正文 */
  content: string;
  tags: string[];
  /** ISO 8601 */
  created_at: string;
  status: EntryStatus;
  aspect_ratio?: AspectRatio;
  is_pinned?: boolean;
  views_count?: number;
  /** 内容集锦（ESSAYS / FRAGMENTS / FRAMES / MEDIA / LUMINAIRES / DISCOURSE / VIBE PROMPTS / ENGINEERING / STUDY NOTES） */
  collection?: ContentCollection;
  /** 扩展元数据（人物档案 / 政见立场 / 提示词正文 / 技术栈 / 学科来源等） */
  meta?: Record<string, unknown>;
  /** 点击展开时加载的高清原图（画廊列表仅加载轻量化 cover_url 缩略图） */
  original_url?: string;
}

export interface EssayEntry extends EntryBase {
  type: "essay";
  cover_url?: string | null;
  cover_template: CoverTemplate;
  reading_minutes: number;
}

export interface ThoughtEntry extends EntryBase {
  type: "thought";
  cover_url?: string | null;
}

export interface PhotoEntry extends EntryBase {
  type: "photo";
  cover_url: string;
  aspect: AspectRatio;
  location: string;
  camera?: string;
}

export interface MediaEntry extends EntryBase {
  type: "media";
  cover_url: string;
  media_kind: MediaKind;
  creator: string;
  /** 0–5，支持 .5 */
  rating: number;
  /** 一句话锐评 */
  verdict: string;
}

export type Entry = EssayEntry | ThoughtEntry | PhotoEntry | MediaEntry;

export interface SocialLink {
  label: string;
  href: string;
  icon: "mail" | "rss" | "github" | "at" | "globe";
}

export interface SectionBannerConfig {
  heading?: string;
  eyebrow?: string;
  image_url?: string;
  title?: string;
  subtitle?: string;
}

export interface NowItem {
  title: string;
  detail: string;
}

export interface FriendLink {
  name: string;
  url: string;
  note?: string;
}

export interface UseToolItem {
  name: string;
  category: string;
  note: string;
}

export interface DailyLuminaireItem {
  id: string;
  name: string;
  photo_url: string;
  subtitle?: string;
  intro: string;
  danmaku?: string[];
  link_slug?: string;
}

export interface EditionShowcaseConfig {
  essay_slug?: string | null;
  photo_slug?: string | null;
  thought_slug?: string | null;
  hide_photo?: boolean;
  hide_thought?: boolean;
  swap_sides?: boolean;
}

export interface Profile {
  name: string;
  name_en: string;
  seal: string;
  slogan: string;
  bio: string[];
  location?: string;
  avatar_url: string;
  portrait_url: string;
  hero_backdrop_url: string;
  gallery_banner_url: string;
  gallery_banner_title: string;
  gallery_banner_subtitle: string;
  section_banners?: Partial<Record<GalleryFilter, SectionBannerConfig>>;
  now_updated_at?: string;
  now_items?: NowItem[];
  uses_items?: UseToolItem[];
  friend_links?: FriendLink[];
  daily_figure_heading?: string;
  daily_figure_slugs?: string[];
  daily_luminaires?: DailyLuminaireItem[];
  edition_config?: EditionShowcaseConfig;
  portal_headline?: string;
  portal_video_url?: string;
  portal_section_videos?: Partial<Record<GalleryFilter, string>>;
  status: { label: string; detail: string };
  socials: SocialLink[];
  start_here: { title?: string; intro: string; featured_slugs: string[] };
}

export type GalleryFilter =
  | "all"
  | ContentCollection
  | "music"
  | "bookshelf"
  | "archive"
  | "now"
  | "graph"
  | "annual"
  | "community";

export type WeReadMode = "weekly" | "monthly" | "annually" | "overall";

export interface WeReadShelfBook {
  bookId: string;
  title: string;
  author: string;
  cover: string;
  category?: string;
  readUpdateTime: number;
  finishReading: number;
  isTop: number;
  readerLink?: string;
  deepLink?: string;
}

export interface WeReadShelfAlbum {
  albumId: string;
  name: string;
  authorName: string;
  cover: string;
  trackCount?: number;
  finishStatus?: string;
  readUpdateTime: number;
  isTop: number;
}

export interface WeReadLongestItem {
  id: string;
  title: string;
  author: string;
  cover: string;
  readTimeSeconds: number;
  tags: string[];
  isAlbum: boolean;
}

export interface WeReadOverview {
  configured: boolean;
  mode: WeReadMode;
  error?: string;
  shelf: {
    totalPublic: number;
    finishedCount: number;
    books: WeReadShelfBook[];
    albums: WeReadShelfAlbum[];
  };
  stats: {
    totalReadTimeSeconds: number;
    readDays: number;
    dayAverageSeconds: number;
    compare?: number;
    readStat: { stat: string; counts: string }[];
    preferCategoryWord?: string;
    preferTimeWord?: string;
    preferCategory: { title: string; readingTimeSeconds: number; readingCount: number; val: number }[];
    preferTime: number[];
    buckets: { timestamp: number; seconds: number }[];
    readLongest: WeReadLongestItem[];
  };
}

export interface FavoriteTrack {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  cover_url?: string | null;
  audio_url?: string | null;
  external_url?: string | null;
  mood?: string | null;
  note?: string | null;
  playlist_name?: string | null;
  is_pinned: boolean;
  created_at: string;
}

/* ------------------------------------------------------------------
 * Supabase 原始表行类型（与 SQL Schema 一一对应）
 * ------------------------------------------------------------------ */

export type DbCardType = "essay" | "memo" | "photo" | "media";
export type DbCoverTemplate =
  | "editorial-classic"
  | "editorial-minimal"
  | "editorial-accent"
  | "photo-full";

export interface DbSiteProfile {
  id: number;
  display_name: string;
  monogram: string;
  slogan: string;
  bio: string;
  avatar_url: string | null;
  portrait_url: string | null;
  live_status: string;
  location: string;
  social_links: { label: string; url: string }[] | null;
  start_here_config: {
    title?: string;
    subtitle?: string;
    featured_slugs?: string[];
    hero_backdrop_url?: string;
    gallery_banner_url?: string;
    gallery_banner_title?: string;
    gallery_banner_subtitle?: string;
    section_banners?: Partial<Record<GalleryFilter, SectionBannerConfig>>;
    now_updated_at?: string;
  now_items?: NowItem[];
    uses_items?: UseToolItem[];
    friend_links?: FriendLink[];
    daily_figure_heading?: string;
    daily_figure_slugs?: string[];
    daily_luminaires?: DailyLuminaireItem[];
    edition_config?: EditionShowcaseConfig;
    portal_headline?: string;
    portal_video_url?: string;
    portal_section_videos?: Partial<Record<GalleryFilter, string>>;
  } | null;
  updated_at: string;
}

export interface DbEntry {
  id: string;
  slug: string;
  card_type: DbCardType;
  aspect_ratio: AspectRatio;
  title: string | null;
  excerpt: string | null;
  content_md: string;
  cover_url: string | null;
  cover_template: DbCoverTemplate;
  tags: string[] | null;
  meta: Record<string, unknown> | null;
  status: EntryStatus;
  is_pinned: boolean;
  views_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
