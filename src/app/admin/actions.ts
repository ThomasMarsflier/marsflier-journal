"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type {
  AspectRatio,
  DbCardType,
  DbCoverTemplate,
  DbEntry,
  EntryStatus,
  FavoriteTrack,
} from "@/lib/types";

function invalidateHomeCache() {
  updateTag("home-data");
  revalidatePath("/");
}

async function requireAdmin() {
  const supabase = await createClient();
  if (!supabase) {
    return { error: "尚未配置 Supabase 环境变量。", supabase: null };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "登录态已失效，请重新登录。", supabase: null };
  }
  if (!isAdminUser(user)) {
    return { error: "无权执行创作者后台操作（仅限站长本人）。", supabase: null };
  }
  return { error: null, supabase };
}

export async function toggleEntryStatusAction(id: string, nextStatus: EntryStatus) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  if (nextStatus === "published") {
    const { data: existing } = await supabase.from("entries").select("meta").eq("id", id).maybeSingle();
    if (existing?.meta?.reading_access === "private") return { error: "请先在编辑器调整阅读权限，再发布这篇作品。" };
  }
  const updates: Record<string, unknown> = { status: nextStatus };
  if (nextStatus === "published") {
    updates.published_at = new Date().toISOString();
  }

  const { data, error: dbError } = await supabase
    .from("entries")
    .update(updates)
    .eq("id", id)
    .select("slug")
    .single();

  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/admin");
  if (data?.slug) revalidatePath(`/entry/${data.slug}`);
  return { error: null };
}

export async function toggleEntryPinAction(id: string, isPinned: boolean) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { error: dbError } = await supabase
    .from("entries")
    .update({ is_pinned: isPinned })
    .eq("id", id);

  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/admin");
  return { error: null };
}

export async function deleteEntryAction(id: string) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { data, error: dbError } = await supabase
    .from("entries")
    .delete()
    .eq("id", id)
    .select("slug")
    .single();

  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/admin");
  if (data?.slug) revalidatePath(`/entry/${data.slug}`);
  return { error: null };
}

export interface SaveEntryInput {
  id?: string;
  slug: string;
  card_type: DbCardType;
  aspect_ratio: AspectRatio;
  title: string | null;
  excerpt: string | null;
  content_md: string;
  cover_url: string | null;
  cover_template: DbCoverTemplate;
  tags: string[];
  meta: Record<string, unknown>;
  status: EntryStatus;
  is_pinned: boolean;
}

export async function saveEntryAction(
  input: SaveEntryInput,
): Promise<{ data?: DbEntry; error?: string }> {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error: error ?? "未授权" };

  const cleanSlug = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!cleanSlug) {
    return { error: "请填写有效的 URL slug。" };
  }

  if (input.meta.map_visible === true && (
    input.meta.latitude == null || input.meta.longitude == null ||
    !Number.isFinite(Number(input.meta.latitude)) || Math.abs(Number(input.meta.latitude)) > 90 ||
    !Number.isFinite(Number(input.meta.longitude)) || Math.abs(Number(input.meta.longitude)) > 180
  )) return { error: "公开地图坐标需要填写有效的纬度（-90 至 90）和经度（-180 至 180）。" };
  const row = {
    slug: cleanSlug,
    card_type: input.card_type,
    aspect_ratio: input.aspect_ratio,
    title: input.title?.trim() || null,
    excerpt: input.excerpt?.trim() || null,
    content_md: input.content_md,
    cover_url: input.cover_url?.trim() || null,
    cover_template: input.cover_template,
    tags: input.tags,
    meta: { ...input.meta, reading_minutes: Math.max(1, Math.ceil(input.content_md.replace(/[#*`>\[\]()!]/g, "").length / 320)) },
    status: input.meta.reading_access === "private" ? "hidden" : input.status,
    is_pinned: input.is_pinned,
    ...(input.status === "published" ? { published_at: new Date().toISOString() } : {}),
  };

  if (input.id) {
    const { data, error: dbError } = await supabase
      .from("entries")
      .update(row)
      .eq("id", input.id)
      .select("*")
      .single<DbEntry>();

    if (dbError) return { error: dbError.message };

    invalidateHomeCache();
    revalidatePath("/admin");
    revalidatePath(`/entry/${data.slug}`);
    return { data };
  }

  const { data, error: dbError } = await supabase
    .from("entries")
    .insert(row)
    .select("*")
    .single<DbEntry>();

  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/admin");
  revalidatePath(`/entry/${data.slug}`);
  return { data };
}

export interface SaveProfileInput {
  display_name: string;
  monogram: string;
  slogan: string;
  bio: string;
  avatar_url: string | null;
  portrait_url: string | null;
  live_status: string;
  location: string;
  social_links: { label: string; url: string }[];
  start_here_config: {
    title: string;
    subtitle: string;
    featured_slugs: string[];
    hero_backdrop_url?: string;
    gallery_banner_url?: string;
    gallery_banner_title?: string;
    gallery_banner_subtitle?: string;
    section_banners?: Partial<
      Record<
        string,
        {
          heading?: string;
          eyebrow?: string;
          image_url?: string;
          title?: string;
          subtitle?: string;
        }
      >
    >;
    now_items?: { title: string; detail: string }[];
    uses_items?: { name: string; category: string; note: string }[];
    friend_links?: { name: string; url: string; note?: string }[];
    daily_figure_heading?: string;
    daily_figure_slugs?: string[];
    daily_luminaires?: {
      id: string;
      name: string;
      photo_url: string;
      subtitle?: string;
      intro: string;
      danmaku?: string[];
      link_slug?: string;
    }[];
    portal_headline?: string;
    portal_video_url?: string;
    portal_section_videos?: Partial<Record<string, string>>;
  };
}

export async function saveProfileAction(input: SaveProfileInput): Promise<{ error?: string }> {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error: error ?? "未授权" };

  const { error: dbError } = await supabase.from("site_profile").upsert(
    {
      id: 1,
      display_name: input.display_name.trim() || "Your Name",
      monogram: input.monogram.trim() || "墨",
      slogan: input.slogan.trim(),
      bio: input.bio.trim(),
      avatar_url: input.avatar_url?.trim() || null,
      portrait_url: input.portrait_url?.trim() || null,
      live_status: input.live_status.trim(),
      location: input.location.trim() || "Beijing",
      social_links: input.social_links,
      start_here_config: input.start_here_config,
    },
    { onConflict: "id" },
  );

  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/archive");
  revalidatePath("/now");
  revalidatePath("/admin/profile");
  return {};
}

/**
 * 创作者在首页「每月选刊 / 精选展示」区直接保存自选展品与左右排版顺序
 */
export async function saveEditionConfigAction(editionConfig: {
  essay_slug?: string | null;
  photo_slug?: string | null;
  thought_slug?: string | null;
  hide_photo?: boolean;
  hide_thought?: boolean;
  swap_sides?: boolean;
}): Promise<{ error?: string }> {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error: error ?? "未授权" };

  const { data: row, error: fetchErr } = await supabase
    .from("site_profile")
    .select("start_here_config")
    .eq("id", 1)
    .maybeSingle<{ start_here_config: Record<string, unknown> | null }>();

  if (fetchErr) return { error: fetchErr.message };

  const nextStartHere = {
    ...(row?.start_here_config && typeof row.start_here_config === "object"
      ? row.start_here_config
      : {}),
    edition_config: editionConfig,
  };

  const { error: updateErr } = await supabase
    .from("site_profile")
    .update({ start_here_config: nextStartHere })
    .eq("id", 1);

  if (updateErr) return { error: updateErr.message };

  invalidateHomeCache();
  return {};
}

export async function toggleReactionApprovalAction(id: string, isApproved: boolean) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { data, error: dbError } = await supabase
    .from("entry_reactions")
    .update({ is_approved: isApproved })
    .eq("id", id)
    .select("entry_slug")
    .single();

  if (dbError) return { error: dbError.message };

  revalidatePath("/admin/interactions");
  if (data?.entry_slug) revalidatePath(`/entry/${data.entry_slug}`);
  return { error: null };
}

export async function deleteReactionAction(id: string) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { data, error: dbError } = await supabase
    .from("entry_reactions")
    .delete()
    .eq("id", id)
    .select("entry_slug")
    .single();

  if (dbError) return { error: dbError.message };

  revalidatePath("/admin/interactions");
  if (data?.entry_slug) revalidatePath(`/entry/${data.entry_slug}`);
  return { error: null };
}

export interface SaveTrackInput {
  id?: string;
  title: string;
  artist: string;
  album?: string | null;
  cover_url?: string | null;
  audio_url?: string | null;
  external_url?: string | null;
  mood?: string | null;
  note?: string | null;
  is_pinned?: boolean;
}

export async function saveTrackAction(
  input: SaveTrackInput,
): Promise<{ data?: FavoriteTrack; error?: string }> {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error: error ?? "未授权" };

  if (!input.title.trim() || !input.artist.trim()) {
    return { error: "请填写歌名与歌手。" };
  }

  const row = {
    title: input.title.trim(),
    artist: input.artist.trim(),
    album: input.album?.trim() || null,
    cover_url: input.cover_url?.trim() || null,
    audio_url: input.audio_url?.trim() || null,
    external_url: input.external_url?.trim() || null,
    mood: input.mood?.trim() || null,
    note: input.note?.trim() || null,
    is_pinned: Boolean(input.is_pinned),
  };

  if (input.id) {
    const { data, error: dbError } = await supabase
      .from("favorite_tracks")
      .update(row)
      .eq("id", input.id)
      .select("*")
      .single<FavoriteTrack>();

    if (dbError) return { error: dbError.message };
    invalidateHomeCache();
    revalidatePath("/admin/music");
    return { data };
  }

  const { data, error: dbError } = await supabase
    .from("favorite_tracks")
    .insert(row)
    .select("*")
    .single<FavoriteTrack>();

  if (dbError) return { error: dbError.message };
  invalidateHomeCache();
  revalidatePath("/admin/music");
  return { data };
}

export async function toggleTrackPinAction(id: string, isPinned: boolean) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { error: dbError } = await supabase
    .from("favorite_tracks")
    .update({ is_pinned: isPinned })
    .eq("id", id);

  if (dbError) return { error: dbError.message };
  invalidateHomeCache();
  revalidatePath("/admin/music");
  return { error: null };
}

export async function deleteTrackAction(id: string) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { error: dbError } = await supabase.from("favorite_tracks").delete().eq("id", id);
  if (dbError) return { error: dbError.message };

  invalidateHomeCache();
  revalidatePath("/admin/music");
  return { error: null };
}

export async function signOutAction() {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export type BatchEditableField =
  | "location"
  | "camera"
  | "aspect_ratio"
  | "status"
  | "is_pinned"
  | "add_tags"
  | "replace_tags";

export interface BatchUpdatePayload {
  ids: string[];
  field: BatchEditableField;
  stringValue?: string;
  boolValue?: boolean;
  tagsValue?: string[];
}

/**
 * 批量修改多篇作品（如 FRAMES 摄影集）的某一项指定属性。
 * 严格校验管理员权限，修改后自动刷新首页与后台缓存。
 */
export async function batchUpdateEntriesFieldAction(payload: BatchUpdatePayload) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const ids = Array.from(new Set(payload.ids.filter(Boolean)));
  if (ids.length === 0) {
    return { error: "请先勾选至少一项作品。" };
  }

  if (payload.field === "add_tags" || payload.field === "location" || payload.field === "camera") {
    const { data: rows, error: fetchErr } = await supabase
      .from("entries")
      .select("id, tags, meta")
      .in("id", ids);
    if (fetchErr) return { error: fetchErr.message };

    if (payload.field === "add_tags") {
      const incoming = (payload.tagsValue ?? []).map((t) => t.trim()).filter(Boolean);
      if (incoming.length === 0) {
        return { error: "请输入至少一个要追加的标签。" };
      }
      for (const row of rows ?? []) {
        const existing = Array.isArray(row.tags) ? (row.tags as string[]) : [];
        const merged = Array.from(new Set([...existing, ...incoming]));
        const { error: uErr } = await supabase
          .from("entries")
          .update({ tags: merged })
          .eq("id", row.id);
        if (uErr) return { error: uErr.message };
      }
    } else {
      const key = payload.field;
      const val = (payload.stringValue ?? "").trim();
      for (const row of rows ?? []) {
        const currentMeta =
          row.meta && typeof row.meta === "object" && !Array.isArray(row.meta)
            ? { ...(row.meta as Record<string, unknown>) }
            : {};
        if (val) {
          currentMeta[key] = val;
        } else {
          delete currentMeta[key];
        }
        const { error: uErr } = await supabase
          .from("entries")
          .update({ meta: currentMeta })
          .eq("id", row.id);
        if (uErr) return { error: uErr.message };
      }
    }
  } else {
    const updates: Record<string, unknown> = {};
    if (payload.field === "aspect_ratio") {
      updates.aspect_ratio = (payload.stringValue ?? "3:4") as AspectRatio;
    } else if (payload.field === "status") {
      const nextStatus = (payload.stringValue ?? "published") as EntryStatus;
      updates.status = nextStatus;
      if (nextStatus === "published") {
        updates.published_at = new Date().toISOString();
      }
    } else if (payload.field === "is_pinned") {
      updates.is_pinned = Boolean(payload.boolValue);
    } else if (payload.field === "replace_tags") {
      updates.tags = (payload.tagsValue ?? []).map((t) => t.trim()).filter(Boolean);
    }

    const { error: dbErr } = await supabase.from("entries").update(updates).in("id", ids);
    if (dbErr) return { error: dbErr.message };
  }

  const { data: updatedRows } = await supabase
    .from("entries")
    .select("*")
    .in("id", ids)
    .returns<DbEntry[]>();

  revalidatePath("/admin");
  invalidateHomeCache();
  return {
    error: null,
    updatedCount: ids.length,
    updatedRows: updatedRows ?? [],
  };
}

/**
 * 将已导入的 FRAMES 摄影作品替换为轻量化缩略图（cover_url）+ 高清大图（meta.original_url）
 */
export async function updatePhotoCompressionAction(
  id: string,
  thumbUrl: string,
  originalUrl: string,
) {
  const { supabase, error } = await requireAdmin();
  if (!supabase) return { error };

  const { data: row, error: fetchErr } = await supabase
    .from("entries")
    .select("id, card_type, title, content_md, meta")
    .eq("id", id)
    .single();
  if (fetchErr || !row) return { error: fetchErr?.message || "未找到作品" };

  const currentMeta =
    row.meta && typeof row.meta === "object" && !Array.isArray(row.meta)
      ? { ...(row.meta as Record<string, unknown>) }
      : {};
  currentMeta.original_url = originalUrl;
  currentMeta.compressed_thumb = true;

  const updates: Record<string, unknown> = {
    cover_url: thumbUrl,
    meta: currentMeta,
  };

  if (row.card_type === "photo") {
    updates.content_md =
      typeof row.content_md === "string" && row.content_md.includes("![")
        ? row.content_md.replace(/!\[([^\]]*)\]\([^)]+\)/, `![$1](${originalUrl})`)
        : `![${row.title || "FRAMES"}](${originalUrl})`;
  }

  const { data: updated, error: updateErr } = await supabase
    .from("entries")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<DbEntry>();

  if (updateErr) return { error: updateErr.message };

  invalidateHomeCache();
  revalidatePath("/admin");
  return { error: null, entry: updated };
}
