import { NextResponse, type NextRequest } from "next/server";

export interface AppleMusicTrackResult {
  trackId: number;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  previewUrl: string | null;
  appleMusicUrl: string;
  genre: string;
  durationMs: number;
}

interface ITunesRawTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
}

const ALLOWED_COUNTRIES = new Set(["cn", "us", "jp", "hk", "tw", "gb"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const rawCountry = (searchParams.get("country") ?? "cn").toLowerCase();
  const country = ALLOWED_COUNTRIES.has(rawCountry) ? rawCountry : "cn";

  if (!q) {
    return NextResponse.json({ results: [] satisfies AppleMusicTrackResult[] });
  }

  const fetchStorefront = async (storeCountry: string) => {
    const endpoint = new URL("https://itunes.apple.com/search");
    endpoint.searchParams.set("term", q);
    endpoint.searchParams.set("media", "music");
    endpoint.searchParams.set("entity", "song");
    endpoint.searchParams.set("limit", "12");
    endpoint.searchParams.set("country", storeCountry);
    endpoint.searchParams.set(
      "lang",
      storeCountry === "cn" || storeCountry === "hk" || storeCountry === "tw" ? "zh_cn" : "en_us",
    );
    const res = await fetch(endpoint.toString(), {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return { ok: false as const, status: res.status, items: [] as ITunesRawTrack[] };
    const json = (await res.json()) as { results?: ITunesRawTrack[] };
    return { ok: true as const, status: 200, items: json.results ?? [] };
  };

  try {
    let primary = await fetchStorefront(country);
    if (!primary.ok) {
      return NextResponse.json(
        { error: `Apple Music 搜索接口返回 ${primary.status}`, results: [] },
        { status: 502 },
      );
    }

    // 若国区曲库未命中（如部分日文/海外艺人），自动回退美区/日区补全结果
    if (primary.items.length === 0 && country === "cn") {
      const jpRes = await fetchStorefront("jp");
      if (jpRes.ok && jpRes.items.length > 0) {
        primary = jpRes;
      } else {
        const usRes = await fetchStorefront("us");
        if (usRes.ok && usRes.items.length > 0) {
          primary = usRes;
        }
      }
    }

    const seen = new Set<number>();
    const results: AppleMusicTrackResult[] = [];

    for (const item of primary.items) {
      if (!item.trackId || !item.trackName || !item.artistName) continue;
      if (seen.has(item.trackId)) continue;
      seen.add(item.trackId);

      const rawArt = item.artworkUrl100 || item.artworkUrl60 || "";
      const coverUrl = rawArt
        ? rawArt.replace(/\/\d+x\d+bb\./i, "/600x600bb.")
        : "";

      results.push({
        trackId: item.trackId,
        title: item.trackName,
        artist: item.artistName,
        album: item.collectionName ?? "",
        coverUrl,
        previewUrl: item.previewUrl ?? null,
        appleMusicUrl: item.trackViewUrl ?? "",
        genre: item.primaryGenreName ?? "",
        durationMs: item.trackTimeMillis ?? 0,
      });
    }

    return NextResponse.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "网络请求失败";
    return NextResponse.json(
      { error: `无法连接 Apple Music 搜索服务：${message}`, results: [] },
      { status: 502 },
    );
  }
}
