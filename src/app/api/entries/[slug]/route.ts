import { readingAccess } from "@/lib/entry-access";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const slug = (await context.params).slug?.trim();
  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400, headers });
  }

  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase) {
    return NextResponse.json({ error: "Login required" }, { status: 401, headers });
  }

  const { data, error } = await supabase
    .from("entries")
    .select("content_md, meta")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle<{ content_md: string | null; meta: Record<string, unknown> | null }>();

  if (error) {
    return NextResponse.json({ error: "Unable to load entry" }, { status: 500, headers });
  }
  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  }
  if (readingAccess(data.meta) === "private" && !isAdminUser(user)) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  }
  if (!user && readingAccess(data.meta) !== "public") {
    return NextResponse.json({ error: "Login required" }, { status: 401, headers });
  }
  if (data.meta?.collection === "politics" && !isAdminUser(user)) {
    const store = await cookies();
    if (store.get("marsflier_discourse_ok")?.value !== "1") {
      return NextResponse.json({ error: "Unlock required" }, { status: 403, headers });
    }
  }
  return NextResponse.json({ content: data.content_md ?? "" }, { headers });
}
