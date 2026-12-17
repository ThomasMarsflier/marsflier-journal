import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { normalizeClippingRefs, type Clipping } from "./model";
import { answerHref } from "@/lib/topics/model";

export function createClippingPublicClient() {
  const env = getSupabaseEnv();
  return env ? createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  }) : null;
}

type PublicClient = NonNullable<ReturnType<typeof createClippingPublicClient>>;

// Only resolve live metadata through the anonymous role, even for the owner's draft.
// The card view falls back to article text for missing summaries; never use it here.
export async function resolveClippings(db: PublicClient, storedRefs: unknown): Promise<Clipping[]> {
  const refs = normalizeClippingRefs(storedRefs) ?? [];
  const entries = refs.filter(ref => ref.kind === "entry").map(ref => ref.id);
  const guestPosts = refs.filter(ref => ref.kind === "guest").map(ref => ref.id);
  const answers = refs.filter(ref => ref.kind === "answer").map(ref => ref.id);
  const [entryRows, guestRows, answerRows] = await Promise.all([
    entries.length
      ? db.from("entries")
        .select("id,slug,title,excerpt,collection:meta->>collection")
        .in("id", entries).eq("status", "published").eq("meta->>reading_access", "public")
      : { data: [], error: null },
    guestPosts.length
      ? db.from("guest_posts").select("id,title,author_name,author_handle").in("id", guestPosts)
      : { data: [], error: null },
    answers.length
      ? db.from("topic_answers")
        .select("id,author,perspective,question_id,topic_questions!inner(title,state)")
        .eq("state","public").eq("topic_questions.state","public").in("id",answers)
      : { data: [], error: null },
  ]);
  if (entryRows.error || guestRows.error || answerRows.error) throw new Error("原文暂时无法读取");
  const byEntry = new Map(entryRows.data?.map(row => [row.id, row]));
  const byGuest = new Map(guestRows.data?.map(row => [row.id, row]));
  const byAnswer = new Map(answerRows.data?.map(row=>[row.id,row]));
  return refs.flatMap(ref => {
    if (ref.kind === "entry") {
      const row = byEntry.get(ref.id);
      if (!row?.slug || row.collection === "politics") return [];
      return [{
        ...ref, title: row.title, author: "Marsflier", excerpt: row.excerpt?.trim().slice(0, 180) ?? "",
        href: "/entry/" + encodeURIComponent(row.slug),
      }];
    }
    if (ref.kind === "answer") {
      const row = byAnswer.get(ref.id);
      const question = Array.isArray(row?.topic_questions) ? row.topic_questions[0] : row?.topic_questions;
      if (!row || !question || question.state !== "public") return [];
      return [{
        ...ref, title: question.title + " · 回应", author: row.author,
        excerpt: row.perspective ?? "", href: answerHref(row.question_id,ref.id),
      }];
    }
    const row = byGuest.get(ref.id);
    if (!row) return [];
    return [{
      ...ref, title: row.title?.trim() || "访客作品",
      author: guestClippingAuthor(row), excerpt: "", href: "/community/post/" + ref.id,
    }];
  });
}

export function guestClippingAuthor(row: { author_name: string | null; author_handle: string | null }) {
  const handle = row.author_handle?.trim().replace(/^@+/, "");
  return (row.author_name?.trim() || "访客") + (handle ? " @" + handle : "");
}
