import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: { name?: string; email?: string; reason?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const name = (body.name ?? "").trim().slice(0, 32);
  const email = (body.email ?? "").trim().slice(0, 120);
  const reason = (body.reason ?? "").trim().slice(0, 400);

  if (!name || !email || !reason) {
    return NextResponse.json({ error: "请填写你的称呼、邮箱和申请理由。" }, { status: 400 });
  }

  const supabase = createPublicClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, message: "访问申请已收到，创作者审核后将通过邮箱联系你。" });
  }

  const { error } = await supabase.from("entry_reactions").insert({
    entry_slug: "discourse-access-request",
    author_name: `${name} (${email})`,
    content: `【政见专栏访问申请】${reason}`,
    is_approved: false,
  });

  if (error) {
    return NextResponse.json({ error: "提交失败，请稍后重试。" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "访问申请已送达创作者后台！创作者审核后将通过邮件发送访问密码给你。",
  });
}
