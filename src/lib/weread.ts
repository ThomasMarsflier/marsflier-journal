import type {
  WeReadLongestItem,
  WeReadMode,
  WeReadOverview,
  WeReadShelfAlbum,
  WeReadShelfBook,
} from "@/lib/types";

const WEREAD_GATEWAY = "https://i.weread.qq.com/api/agent/gateway";
const SKILL_VERSION = "1.0.6";

function getWeReadApiKey(): string | null {
  const key = process.env.WEREAD_API_KEY?.trim();
  if (!key || key === "wrk-your-weread-api-key") return null;
  return key;
}

async function callWeReadGateway<T>(
  apiName: string,
  params: Record<string, unknown> = {},
  customApiKey?: string,
): Promise<{ data?: T; error?: string }> {
  const apiKey = customApiKey?.trim() || getWeReadApiKey();
  if (!apiKey) {
    return { error: "未配置 WEREAD_API_KEY" };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(WEREAD_GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_name: apiName,
        ...params,
        skill_version: SKILL_VERSION,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok || (typeof json.errcode === "number" && json.errcode !== 0)) {
      const msg =
        (typeof json.errmsg === "string" && json.errmsg) ||
        (typeof json.message === "string" && json.message) ||
        `微信读书接口返回错误 (${res.status})`;
      return { error: msg };
    }

    return { data: json as T };
  } catch {
    return { error: "连接微信读书接口超时或失败，请稍后重试。" };
  }
}

/* ------------------------------------------------------------------
 * 原始回包裁剪类型（参考 weread-skills/shelf.md & readdata.md）
 * ------------------------------------------------------------------ */
interface RawShelfResponse {
  books?: {
    bookId?: string;
    title?: string;
    author?: string;
    cover?: string;
    category?: string;
    readUpdateTime?: number;
    finishReading?: number;
    isTop?: number;
    secret?: number;
    readerLink?: string;
    deepLink?: string;
  }[];
  albums?: {
    albumInfo?: {
      albumId?: string;
      name?: string;
      authorName?: string;
      cover?: string;
      trackCount?: number;
      finishStatus?: string;
      updateTime?: number;
    };
    albumInfoExtra?: {
      secret?: number;
      lectureReadUpdateTime?: number;
      isTop?: number;
    };
  }[];
}

interface RawReadDataResponse {
  totalReadTime?: number;
  readDays?: number;
  dayAverageReadTime?: number;
  compare?: number;
  readTimes?: Record<string, number>;
  readStat?: { stat?: string; counts?: string }[];
  preferCategoryWord?: string;
  preferTimeWord?: string;
  preferCategory?: {
    categoryTitle?: string;
    readingTime?: number;
    readingCount?: number;
    val?: number;
  }[];
  preferTime?: number[];
  readLongest?: {
    book?: { bookId?: string; title?: string; author?: string; cover?: string };
    albumInfo?: { albumId?: string; name?: string; authorName?: string; cover?: string };
    readTime?: number;
    tags?: string[];
  }[];
}

/* 5 分钟服务端内存缓存，避免高频切换标签反复打网关 */
const cache = new Map<WeReadMode, { expiresAt: number; payload: WeReadOverview }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function fetchWeReadOverview(
  mode: WeReadMode = "monthly",
  forceRefresh = false,
  customApiKey?: string,
): Promise<WeReadOverview> {
  const apiKey = customApiKey?.trim() || getWeReadApiKey();
  if (!apiKey) {
    return {
      configured: false,
      mode,
      shelf: { totalPublic: 0, finishedCount: 0, books: [], albums: [] },
      stats: {
        totalReadTimeSeconds: 0,
        readDays: 0,
        dayAverageSeconds: 0,
        readStat: [],
        preferCategory: [],
        preferTime: [],
        buckets: [],
        readLongest: [],
      },
    };
  }

  const isGuestKey = Boolean(customApiKey?.trim());
  if (!isGuestKey) {
    const cached = cache.get(mode);
    if (!forceRefresh && cached && cached.expiresAt > performance.now()) {
      return cached.payload;
    }
  }

  const [shelfRes, readRes] = await Promise.all([
    callWeReadGateway<RawShelfResponse>("/shelf/sync", {}, customApiKey),
    callWeReadGateway<RawReadDataResponse>("/readdata/detail", { mode, baseTime: 0 }, customApiKey),
  ]);

  if (shelfRes.error && readRes.error) {
    return {
      configured: true,
      mode,
      error: shelfRes.error || readRes.error,
      shelf: { totalPublic: 0, finishedCount: 0, books: [], albums: [] },
      stats: {
        totalReadTimeSeconds: 0,
        readDays: 0,
        dayAverageSeconds: 0,
        readStat: [],
        preferCategory: [],
        preferTime: [],
        buckets: [],
        readLongest: [],
      },
    };
  }

  // 过滤私密阅读书籍（secret === 1），仅公开展示非私密书架
  const rawBooks = shelfRes.data?.books ?? [];
  const books: WeReadShelfBook[] = rawBooks
    .filter((b) => b.secret !== 1 && b.bookId && b.title)
    .map((b) => ({
      bookId: String(b.bookId),
      title: String(b.title),
      author: String(b.author || ""),
      cover: String(b.cover || ""),
      category: b.category || undefined,
      readUpdateTime: Number(b.readUpdateTime || 0),
      finishReading: Number(b.finishReading || 0),
      isTop: Number(b.isTop || 0),
      readerLink: b.readerLink || undefined,
      deepLink: b.deepLink || undefined,
    }))
    .sort((a, b) => {
      if (b.isTop !== a.isTop) return b.isTop - a.isTop;
      return b.readUpdateTime - a.readUpdateTime;
    });

  const rawAlbums = shelfRes.data?.albums ?? [];
  const albums: WeReadShelfAlbum[] = rawAlbums
    .filter((a) => a.albumInfoExtra?.secret !== 1 && a.albumInfo?.albumId && a.albumInfo?.name)
    .map((a) => ({
      albumId: String(a.albumInfo!.albumId),
      name: String(a.albumInfo!.name),
      authorName: String(a.albumInfo!.authorName || ""),
      cover: String(a.albumInfo!.cover || ""),
      trackCount: a.albumInfo?.trackCount,
      finishStatus: a.albumInfo?.finishStatus,
      readUpdateTime: Number(
        a.albumInfoExtra?.lectureReadUpdateTime || a.albumInfo?.updateTime || 0,
      ),
      isTop: Number(a.albumInfoExtra?.isTop || 0),
    }))
    .sort((a, b) => b.readUpdateTime - a.readUpdateTime);

  const rd = readRes.data ?? {};
  const buckets = Object.entries(rd.readTimes ?? {})
    .map(([ts, sec]) => ({ timestamp: Number(ts), seconds: Number(sec || 0) }))
    .filter((b) => Number.isFinite(b.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);

  const readLongest: WeReadLongestItem[] = (rd.readLongest ?? [])
    .map((item) => {
      if (item.book?.bookId) {
        return {
          id: item.book.bookId,
          title: item.book.title || "未命名书籍",
          author: item.book.author || "",
          cover: item.book.cover || "",
          readTimeSeconds: Number(item.readTime || 0),
          tags: Array.isArray(item.tags) ? item.tags : [],
          isAlbum: false,
        };
      }
      if (item.albumInfo?.albumId) {
        return {
          id: item.albumInfo.albumId,
          title: item.albumInfo.name || "有声专辑",
          author: item.albumInfo.authorName || "",
          cover: item.albumInfo.cover || "",
          readTimeSeconds: Number(item.readTime || 0),
          tags: Array.isArray(item.tags) ? item.tags : [],
          isAlbum: true,
        };
      }
      return null;
    })
    .filter((x): x is WeReadLongestItem => Boolean(x));

  const payload: WeReadOverview = {
    configured: true,
    mode,
    error: shelfRes.error || readRes.error,
    shelf: {
      totalPublic: books.length + albums.length,
      finishedCount: books.filter((b) => b.finishReading === 1).length,
      books,
      albums,
    },
    stats: {
      totalReadTimeSeconds: Number(rd.totalReadTime || 0),
      readDays: Number(rd.readDays || 0),
      dayAverageSeconds: Number(rd.dayAverageReadTime || 0),
      compare: typeof rd.compare === "number" ? rd.compare : undefined,
      readStat: (rd.readStat ?? [])
        .filter((s) => s.stat && s.counts)
        .map((s) => ({ stat: String(s.stat), counts: String(s.counts) })),
      preferCategoryWord: rd.preferCategoryWord,
      preferTimeWord: rd.preferTimeWord,
      preferCategory: (rd.preferCategory ?? [])
        .filter((c) => c.categoryTitle && Number(c.readingTime || 0) > 0)
        .map((c) => ({
          title: String(c.categoryTitle),
          readingTimeSeconds: Number(c.readingTime || 0),
          readingCount: Number(c.readingCount || 0),
          val: Number(c.val || 0),
        })),
      preferTime: Array.isArray(rd.preferTime) ? rd.preferTime.map((n) => Number(n || 0)) : [],
      buckets,
      readLongest,
    },
  };

  if (!isGuestKey) {
    cache.set(mode, { expiresAt: performance.now() + CACHE_TTL_MS, payload });
  }
  return payload;
}
