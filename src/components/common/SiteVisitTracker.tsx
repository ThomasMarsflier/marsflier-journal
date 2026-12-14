"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const VID_KEY = "marsflier_vid_v1";
const LAST_KEY = "marsflier_last_visit_v1";
const DEDUPE_MS = 30_000;

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const fresh =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `v_${crypto.randomUUID().replaceAll("-", "")}`
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VID_KEY, fresh);
    return fresh;
  } catch {
    return "";
  }
}

export function SiteVisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    if (pathname.startsWith("/admin") || pathname.startsWith("/login")) return;

    const now = Date.now();
    try {
      const raw = window.sessionStorage.getItem(LAST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { path?: string; ts?: number };
        if (parsed.path === pathname && typeof parsed.ts === "number" && now - parsed.ts < DEDUPE_MS) {
          return;
        }
      }
      window.sessionStorage.setItem(LAST_KEY, JSON.stringify({ path: pathname, ts: now }));
    } catch {
      /* ignore storage errors */
    }

    const visitorId = getOrCreateVisitorId();
    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";

    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        referrer,
        visitorId,
      }),
      keepalive: true,
    }).catch(() => {
      /* silent analytics failure */
    });
  }, [pathname]);

  return null;
}
