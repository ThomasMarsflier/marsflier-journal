import { NextResponse } from "next/server";
import { getUserDisplayName, isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

function detectDevice(ua: string): string {
  const lower = ua.toLowerCase();
  const os = lower.includes("iphone")
    ? "iPhone"
    : lower.includes("ipad")
      ? "iPad"
      : lower.includes("android")
        ? "Android"
        : lower.includes("mac os") || lower.includes("macintosh")
          ? "macOS"
          : lower.includes("windows")
            ? "Windows"
            : "Web";
  const browser = lower.includes("micromessenger")
    ? "WeChat"
    : lower.includes("edg")
      ? "Edge"
      : lower.includes("chrome") && !lower.includes("edg")
        ? "Chrome"
        : lower.includes("safari")
          ? "Safari"
          : "Browser";
  return `${os} · ${browser}`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ ok: false });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false });

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = getUserDisplayName(user);
  const avatarUrl = typeof meta.avatar_url === "string" ? meta.avatar_url.trim() : "";
  const accountRole = isAdminUser(user) ? "admin" : "reader";
  const lastDevice = detectDevice(request.headers.get("user-agent") || "");

  const { data: existing } = await supabase
    .from("user_directory")
    .select("login_count")
    .eq("user_id", user.id)
    .maybeSingle();

  const nextCount = typeof existing?.login_count === "number" ? existing.login_count + 1 : 1;

  await supabase.from("user_directory").upsert(
    {
      user_id: user.id,
      email: user.email || "",
      display_name: displayName,
      avatar_url: avatarUrl,
      account_role: accountRole,
      login_count: nextCount,
      last_device: lastDevice,
      last_seen_at: new Date().toISOString(),
      created_at: user.created_at || new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  return NextResponse.json({ ok: true });
}
