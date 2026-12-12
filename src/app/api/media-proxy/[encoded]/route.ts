import { NextResponse } from "next/server";

const ALLOWED_STATIC_HOSTS = new Set([
  "upload.wikimedia.org",
  "cdn.weread.qq.com",
  "wfqqreader-1252317822.image.myqcloud.com",
]);

function isAllowedTarget(target: URL): boolean {
  if (target.protocol !== "https:") return false;
  if (ALLOWED_STATIC_HOSTS.has(target.hostname)) return true;

  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supaUrl) {
    try {
      const supaHost = new URL(supaUrl).hostname;
      if (
        target.hostname === supaHost &&
        target.pathname.startsWith("/storage/v1/object/public/")
      ) {
        return true;
      }
    } catch {
      /* ignore invalid env */
    }
  }
  return false;
}

/**
 * 路径式同域图片代理：/api/media-proxy/<base64url>
 * 每张图片拥有完全独立的 URL 路径，彻底避免 Netlify/CDN 忽略 query 参数导致的缓存串图！
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ encoded: string }> },
) {
  const { encoded } = await context.params;
  if (!encoded) {
    return NextResponse.json({ error: "Missing encoded url" }, { status: 400 });
  }

  let rawUrl = "";
  try {
    rawUrl = Buffer.from(encoded, "base64url").toString("utf8").trim();
  } catch {
    return NextResponse.json({ error: "Invalid base64url" }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (!isAllowedTarget(target)) {
    return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: {
        "User-Agent": "MarsflierMediaProxy/1.0",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      cache: "force-cache",
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream HTTP ${upstream.status}` },
        { status: upstream.status },
      );
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    const body = await upstream.arrayBuffer();

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch media" }, { status: 502 });
  }
}
