import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  let body: { email?: string; source?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const source = body.source?.trim() || "colophon";

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "请输入有效的邮箱地址。" }, { status: 400 });
  }

  const supabase = createPublicClient();
  if (!supabase) {
    // 演示环境未接入 Supabase 时给出友好反馈
    return NextResponse.json({
      status: "subscribed",
      message: "订阅已记录（当前为演示模式，接入 Supabase 后将持久化保存）。",
    });
  }

  const { error } = await supabase.from("subscribers").insert({ email, source });

  if (error) {
    // Postgres unique violation
    if (error.code === "23505" || error.message.toLowerCase().includes("duplicate")) {
      return NextResponse.json({
        status: "already_subscribed",
        message: "这个邮箱已经在订阅名单里了，感谢一直陪伴。",
      });
    }
    return NextResponse.json({ error: "暂时无法完成订阅，请稍后再试。" }, { status: 500 });
  }

  return NextResponse.json({
    status: "subscribed",
    message: "订阅成功，有新随笔时我会轻轻递给你。",
  });
}
