import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NowAndLinksView } from "@/components/now/NowAndLinksView";
import { getHomeData } from "@/lib/supabase/queries";
import { fetchWeReadOverview } from "@/lib/weread";

export const metadata: Metadata = {
  title: "此时此刻 & 友链 · Marsflier",
  description: "近期专注的事、正在读的书、循环的唱片，以及常用工具与数字邻居。",
};

async function NowContent() {
  await connection();
  const [{ profile, tracks, entries }, weread] = await Promise.all([
    getHomeData(),
    fetchWeReadOverview("monthly"),
  ]);

  const recentBook = weread.shelf.books[0] ?? null;
  const featuredTrack = tracks.find((t) => t.is_pinned) ?? tracks[0] ?? null;

  return (
    <NowAndLinksView
      profile={profile}
      recentPhoto={entries.filter(e=>e.type==="photo"&&e.collection!=="politics").sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]}
      recentBook={recentBook}
      featuredTrack={featuredTrack}
    />
  );
}

export default function NowPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1040px] px-6 pt-24 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Now…
        </div>
      }
    >
      <NowContent />
    </Suspense>
  );
}
