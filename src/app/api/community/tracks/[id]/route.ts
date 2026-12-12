import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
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

  const { data: existing } = await supabase
    .from("guest_tracks")
    .select("id, user_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "曲目不存在" }, { status: 404 });
  }

  if (existing.user_id !== user.id && !isAdminUser(user)) {
    return NextResponse.json({ error: "无权移除他人收藏" }, { status: 403 });
  }

  const { error } = await supabase.from("guest_tracks").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
