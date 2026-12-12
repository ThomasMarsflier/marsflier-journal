import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { WeReadMode, WeReadOverview } from "@/lib/types";
import { fetchWeReadOverview } from "@/lib/weread";

const VALID_MODES: WeReadMode[] = ["weekly", "monthly", "annually", "overall"];

function stripReadingTimeStats(data: WeReadOverview): WeReadOverview {
  return {
    ...data,
    stats: {
      ...data.stats,
      totalReadTimeSeconds: 0,
      readDays: 0,
      dayAverageSeconds: 0,
      compare: undefined,
      readStat: [],
      preferTimeWord: undefined,
      preferTime: [],
      buckets: [],
      readLongest: [],
    },
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawMode = searchParams.get("mode") as WeReadMode | null;
  const mode: WeReadMode = rawMode && VALID_MODES.includes(rawMode) ? rawMode : "monthly";
  const forceRefresh = searchParams.get("refresh") === "1";

  const guestKey = request.headers.get("x-guest-weread-key")?.trim() || "";
  if (guestKey) {
    const guestData = await fetchWeReadOverview(mode, true, guestKey);
    return NextResponse.json(guestData, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const isAdmin = isAdminUser(user);

  const data = await fetchWeReadOverview(mode, forceRefresh);
  const safeData = isAdmin ? data : stripReadingTimeStats(data);

  return NextResponse.json(safeData, {
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
