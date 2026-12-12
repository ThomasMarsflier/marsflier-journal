import { connection } from "next/server";
import { Suspense } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { DbEntry } from "@/lib/types";

const ADMIN_LIST_COLUMNS =
  "id, slug, card_type, aspect_ratio, title, excerpt, cover_url, cover_template, tags, meta, status, is_pinned, views_count, published_at, created_at, updated_at";

async function AdminEntriesLoader() {
  await connection();
  const supabase = await createClient();
  let entries: DbEntry[] = [];

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!isAdminUser(user)) {
      return null;
    }

    const { data } = await supabase
      .from("entries")
      .select(ADMIN_LIST_COLUMNS)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false });

    if (data) {
      entries = data.map((row) => ({
        ...row,
        content_md: "",
      })) as DbEntry[];
    }
  }

  return <AdminDashboard initialEntries={entries} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Entries…
        </div>
      }
    >
      <AdminEntriesLoader />
    </Suspense>
  );
}
