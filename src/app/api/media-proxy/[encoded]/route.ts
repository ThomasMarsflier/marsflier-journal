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

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * 路径式同域图片代理：/api/media-proxy/<base64url>
 * 使用纯 Web API 解码与 8 秒超时，兼容 EdgeOne Pages 边缘运行时，避免 Buffer 报错或挂起。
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
    rawUrl = decodeBase64Url(encoded).trim();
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
      signal: AbortSignal.timeout(8000),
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
