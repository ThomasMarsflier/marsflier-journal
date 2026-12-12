import { NextResponse, type NextRequest } from "next/server";

const GATEWAY_URL = "https://i.weread.qq.com/api/agent/gateway";
const SKILL_VERSION = "1.0.6";

export interface WeReadHighlightItem {
  id: string;
  text: string;
  chapterTitle: string;
  createTime: number;
}

export interface WeReadReviewItem {
  id: string;
  content: string;
  abstract: string;
  chapterName: string;
  createTime: number;
}

async function callGateway<T>(apiName: string, payload: Record<string, unknown>): Promise<T | null> {
  const apiKey = process.env.WEREAD_API_KEY?.trim();
  if (!apiKey) return null;

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_name: apiName,
      skill_version: SKILL_VERSION,
      ...payload,
    }),
    cache: "no-store",
  });

  if (!res.ok) return null;
  const json = (await res.json()) as { errcode?: number } & T;
  if (typeof json.errcode === "number" && json.errcode !== 0) return null;
  return json;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const bookId = (searchParams.get("bookId") ?? "").trim();

  if (!bookId) {
    return NextResponse.json({ error: "缺少 bookId" }, { status: 400 });
  }

  if (!process.env.WEREAD_API_KEY?.trim()) {
    return NextResponse.json({ configured: false, highlights: [], reviews: [] });
  }

  try {
    const [bmData, rvData] = await Promise.all([
      callGateway<{
        updated?: {
          bookmarkId?: string;
          markText?: string;
          chapterUid?: number;
          createTime?: number;
        }[];
        chapters?: { chapterUid?: number; title?: string }[];
      }>("/book/bookmarklist", { bookId }),
      callGateway<{
        reviews?: {
          review?: {
            reviewId?: string;
            content?: string;
            abstract?: string;
            chapterName?: string;
            createTime?: number;
          };
        }[];
      }>("/review/list/mine", { bookid: bookId, count: 50, synckey: 0 }),
    ]);

    const chapterMap = new Map<number, string>();
    for (const ch of bmData?.chapters ?? []) {
      if (typeof ch.chapterUid === "number" && ch.title) {
        chapterMap.set(ch.chapterUid, ch.title);
      }
    }

    const highlights: WeReadHighlightItem[] = (bmData?.updated ?? [])
      .filter((u) => Boolean(u.markText?.trim()))
      .map((u, idx) => ({
        id: u.bookmarkId || `bm-${idx}`,
        text: (u.markText ?? "").trim(),
        chapterTitle:
          typeof u.chapterUid === "number" ? chapterMap.get(u.chapterUid) ?? "" : "",
        createTime: u.createTime ?? 0,
      }))
      .sort((a, b) => b.createTime - a.createTime);

    const reviews: WeReadReviewItem[] = (rvData?.reviews ?? [])
      .map((r, idx) => ({
        id: r.review?.reviewId || `rv-${idx}`,
        content: (r.review?.content ?? "").trim(),
        abstract: (r.review?.abstract ?? "").trim(),
        chapterName: (r.review?.chapterName ?? "").trim(),
        createTime: r.review?.createTime ?? 0,
      }))
      .filter((r) => Boolean(r.content))
      .sort((a, b) => b.createTime - a.createTime);

    return NextResponse.json({ configured: true, highlights, reviews });
  } catch {
    return NextResponse.json(
      { configured: true, highlights: [], reviews: [], error: "拉取微信读书划线失败" },
      { status: 502 },
    );
  }
}
