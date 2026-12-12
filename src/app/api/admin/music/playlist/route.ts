import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * 创作者管理自己的私藏歌单：
 * - action: "move"   → 将某首曲目归入指定歌单
 * - action: "rename" → 重命名当前歌单
 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "服务未连接" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isAdminUser(user)) {
    return NextResponse.json({ error: "仅创作者可管理馆主歌单" }, { status: 403 });
  }

  let body: { action?: "move" | "rename"; trackId?: string; oldName?: string; newName?: string };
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
      .from("favorite_tracks")
      .update({ playlist_name: newName })
      .eq("id", body.trackId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  const oldName = (body.oldName ?? "").trim();
  if (!oldName) {
    return NextResponse.json({ error: "缺少原歌单名" }, { status: 400 });
  }

  const { error } = await supabase
    .from("favorite_tracks")
    .update({ playlist_name: newName })
    .eq("playlist_name", oldName);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
