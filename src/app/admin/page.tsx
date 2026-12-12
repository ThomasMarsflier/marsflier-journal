import { connection } from "next/server";
import { Suspense } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { createClient } from "@/lib/supabase/server";
import type { DbEntry } from "@/lib/types";

async function AdminEntriesLoader() {
  await connection();
  const supabase = await createClient();
  let entries: DbEntry[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("entries")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .returns<DbEntry[]>();
    if (data) entries = data;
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
