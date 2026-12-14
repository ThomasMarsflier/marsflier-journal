import { NextResponse } from "next/server";
import {
  detectDeviceLabel,
  extractClientIp,
  hashVisitorFallback,
  isLikelyBot,
  maskIp,
  resolveGeoFromRequest,
} from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";

interface VisitPayload {
  path?: string;
  referrer?: string;
  visitorId?: string;
}

function sanitizePath(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return "/";
  return trimmed.slice(0, 240);
}

function sanitizeReferrer(raw: unknown, host: string | null): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const url = new URL(raw.trim());
    if (host && url.host === host) return "";
    return url.host.slice(0, 120);
  } catch {
    return "";
  }
}

export async function POST(request: Request) {
  try {
    const ua = request.headers.get("user-agent") || "";
    if (isLikelyBot(ua)) {
      return NextResponse.json({ ok: true, skipped: "bot" });
    }

    let body: VisitPayload = {};
    try {
      body = (await request.json()) as VisitPayload;
    } catch {
      body = {};
    }

    const path = sanitizePath(body.path);
    if (
      path.startsWith("/admin") ||
      path.startsWith("/api") ||
      path.startsWith("/login") ||
      path.startsWith("/_next")
    ) {
      return NextResponse.json({ ok: true, skipped: "internal" });
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ ok: false, reason: "no_supabase" });
    }

    const ip = extractClientIp(request.headers);
    const ipMasked = maskIp(ip);
    const device = detectDeviceLabel(ua);
    const referrer = sanitizeReferrer(body.referrer, request.headers.get("host"));

    const rawVid =
      typeof body.visitorId === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(body.visitorId.trim())
        ? body.visitorId.trim()
        : "";
    const visitorId = rawVid || hashVisitorFallback(ip || "unknown", ua);

    const [geo, authRes] = await Promise.all([
      resolveGeoFromRequest(request.headers, ip),
      supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    ]);

    const user = authRes?.data?.user ?? null;

    const { error } = await supabase.from("site_visits").insert({
      visitor_id: visitorId,
      ip_masked: ipMasked,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      location_label: geo.locationLabel,
      path,
      referrer,
      device,
      is_logged_in: Boolean(user),
      user_id: user?.id ?? null,
      visited_at: new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json({ ok: false });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
