import { connection } from "next/server";
import { Suspense } from "react";
import { MusicManager } from "@/components/admin/MusicManager";
import { createClient } from "@/lib/supabase/server";
import type { FavoriteTrack } from "@/lib/types";

async function MusicLoader() {
  await connection();
  const supabase = await createClient();
  let tracks: FavoriteTrack[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("favorite_tracks")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<FavoriteTrack[]>();
    if (data) tracks = data;
  }

  return <MusicManager initialTracks={tracks} />;
}

export default function AdminMusicPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Vinyl Shelf…
        </div>
      }
    >
      <MusicLoader />
    </Suspense>
  );
}
