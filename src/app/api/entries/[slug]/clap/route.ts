import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const supabase = createPublicClient();

  if (!supabase) {
    return NextResponse.json({ ok: true, count: null });
  }

  const { data, error } = await supabase.rpc("increment_entry_claps", {
    target_slug: slug,
  });

  if (error) {
    // 若尚未创建 RPC，优雅降级不报错
    return NextResponse.json({ ok: true, count: null });
  }

  return NextResponse.json({ ok: true, count: typeof data === "number" ? data : null });
}
