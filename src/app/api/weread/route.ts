import { NextResponse } from "next/server";
import type { WeReadMode } from "@/lib/types";
import { fetchWeReadOverview } from "@/lib/weread";

const VALID_MODES: WeReadMode[] = ["weekly", "monthly", "annually", "overall"];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawMode = searchParams.get("mode") as WeReadMode | null;
  const mode: WeReadMode = rawMode && VALID_MODES.includes(rawMode) ? rawMode : "monthly";
  const forceRefresh = searchParams.get("refresh") === "1";

  const data = await fetchWeReadOverview(mode, forceRefresh);
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
    },
  });
}
