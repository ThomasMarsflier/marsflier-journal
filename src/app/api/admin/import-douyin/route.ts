import { NextResponse } from "next/server";
import {
  extractDouyinUrl,
  isAllowedDouyinUrl,
  parseDouyinText,
} from "@/lib/douyin-parser";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

function decodeHtmlEntities(str: string) {
  return str
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'")
    .trim();
}

function readMetaTag(html: string, key: string): string {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i",
  );
  const m = html.match(re);
  return decodeHtmlEntities(m?.[1] || m?.[2] || "");
}

export async function POST(request: Request) {
  // 1. 校验管理员登录态
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "尚未配置 Supabase 鉴权环境。" }, { status: 401 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "仅限创作者管理员导入内容。" }, { status: 403 });
  }

  // 2. 读取粘贴的抖音链接或分享口令
  let body: { raw?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const raw = body.raw?.trim() ?? "";
  if (!raw) {
    return NextResponse.json({ error: "请先粘贴抖音分享链接或分享口令。" }, { status: 400 });
  }

  // 先基于分享文案解析出兜底结果
  const parsed = parseDouyinText(raw);
  const url = extractDouyinUrl(raw);

  if (!url || !isAllowedDouyinUrl(url)) {
    return NextResponse.json({
      ...parsed,
      warning: "未检测到抖音链接，已按纯文本随笔为你提取标题、正文与标签。",
    });
  }

  // 3. 尝试常规抓取公开页面元信息（遵守站点限制，遇到验证页则优雅回退）
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
    });
    clearTimeout(timer);

    const finalUrl = res.url;
    if (!isAllowedDouyinUrl(finalUrl)) {
      return NextResponse.json({
        ...parsed,
        warning: "已从分享口令提取内容（跳转链接不在抖音白名单内，未继续抓取）。",
      });
    }

    const html = await res.text();
    const isBlocked =
      !res.ok ||
      html.includes("验证码") ||
      html.includes("captcha") ||
      html.includes("waf") ||
      html.length < 400;

    if (isBlocked) {
      return NextResponse.json({
        ...parsed,
        sourceUrl: finalUrl,
        warning:
          "已从抖音分享口令提取标题与标签（抖音网页端开启了访问验证，如需完整长文或配图，可在「全文与多图导入」页粘贴补充）。",
      });
    }

    const ogTitle = readMetaTag(html, "og:title");
    const ogDesc = readMetaTag(html, "og:description") || readMetaTag(html, "description");
    const ogImage = readMetaTag(html, "og:image");

    // 过滤抖音默认站点占位标题
    const validTitle =
      ogTitle && !ogTitle.includes("抖音-记录美好生活") && ogTitle !== "抖音"
        ? ogTitle.replace(/\s*-\s*抖音$/, "").trim()
        : "";
    const validDesc =
      ogDesc && !ogDesc.includes("抖音让每一个人看见并连接更大的世界")
        ? ogDesc.trim()
        : "";

    if (validDesc || validTitle) {
      const merged = parseDouyinText([validTitle, validDesc].filter(Boolean).join("\n\n"));
      return NextResponse.json({
        title: merged.title || parsed.title,
        excerpt: merged.excerpt || parsed.excerpt,
        contentMd: merged.contentMd.length >= parsed.contentMd.length ? merged.contentMd : parsed.contentMd,
        tags: Array.from(new Set([...parsed.tags, ...merged.tags])).slice(0, 6),
        coverUrl: ogImage || "",
        sourceUrl: finalUrl,
      });
    }

    return NextResponse.json({
      ...parsed,
      coverUrl: ogImage || "",
      sourceUrl: finalUrl,
      warning:
        "已从分享口令提取内容（抖音页面未返回公开正文元数据，你可以直接在编辑器里补充完整段落或配图）。",
    });
  } catch {
    return NextResponse.json({
      ...parsed,
      warning: "已从分享口令提取标题与标签（连接抖音超时，已自动回退为本地口令解析）。",
    });
  }
}
