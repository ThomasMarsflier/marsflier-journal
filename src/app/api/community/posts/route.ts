import { NextResponse } from "next/server";
import { getUserDisplayName } from "@/lib/auth/roles";
import { createClient, createPublicClient } from "@/lib/supabase/server";

export interface GuestPostRow {
  id: string;
  user_id: string;
  author_name: string;
  author_handle: string;
  author_avatar: string;
  title: string;
  content: string;
  cover_url: string;
  category: string;
  likes_count: number;
  created_at: string;
}

const ALLOWED_CATEGORIES = new Set(["随想", "摄影", "笔记", "书影音", "灵感"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId")?.trim() || "";

  const supabase = createPublicClient();
  if (!supabase) {
    return NextResponse.json({ posts: [], profiles: {} });
  }

  let query = supabase
    .from("guest_posts")
    .select(
      "id, user_id, author_name, author_handle, author_avatar, title, content, cover_url, category, likes_count, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(60);

  if (userId) {
    query = query.eq("user_id", userId);
  }

  const { data: posts, error } = await query;
  if (error) {
    return NextResponse.json({ posts: [], profiles: {}, missingTable: true });
  }

  const rows = (posts ?? []) as GuestPostRow[];
  const userIds = Array.from(new Set(rows.map((p) => p.user_id)));
  const profileMap: Record<
    string,
    {
      user_id: string;
      display_name: string;
      handle: string;
      bio: string;
      avatar_url: string;
      banner_url: string;
    }
  > = {};

  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from("guest_profiles")
      .select("user_id, display_name, handle, bio, avatar_url, banner_url")
      .in("user_id", userIds);

    for (const p of profs ?? []) {
      profileMap[p.user_id] = p;
    }
  }

  return NextResponse.json({ posts: rows, profiles: profileMap });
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
    return NextResponse.json({ error: "请先登录后再发布作品" }, { status: 401 });
  }

  let body: {
    title?: string;
    content?: string;
    cover_url?: string;
    category?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const title = (body.title ?? "").trim().slice(0, 80);
  const content = (body.content ?? "").trim();
  const cover_url = (body.cover_url ?? "").trim().slice(0, 1024);
  const rawCategory = (body.category ?? "随想").trim();
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "随想";

  if (content.length < 2) {
    return NextResponse.json({ error: "请至少写下两个字再发布" }, { status: 400 });
  }
  if (content.length > 2000) {
    return NextResponse.json({ error: "访客作品正文请控制在 2000 字以内" }, { status: 400 });
  }

  const { data: gp } = await supabase
    .from("guest_profiles")
    .select("display_name, handle, avatar_url")
    .eq("user_id", user.id)
    .maybeSingle();

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const author_name = gp?.display_name || getUserDisplayName(user);
  const author_handle =
    gp?.handle ||
    (typeof meta.handle === "string" && meta.handle) ||
    (user.email?.split("@")[0] || "reader").toLowerCase().replace(/[^a-z0-9_]/g, "");
  const author_avatar =
    gp?.avatar_url || (typeof meta.avatar_url === "string" ? meta.avatar_url : "");

  const { data: created, error } = await supabase
    .from("guest_posts")
    .insert({
      user_id: user.id,
      author_name,
      author_handle,
      author_avatar,
      title,
      content,
      cover_url,
      category,
    })
    .select(
      "id, user_id, author_name, author_handle, author_avatar, title, content, cover_url, category, likes_count, created_at",
    )
    .single();

  if (error) {
    return NextResponse.json(
      { error: "发布失败：请确认已在 Supabase 执行访客社区建表 SQL。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, post: created });
}
