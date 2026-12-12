import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  UsersDirectoryManager,
  type DirectoryUserItem,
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

  const [dirRes, postsRes, tracksRes] = await Promise.all([
    supabase
      .from("user_directory")
      .select(
        "user_id, email, display_name, avatar_url, account_role, login_count, last_device, last_seen_at, created_at",
      )
      .order("last_seen_at", { ascending: false }),
    supabase.from("guest_posts").select("user_id"),
    supabase.from("guest_tracks").select("user_id"),
  ]);

  if (dirRes.error) {
    return <UsersDirectoryManager initialUsers={[]} missingTable />;
  }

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

  return <UsersDirectoryManager initialUsers={users} nowMs={nowMs} />;
}

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Registered Users…
        </div>
      }
    >
      <UsersLoader />
    </Suspense>
  );
}
