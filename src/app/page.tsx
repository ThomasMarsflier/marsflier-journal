import { cacheLife, cacheTag } from "next/cache";
import { Suspense } from "react";
import { JournalShell } from "@/components/home/JournalShell";
import { getHomeData } from "@/lib/supabase/queries";
import type { WeReadOverview } from "@/lib/types";
import { fetchWeReadOverview } from "@/lib/weread";

const EMPTY_WEREAD: WeReadOverview = {
  configured: false,
  mode: "monthly",
  shelf: {
    totalPublic: 0,
    finishedCount: 0,
    books: [],
    albums: [],
  },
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

/** 微信读书接口限时 1.8 秒，超时立即降级，绝不阻塞首页打开 */
async function fetchWeReadWithTimeout(): Promise<WeReadOverview> {
  return Promise.race([
    fetchWeReadOverview("monthly").catch(() => EMPTY_WEREAD),
    new Promise<WeReadOverview>((resolve) => {
      setTimeout(() => resolve(EMPTY_WEREAD), 1800);
    }),
  ]);
}

async function getCachedHomePayload() {
  "use cache";
  cacheLife({ revalidate: 300, stale: 300, expire: 3600 });
  cacheTag("home-data");

  const [{ profile, entries, tracks }, weread] = await Promise.all([
    getHomeData(),
    fetchWeReadWithTimeout(),
  ]);

  const stats = [
    { label: "随笔", value: entries.filter((e) => e.type === "essay").length },
    { label: "藏书", value: weread.shelf.totalPublic },
    { label: "音乐", value: tracks.length },
  ];

  return { profile, entries, tracks, weread, stats };
}

async function HomeContent() {
  const { profile, entries, tracks, weread, stats } = await getCachedHomePayload();

  return (
    <JournalShell
      profile={profile}
      entries={entries}
      tracks={tracks}
      weread={weread}
      stats={stats}
    />
  );
}

function HomeFallback() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas text-muted">
      <div className="flex flex-col items-center gap-3">
        <span
          style={{
            fontFamily: 'var(--font-script), "Snell Roundhand", "Apple Chancery", cursive',
          }}
          className="font-script text-4xl text-ink"
        >
          Marsflier<span className="font-serif text-accent">.</span>
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.28em]">
          Opening Digital Garden…
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <HomeContent />
    </Suspense>
  );
}
