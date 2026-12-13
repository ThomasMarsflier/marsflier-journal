import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";
import { entries as mockEntries } from "@/lib/mock-data";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug: rawSlug } = await context.params;
  const slug = decodeURIComponent(rawSlug || "").trim();
  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }

  const supabase = createPublicClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("entries")
        .select("content_md")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle<{ content_md: string | null }>();

      if (!error && data) {
        return NextResponse.json(
          { content: data.content_md ?? "" },
          {
            headers: {
              "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
            },
          },
        );
      }
    } catch {
      /* fall through to mock check */
    }
  }

  const fallback = mockEntries.find((e) => e.slug === slug && e.status === "published");
  if (fallback) {
    return NextResponse.json({ content: fallback.content });
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
