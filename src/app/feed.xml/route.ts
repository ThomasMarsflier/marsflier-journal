import { TYPE_LABEL } from "@/lib/mock-data";
import { getHomeData } from "@/lib/supabase/queries";

function escapeXml(str: string) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  const { profile, entries } = await getHomeData();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const latest = entries.slice(0, 20);

  const itemsXml = latest
    .map((entry) => {
      const link = `${siteUrl}/entry/${encodeURIComponent(entry.slug)}`;
      const pubDate = new Date(entry.created_at).toUTCString();
      return `    <item>
      <title>${escapeXml(entry.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>${escapeXml(TYPE_LABEL[entry.type])}</category>
      <description>${escapeXml(entry.excerpt || entry.content.slice(0, 180))}</description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(profile.name)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(profile.slogan)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
