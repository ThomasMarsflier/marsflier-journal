import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * 管理员一键导出全站完整数据快照（JSON）：
 * 打包 site_profile、entries、favorite_tracks、entry_reactions、subscribers
 */
export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase 未配置" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "仅限创作者管理员操作" }, { status: 403 });
  }

  const [profileRes, entriesRes, tracksRes, reactionsRes, subsRes] = await Promise.all([
    supabase.from("site_profile").select("*").eq("id", 1).maybeSingle(),
    supabase.from("entries").select("*").order("created_at", { ascending: false }),
    supabase.from("favorite_tracks").select("*").order("created_at", { ascending: false }),
    supabase.from("entry_reactions").select("*").order("created_at", { ascending: false }),
    supabase.from("subscribers").select("*").order("created_at", { ascending: false }),
  ]);

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

  const payload = {
    schema_version: "marsflier-snapshot-v1",
    exported_at: now.toISOString(),
    counts: {
      entries: entriesRes.data?.length ?? 0,
      favorite_tracks: tracksRes.data?.length ?? 0,
      entry_reactions: reactionsRes.data?.length ?? 0,
      subscribers: subsRes.data?.length ?? 0,
    },
    site_profile: profileRes.data ?? null,
    entries: entriesRes.data ?? [],
    favorite_tracks: tracksRes.data ?? [],
    entry_reactions: reactionsRes.data ?? [],
    subscribers: subsRes.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="marsflier-snapshot-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
