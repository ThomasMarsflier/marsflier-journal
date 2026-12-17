import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import { createClippingPublicClient, guestClippingAuthor } from "@/lib/clippings/resolve";
import { isClippingId } from "@/lib/clippings/model";

type Props = { params: Promise<{ id: string }> };

async function OriginalGuestPost({ params }: Props) {
  await connection();
  const { id } = await params;
  if (!isClippingId(id)) notFound();
  const db = createClippingPublicClient();
  if (!db) return <p className="mx-auto max-w-2xl px-6 pt-20">尚未连接访客广场。</p>;
  const { data, error } = await db.from("guest_posts")
    .select("title,author_name,author_handle,content,category,created_at,cover_url")
    .eq("id", id.toLowerCase()).maybeSingle();
  if (error) throw new Error("原帖暂时无法读取");
  if (!data) notFound();

  return (
    <article className="mx-auto max-w-2xl px-6 pb-28 pt-20">
      <Link href="/" className="text-sm text-muted hover:text-ink">← 返回 Marsflier</Link>
      <p className="mt-10 font-mono text-xs text-muted">访客广场 · {data.category}</p>
      <h1 className="mt-2 font-serif text-4xl font-bold tracking-wide">{data.title?.trim() || "访客作品"}</h1>
      <p className="mb-8 mt-4 text-sm text-muted">
        {guestClippingAuthor(data)} · {data.created_at.slice(0, 10)}
      </p>
      {data.cover_url && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={data.cover_url} alt="" className="mb-8 max-h-[60vh] max-w-full rounded-lg object-contain" />
      )}
      <MarkdownViewer content={data.content} />
    </article>
  );
}

export default function GuestPostPage(props: Props) {
  return <main><Suspense fallback={<p>正在打开原帖…</p>}><OriginalGuestPost {...props} /></Suspense></main>;
}
