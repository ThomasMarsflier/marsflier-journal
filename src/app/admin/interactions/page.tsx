import { connection } from "next/server";
import { Suspense } from "react";
import {
  InteractionsManager,
  type DbReactionRow,
  type DbSubscriberRow,
} from "@/components/admin/InteractionsManager";
import { createClient } from "@/lib/supabase/server";

async function InteractionsLoader() {
  await connection();
  const supabase = await createClient();
  let reactions: DbReactionRow[] = [];
  let subscribers: DbSubscriberRow[] = [];

  if (supabase) {
    const [reactionsRes, subscribersRes] = await Promise.all([
      supabase
        .from("entry_reactions")
        .select("*")
        .order("created_at", { ascending: false })
        .returns<DbReactionRow[]>(),
      supabase
        .from("subscribers")
        .select("*")
        .order("created_at", { ascending: false })
        .returns<DbSubscriberRow[]>(),
    ]);

    if (reactionsRes.data) reactions = reactionsRes.data;
    if (subscribersRes.data) subscribers = subscribersRes.data;
  }

  return (
    <InteractionsManager
      initialReactions={reactions}
      initialSubscribers={subscribers}
    />
  );
}

export default function AdminInteractionsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Loading Interactions…
        </div>
      }
    >
      <InteractionsLoader />
    </Suspense>
  );
}
