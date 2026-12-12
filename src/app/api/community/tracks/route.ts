import { NextResponse } from "next/server";
import { getUserDisplayName } from "@/lib/auth/roles";
import { createClient, createPublicClient } from "@/lib/supabase/server";

export interface GuestTrackRow {
  id: string;
  user_id: string;
  author_name: string;
  title: string;
  artist: string;
  album: string;
  cover_url: string;
  audio_url: string;
  external_url: string;
  note: string;
  playlist_name: string;
  created_at: string;
}

export async function GET() {
  const supabase = createPublicClient();
  if (!supabase) {
    return NextResponse.json({ tracks: [] });
  }

  const { data, error } = await supabase
    .from("guest_tracks")
    .select(
      "id, user_id, author_name, title, artist, album, cover_url, audio_url, external_url, note, playlist_name, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    // 兼容尚未执行 playlist_name 迁移的旧表结构
    const fallback = await supabase
      .from("guest_tracks")
      .select(
        "id, user_id, author_name, title, artist, album, cover_url, audio_url, external_url, note, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(120);

    if (fallback.error) {
      return NextResponse.json({ tracks: [], missingTable: true });
    }
    const mapped = (fallback.data ?? []).map((row) => ({
      ...row,
      playlist_name: "我的黑胶",
    })) as GuestTrackRow[];
    return NextResponse.json({ tracks: mapped });
  }

  const normalized = (data ?? []).map((row) => ({
    ...row,
    playlist_name: row.playlist_name?.trim() || "我的黑胶",
  })) as GuestTrackRow[];

  return NextResponse.json({ tracks: normalized });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "服务未连接" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再收藏音乐" }, { status: 401 });
  }

  let body: Partial<GuestTrackRow>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const title = (body.title ?? "").trim().slice(0, 120);
  const artist = (body.artist ?? "").trim().slice(0, 120);
  const album = (body.album ?? "").trim().slice(0, 120);
  const cover_url = (body.cover_url ?? "").trim().slice(0, 1024);
  const audio_url = (body.audio_url ?? "").trim().slice(0, 1024);
  const external_url = (body.external_url ?? "").trim().slice(0, 1024);
  const note = (body.note ?? "").trim().slice(0, 240);
  const playlist_name = (body.playlist_name ?? "").trim().slice(0, 32) || "我的黑胶";

  if (!title) {
    return NextResponse.json({ error: "请填写歌曲名称" }, { status: 400 });
  }

  const author_name = getUserDisplayName(user);

  const { data: created, error } = await supabase
    .from("guest_tracks")
    .insert({
      user_id: user.id,
      author_name,
      title,
      artist,
      album,
      cover_url,
      audio_url,
      external_url,
      note,
      playlist_name,
    })
    .select(
      "id, user_id, author_name, title, artist, album, cover_url, audio_url, external_url, note, playlist_name, created_at",
    )
    .single();

  if (error) {
    return NextResponse.json(
      { error: "收藏失败：请确认已在 Supabase 执行歌单字段 SQL。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, track: created });
}

/** 访客重命名自己的歌单，或移动某首歌曲到指定歌单 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "服务未连接" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  let body: { action?: "rename" | "move"; oldName?: string; newName?: string; trackId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const newName = (body.newName ?? "").trim().slice(0, 32);
  if (!newName) {
    return NextResponse.json({ error: "歌单名称不能为空" }, { status: 400 });
  }

  if (body.action === "move" && body.trackId) {
    const { error } = await supabase
      .from("guest_tracks")
      .update({ playlist_name: newName })
      .eq("id", body.trackId)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const oldName = (body.oldName ?? "").trim();
  if (!oldName) {
    return NextResponse.json({ error: "缺少原歌单名" }, { status: 400 });
  }

  const { error } = await supabase
    .from("guest_tracks")
    .update({ playlist_name: newName })
    .eq("user_id", user.id)
    .eq("playlist_name", oldName);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
