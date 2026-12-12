import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArchiveTimeline } from "@/components/archive/ArchiveTimeline";
import { getHomeData } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "时间轴归档 · Marsflier",
  description: "按年月回望所有已发布的随笔、闪念、摄影与书影音记录。",
};

async function ArchiveContent() {
  await connection();
  const { entries, profile } = await getHomeData();
  return <ArchiveTimeline entries={entries} authorName={profile.name} />;
}

export default function ArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[960px] px-6 pt-24 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Archive…
        </div>
      }
    >
      <ArchiveContent />
    </Suspense>
  );
}
