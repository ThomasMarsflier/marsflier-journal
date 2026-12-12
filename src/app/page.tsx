import { cacheLife, cacheTag } from "next/cache";
import { Suspense } from "react";
import { JournalShell } from "@/components/home/JournalShell";
import { getHomeData } from "@/lib/supabase/queries";
import { fetchWeReadOverview } from "@/lib/weread";

async function getCachedHomePayload() {
  "use cache";
  cacheLife({ revalidate: 60, stale: 300, expire: 3600 });
  cacheTag("home-data");

  const [{ profile, entries, tracks }, weread] = await Promise.all([
    getHomeData(),
    fetchWeReadOverview("monthly"),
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
        <div className="grid size-11 place-items-center rounded-[6px] border-[1.5px] border-accent text-accent">
          <span className="font-serif text-xl font-bold leading-none">墨</span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.28em]">Loading Ink Journal…</span>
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
