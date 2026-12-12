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
      "id, user_id, author_name, title, artist, album, cover_url, audio_url, external_url, note, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(80);

  if (error) {
    return NextResponse.json({ tracks: [], missingTable: true });
  }

  return NextResponse.json({ tracks: (data ?? []) as GuestTrackRow[] });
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
    })
    .select(
      "id, user_id, author_name, title, artist, album, cover_url, audio_url, external_url, note, created_at",
    )
    .single();

  if (error) {
    return NextResponse.json(
      { error: "收藏失败：请确认已在 Supabase 运行访客黑胶建表 SQL。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, track: created });
}
