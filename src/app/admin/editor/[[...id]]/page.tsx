import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import { createClient } from "@/lib/supabase/server";
import type { DbEntry } from "@/lib/types";

async function EditorLoader({ params }: { params: Promise<{ id?: string[] }> }) {
  await connection();
  const { id } = await params;
  const entryId = id?.[0];

  if (!entryId) {
    return <MarkdownEditor initialEntry={null} />;
  }

  const supabase = await createClient();
  if (!supabase) {
    return <MarkdownEditor initialEntry={null} />;
  }

  const { data } = await supabase
    .from("entries")
    .select("*")
    .eq("id", entryId)
    .maybeSingle<DbEntry>();

  if (!data) notFound();

  return <MarkdownEditor initialEntry={data} />;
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
