import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * 轻量返回当前会话可读的已发布文章正文节选（每篇最多 1400 字），
 * 用于首页报刊版面直接印出饱满、紧凑的正文段落，同时保持完整全文按需加载。
 */
export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ passages: {} });
  }

  try {
    const { data, error } = await supabase
      .from("entries")
      .select("id, card_type, content_md")
      .eq("status", "published")
      .returns<{ id: string; card_type: string; content_md: string | null }[]>();

    if (error || !data) {
      return NextResponse.json({ passages: {} });
    }

    const passages: Record<string, string> = {};
    for (const row of data) {
      const md = row.content_md?.trim();
      if (md) {
        passages[row.id] = row.card_type === "memo" ? md : md.slice(0, 1400);
      }
    }

    return NextResponse.json(
      { passages },
      { headers: { "Cache-Control": "private, max-age=60" } },
    );
  } catch {
    return NextResponse.json({ passages: {} });
  }
}
