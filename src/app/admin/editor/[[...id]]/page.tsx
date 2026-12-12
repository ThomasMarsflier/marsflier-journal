import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import { resolveDbEntryCollection } from "@/lib/collections";
import { createClient } from "@/lib/supabase/server";
import type { DbEntry } from "@/lib/types";

async function EditorLoader({ params }: { params: Promise<{ id?: string[] }> }) {
  await connection();
  const { id } = await params;
  const entryId = id?.[0];

  if (!entryId) {
    return <MarkdownEditor initialEntry={null} nextEntry={null} />;
  }

  const supabase = await createClient();
  if (!supabase) {
    return <MarkdownEditor initialEntry={null} nextEntry={null} />;
  }

  const [{ data }, { data: allRows }] = await Promise.all([
    supabase.from("entries").select("*").eq("id", entryId).maybeSingle<DbEntry>(),
    supabase
      .from("entries")
      .select("id, title, slug, card_type, meta, updated_at")
      .order("updated_at", { ascending: false }),
  ]);

  if (!data) notFound();

  let nextEntry: { id: string; title: string } | null = null;
  if (allRows && allRows.length > 1) {
    const currentCollection = resolveDbEntryCollection(data);
    const sameCollection = allRows.filter(
      (r) =>
        resolveDbEntryCollection({
          card_type: r.card_type,
          meta: (r.meta ?? {}) as Record<string, unknown>,
        } as DbEntry) === currentCollection,
    );
    const pool = sameCollection.length > 1 ? sameCollection : allRows;
    const idx = pool.findIndex((r) => r.id === data.id);
    if (idx >= 0 && idx + 1 < pool.length) {
      const next = pool[idx + 1];
      nextEntry = { id: next.id, title: next.title || next.slug };
    }
  }

  return <MarkdownEditor initialEntry={data} nextEntry={nextEntry} />;
}

export default function AdminEditorPage({
  params,
}: {
  params: Promise<{ id?: string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Opening Studio Editor…
        </div>
      }
    >
      <EditorLoader params={params} />
    </Suspense>
  );
}
