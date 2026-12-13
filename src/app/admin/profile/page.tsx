import { connection } from "next/server";
import { Suspense } from "react";
import { ProfileSettingsForm } from "@/components/admin/ProfileSettingsForm";
import { createClient } from "@/lib/supabase/server";
import type { DbEntry, DbSiteProfile } from "@/lib/types";

async function ProfileLoader() {
  await connection();
  const supabase = await createClient();
  let profile: DbSiteProfile | null = null;
  let publishedEntries: Pick<
    DbEntry,
    "id" | "slug" | "title" | "card_type" | "cover_url" | "meta"
  >[] = [];

  if (supabase) {
    const [profileRes, entriesRes] = await Promise.all([
      supabase.from("site_profile").select("*").eq("id", 1).maybeSingle<DbSiteProfile>(),
      supabase
        .from("entries")
        .select("id, slug, title, card_type, cover_url, meta")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .returns<
          Pick<DbEntry, "id" | "slug" | "title" | "card_type" | "cover_url" | "meta">[]
        >(),
    ]);

    if (profileRes.data) profile = profileRes.data;
    if (entriesRes.data) publishedEntries = entriesRes.data;
  }

  return <ProfileSettingsForm initialProfile={profile} publishedEntries={publishedEntries} />;
}

export default function AdminProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Profile Settings…
        </div>
      }
    >
      <ProfileLoader />
    </Suspense>
  );
}
