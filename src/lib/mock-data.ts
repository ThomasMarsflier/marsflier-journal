import type { Entry, EntryType, Profile } from "./types";

export const profile: Profile = {
  name: "Marsflier",
  name_en: "深度阅读 · 独立表达 · 长期观察",
  seal: "M",
  slogan: "把生活过成一篇不必迎合算法的随笔。",
  bio: [
    "一个习惯在公式推演与文学阅读之间切换频道的普通人。",
    "比起追逐转瞬即逝的热点，更愿意花时间拆解一本书的叙事结构，或者留住某个冬日午后的光影。",
    "这是我的数字花园，存放所有不愿被快餐时代消化的思考。",
  ],
  avatar_url: "/images/hero-portrait.jpg",
  portrait_url: "/images/hero-portrait.jpg",
  hero_backdrop_url: "/images/hero-obsidian.jpg",
  gallery_banner_url: "/images/gallery-banner.jpg",
  gallery_banner_title: "光影、文字与不被算法驯化的时间",
  gallery_banner_subtitle: "这里陈列着正在读的书、深夜写下的随笔、定格的胶片与私藏唱片。",
  portal_headline: "Embrace your own life",
  portal_video_url: "/videos/portal-default.mp4",
  portal_section_videos: {
    all: "/videos/portal-default.mp4",
    essay: "/videos/portal-essay.mp4",
    thought: "/videos/portal-thought.mp4",
    photo: "/videos/portal-photo.mp4",
    media: "/videos/portal-media.mp4",
    music: "/videos/portal-music.mp4",
    bookshelf: "/videos/portal-bookshelf.mp4",
  },
  status: { label: "Online", detail: "沉浸写作中" },
  socials: [
    { label: "GitHub", href: "https://github.com", icon: "github" },
    { label: "邮件", href: "mailto:hello@example.com", icon: "mail" },
    { label: "RSS", href: "/feed.xml", icon: "rss" },
    { label: "个人站", href: "https://example.com", icon: "globe" },
  ],
  start_here: {
    intro: "初次见面，这里是我的数字花园。随笔与光影正在陆续落笔。",
    featured_slugs: [],
  },
};

/** 范例文章已清空，完全由 Supabase 真实创作内容驱动 */
export const entries: Entry[] = [];

export function getEntryBySlug(slug: string) {
  return entries.find((e) => e.slug === slug);
}

export function countByType(type: EntryType) {
  return entries.filter((e) => e.type === type && e.status === "published").length;
}

export const TYPE_LABEL: Record<EntryType, string> = {
  essay: "随笔",
  thought: "闪念",
  photo: "影像",
  media: "书影音",
};
