import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  UsersDirectoryManager,
  type DirectoryUserItem,
  type SiteVisitItem,
} from "@/components/admin/UsersDirectoryManager";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

function getCurrentTimestampMs() {
  return new Date().getTime();
}

async function UsersLoader() {
  await connection();
  const nowMs = getCurrentTimestampMs();
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isAdminUser(user)) redirect("/");

  const [dirRes, postsRes, tracksRes, visitsRes, totalVisitsCountRes] = await Promise.all([
    supabase
      .from("user_directory")
      .select(
        "user_id, email, display_name, avatar_url, account_role, login_count, last_device, last_seen_at, created_at",
      )
      .order("last_seen_at", { ascending: false }),
    supabase.from("guest_posts").select("user_id"),
    supabase.from("guest_tracks").select("user_id"),
    supabase
      .from("site_visits")
      .select(
        "id, visitor_id, ip_masked, country, region, city, location_label, path, referrer, device, is_logged_in, user_id, visited_at",
      )
      .order("visited_at", { ascending: false })
      .limit(1000),
    supabase.from("site_visits").select("id", { count: "exact", head: true }),
  ]);

  const missingTable = Boolean(dirRes.error);
  const missingVisitsTable = Boolean(visitsRes.error);

  const postsCountMap = new Map<string, number>();
  for (const row of postsRes.data ?? []) {
    postsCountMap.set(row.user_id, (postsCountMap.get(row.user_id) ?? 0) + 1);
  }

  const tracksCountMap = new Map<string, number>();
  for (const row of tracksRes.data ?? []) {
    tracksCountMap.set(row.user_id, (tracksCountMap.get(row.user_id) ?? 0) + 1);
  }

  const users: DirectoryUserItem[] = (dirRes.data ?? []).map((row) => ({
    ...row,
    posts_count: postsCountMap.get(row.user_id) ?? 0,
    tracks_count: tracksCountMap.get(row.user_id) ?? 0,
  }));

  const visits: SiteVisitItem[] = (visitsRes.data ?? []).map((row) => ({
    id: row.id,
    visitor_id: row.visitor_id || "",
    ip_masked: row.ip_masked || "",
    country: row.country || "",
    region: row.region || "",
    city: row.city || "",
    location_label: row.location_label || "未知地区",
    path: row.path || "/",
    referrer: row.referrer || "",
    device: row.device || "",
    is_logged_in: Boolean(row.is_logged_in),
    user_id: row.user_id ?? null,
    visited_at: row.visited_at,
  }));

  const totalVisitsCount =
    typeof totalVisitsCountRes.count === "number" ? totalVisitsCountRes.count : visits.length;

  return (
    <UsersDirectoryManager
      initialUsers={users}
      initialVisits={visits}
      totalVisitsCount={totalVisitsCount}
      missingTable={missingTable}
      missingVisitsTable={missingVisitsTable}
      nowMs={nowMs}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Visitors &amp; Analytics…
        </div>
      }
    >
      <UsersLoader />
    </Suspense>
  );
}
