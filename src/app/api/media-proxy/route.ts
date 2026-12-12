import { NextResponse } from "next/server";

const ALLOWED_STATIC_HOSTS = new Set([
  "upload.wikimedia.org",
  "cdn.weread.qq.com",
  "wfqqreader-1252317822.image.myqcloud.com",
]);

function isAllowedTarget(target: URL): boolean {
  if (target.protocol !== "https:") return false;
  if (ALLOWED_STATIC_HOSTS.has(target.hostname)) return true;

  // 允许当前项目配置的 Supabase Storage 公开桶路径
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
 * 同域图片代理接口（专为国内访客加速与防裂图设计）
 * 服务端拉取 Supabase Storage / 维基百科配图并通过站点自有域名 + CDN 强缓存返回，
 * 国内访客浏览器无需直连 supabase.co 或 wikimedia.org 即可秒开图片。
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = (searchParams.get("url") ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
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
