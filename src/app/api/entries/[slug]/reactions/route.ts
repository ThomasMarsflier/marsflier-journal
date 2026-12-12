import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const supabase = createPublicClient();
  if (!supabase) {
    return NextResponse.json({ reactions: [] });
  }

  const { data, error } = await supabase
    .from("entry_reactions")
    .select("id, author_name, content, created_at")
    .eq("entry_slug", slug)
    .eq("is_approved", true)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ reactions: [] });
  }

  return NextResponse.json({ reactions: data ?? [] });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  let body: { author_name?: string; content?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const authorName = body.author_name?.trim().slice(0, 32) || "匿名读者";
  const content = body.content?.trim() ?? "";

  if (content.length < 2) {
    return NextResponse.json({ error: "请至少写下两个字再提交。" }, { status: 400 });
  }
  if (content.length > 600) {
    return NextResponse.json({ error: "留言请控制在 600 字以内。" }, { status: 400 });
  }

  const supabase = createPublicClient();
  if (!supabase) {
    return NextResponse.json({
      ok: true,
      message: "留言已收到，精选后将在此展示。",
    });
  }

  const { error } = await supabase.from("entry_reactions").insert({
    entry_slug: slug,
    author_name: authorName,
    content,
    is_approved: false,
  });

  if (error) {
    return NextResponse.json({ error: "留言提交失败，请稍后重试。" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "留言已收到，精选后将在此展示。",
  });
}
