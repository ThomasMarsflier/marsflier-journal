import { NextResponse } from "next/server";
import { getUserDisplayName } from "@/lib/auth/roles";
import { createClient, createPublicClient } from "@/lib/supabase/server";

export interface GuestProfileDto {
  user_id: string;
  display_name: string;
  handle: string;
  bio: string;
  avatar_url: string;
  banner_url: string;
  updated_at?: string;
}

function buildDefaultHandle(email?: string | null, userId?: string): string {
  const base = (email?.split("@")[0] || userId?.slice(0, 8) || "reader")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  return base || "reader";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get("userId")?.trim() || "";

  if (requestedUserId) {
    const pub = createPublicClient();
    if (!pub) return NextResponse.json({ profile: null });
    const { data } = await pub
      .from("guest_profiles")
      .select("user_id, display_name, handle, bio, avatar_url, banner_url, updated_at")
      .eq("user_id", requestedUserId)
      .maybeSingle();
    return NextResponse.json({ profile: data ?? null });
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ profile: null });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ profile: null });

  const { data } = await supabase
    .from("guest_profiles")
    .select("user_id, display_name, handle, bio, avatar_url, banner_url, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const profile: GuestProfileDto = data ?? {
    user_id: user.id,
    display_name: getUserDisplayName(user),
    handle:
      typeof meta.handle === "string" && meta.handle.trim()
        ? meta.handle.trim()
        : buildDefaultHandle(user.email, user.id),
    bio: typeof meta.bio === "string" ? meta.bio : "",
    avatar_url: typeof meta.avatar_url === "string" ? meta.avatar_url : "",
    banner_url: typeof meta.banner_url === "string" ? meta.banner_url : "",
  };

  return NextResponse.json({ profile });
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "服务未连接" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再编辑个人主页" }, { status: 401 });
  }

  let body: Partial<GuestProfileDto>;
  try {
    body = (await request.json()) as Partial<GuestProfileDto>;
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const display_name = (body.display_name ?? "").trim().slice(0, 32) || getUserDisplayName(user);
  const rawHandle = (body.handle ?? "").trim().replace(/^@+/, "");
  const handle =
    rawHandle.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) ||
    buildDefaultHandle(user.email, user.id);
  const bio = (body.bio ?? "").trim().slice(0, 180);
  const avatar_url = (body.avatar_url ?? "").trim().slice(0, 1024);
  const banner_url = (body.banner_url ?? "").trim().slice(0, 1024);

  const payload = {
    user_id: user.id,
    display_name,
    handle,
    bio,
    avatar_url,
    banner_url,
    updated_at: new Date().toISOString(),
  };

  const { error: upsertError } = await supabase
    .from("guest_profiles")
    .upsert(payload, { onConflict: "user_id" });

  // 同步写入 auth user_metadata，保证导航栏与头像实时生效（即便数据库表尚未初始化也能正常保存）
  await supabase.auth.updateUser({
    data: {
      display_name,
      handle,
      bio,
      avatar_url,
      banner_url,
    },
  });

  // 同步更新自己之前发布作品的作者名与头像
  if (!upsertError) {
    await supabase
      .from("guest_posts")
      .update({
        author_name: display_name,
        author_handle: handle,
        author_avatar: avatar_url,
      })
      .eq("user_id", user.id);
  }

  return NextResponse.json({
    ok: true,
    profile: payload,
    warning: upsertError ? "资料已同步至账号，请确认已在 Supabase 执行访客社区建表 SQL。" : undefined,
  });
}
