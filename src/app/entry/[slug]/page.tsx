import { coverPosition } from "@/lib/entry-access";
import { isPublicEntry, readingAccess } from "@/lib/entry-access";
import { ArrowLeft, BookOpen, Camera, Clock, Disc3, Film, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CollectionMetaPlaque } from "@/components/common/CollectionMetaPlaque";
import { DiscourseVaultGate } from "@/components/common/DiscourseVaultGate";
import { ReadingPreferences } from "@/components/common/ReadingPreferences";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import {
  ArticleTOC,
  BacklinksSection,
  ReadingProgressBar,
  RelatedEntries,
} from "@/components/common/ReadingEnhancements";
import { EntryShareShell } from "@/components/entry/EntryActionBar";
import { ClipButton } from "@/components/site/ClippingControls";
import { EntryEngagement } from "@/components/entry/EntryEngagement";
import { EntryLoginGate } from "@/components/entry/EntryLoginGate";
import { AutoEditorialCover } from "@/components/gallery/AutoEditorialCover";
import { RatingStars } from "@/components/gallery/EntryCard";
import { isAdminUser } from "@/lib/auth/roles";
import { COLLECTION_MAP, resolveEntryCollection } from "@/lib/collections";
import { extractMarkdownHeadings, pickRelatedEntries } from "@/lib/markdown-toc";
import { findBacklinks } from "@/lib/wikilinks";
import { formatDate } from "@/lib/motion";
import { printDeck } from "@/lib/print-deck";
import { getHomeData, getPublishedEntryBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import type { MediaKind } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/entry/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { entry, profile } = await getPublishedEntryBySlug(slug);
  if (!entry) {
    return { title: "未找到内容 · Marsflier" };
  }

  const title = `${entry.title} · ${profile.name}`;
  const description = entry.excerpt || `${profile.name} 的个人杂志`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

const MEDIA_KIND_LABEL: Record<MediaKind, { label: string; icon: typeof BookOpen }> = {
  book: { label: "书 · BOOK", icon: BookOpen },
  film: { label: "影 · FILM", icon: Film },
  music: { label: "音 · MUSIC", icon: Disc3 },
};

async function EntryArticle({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;

  const supabase = await createClient();
  const { entry, profile, essayIssue } = await getPublishedEntryBySlug(slug, supabase);
  if (!entry) notFound();

  const authUser = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (readingAccess(entry.meta) === "private" && !isAdminUser(authUser)) notFound();
  if (!authUser && !isPublicEntry(entry)) {
    return (
      <EntryLoginGate
        title={entry.title}
        collectionTitle={COLLECTION_MAP[resolveEntryCollection(entry)].title}
        dateLabel={formatDate(entry.created_at)}
        coverUrl={"cover_url" in entry && entry.cover_url ? entry.cover_url : undefined}
        excerpt={resolveEntryCollection(entry) === "politics" ? undefined : printDeck(entry).join("\n\n")}
      />
    );
  }

  // 政见专栏文章需要密码 970314 解锁或创作者本人身份
  if (resolveEntryCollection(entry) === "politics" && !isAdminUser(authUser)) {
    const cookieStore = await cookies();
    if (cookieStore.get("marsflier_discourse_ok")?.value !== "1") {
      return <DiscourseVaultGate mode="page" title={entry.title} />;
    }
  }

  const homeData = await getHomeData();

  const headings = extractMarkdownHeadings(entry.content);
  const related = pickRelatedEntries(entry, homeData.entries, 2);
  const backlinks = findBacklinks(entry, homeData.entries);

  return (
    <div className="reading-page min-h-dvh pb-28">
      <ReadingProgressBar className="fixed inset-x-0 top-0 z-50" />
      <ArticleTOC headings={headings} mode="page" />
      <EntryShareShell
        slug={entry.slug}
        title={entry.title}
        excerpt={entry.excerpt}
        date={entry.created_at}
        category={COLLECTION_MAP[resolveEntryCollection(entry)].title}
        author={profile.name}
        headerLeft={
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-3.5 py-1.5 text-[13px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.6} />
            <span>返回画廊</span>
          </Link>
        }
      >
        <article className="mx-auto max-w-[740px] px-6 pt-12 sm:pt-16">
        {/* 元信息 */}
        <div className="mb-6 flex flex-wrap items-center gap-3 font-mono text-[11.5px] text-muted">
          <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 uppercase tracking-[0.16em] text-accent">
            {COLLECTION_MAP[resolveEntryCollection(entry)].title}
          </span>
          <span>{formatDate(entry.created_at)}</span>
          {entry.type === "essay" && (
            <span className="inline-flex items-center gap-1">
              <span>·</span>
              <Clock className="size-3.5" strokeWidth={1.6} />
              <span>{entry.reading_minutes} min read</span>
            </span>
          )}
          {entry.type === "photo" && (
            <span className="inline-flex items-center gap-1">
              <span>·</span>
              <MapPin className="size-3.5 text-accent" strokeWidth={1.6} />
              <span>{entry.location}</span>
            </span>
          )}
        </div>

        {/* 类型专属题头 */}
        {entry.type === "essay" &&
          entry.cover_url &&
          (entry.collection === "figures" ||
          entry.aspect_ratio === "3:4" ||
          entry.aspect_ratio === "2:3" ||
          entry.aspect_ratio === "9:16" ? (
            <div className="mb-8 flex items-center gap-4 sm:gap-6">
              <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-[18px] border border-subtle bg-card shadow-card sm:w-48">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  style={coverPosition(entry.meta)}
            src={entry.cover_url}
                  alt={entry.title}
                  className="size-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-accent">
                  {COLLECTION_MAP[resolveEntryCollection(entry)].title} · {entry.reading_minutes}{" "}
                  Min Read
                </div>
                <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                  {entry.title}
                </h1>
                <p className="mt-3 font-serif text-[16.5px] leading-relaxed text-muted">
                  {entry.excerpt}
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-8">
              <div className="mb-4 overflow-hidden rounded-[18px] border border-subtle bg-card/60 shadow-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  style={coverPosition(entry.meta)}
            src={entry.cover_url}
                  alt={entry.title}
                  className="mx-auto max-h-[min(24vh,220px)] w-full object-cover object-[50%_20%]"
                />
              </div>
              <h1 className="font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                {entry.title}
              </h1>
              <p className="mt-4 font-serif text-lg leading-relaxed text-muted">{entry.excerpt}</p>
            </div>
          ))}

        {entry.type === "essay" && !entry.cover_url ? (
          <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="aspect-[3/4] w-32 shrink-0 overflow-hidden rounded-[14px] border border-subtle shadow-card sm:w-36">
              <AutoEditorialCover
                template={entry.cover_template}
                title={entry.title}
                excerpt={entry.excerpt}
                date={entry.created_at}
                tags={entry.tags}
                issue={essayIssue}
                readingMinutes={entry.reading_minutes}
              />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-accent">
                Issue {String(essayIssue ?? 1).padStart(2, "0")}
              </div>
              <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                {entry.title}
              </h1>
              <p className="mt-3 font-serif text-[16.5px] leading-relaxed text-muted">
                {entry.excerpt}
              </p>
            </div>
          </div>
        ) : entry.type === "photo" ? (
          <div className="mb-8">
            <div className="overflow-hidden rounded-[22px] border border-subtle bg-card shadow-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={entry.original_url || entry.cover_url}
                alt={entry.title}
                className="max-h-[68vh] w-full object-cover [filter:sepia(0.1)_contrast(1.03)]"
              />
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-serif text-3xl font-bold tracking-wide sm:text-4xl">
                {entry.title}
              </h1>
              {entry.camera && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                  <Camera className="size-3.5" strokeWidth={1.6} />
                  {entry.camera}
                </span>
              )}
            </div>
          </div>
        ) : entry.type === "media" ? (
          <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end">
            <div className="aspect-[3/4] w-36 shrink-0 overflow-hidden rounded-[16px] border border-subtle shadow-card sm:w-40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img style={coverPosition(entry.meta)}
            src={entry.cover_url} alt={entry.title} className="size-full object-cover" />
            </div>
            <div className="flex-1">
              {(() => {
                const kind = MEDIA_KIND_LABEL[entry.media_kind];
                const Icon = kind.icon;
                return (
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.22em] text-accent">
                    <Icon className="size-3.5" strokeWidth={1.7} />
                    <span>{kind.label}</span>
                  </div>
                );
              })()}
              <h1 className="mt-2 font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                {entry.title}
              </h1>
              <p className="mt-1.5 text-sm text-muted">{entry.creator}</p>
              <div className="mt-4 flex items-center gap-3">
                <RatingStars rating={entry.rating} />
                <span className="font-mono text-xs text-muted">
                  {entry.rating.toFixed(1)} / 5.0
                </span>
              </div>
              <p className="mt-4 border-l-2 border-accent pl-3.5 font-serif text-[16.5px] leading-relaxed">
                {entry.verdict}
              </p>
            </div>
          </div>
        ) : entry.type === "thought" ? (
          <div className="mb-8">
            <span aria-hidden className="block font-serif text-6xl leading-none text-accent/45">
              “
            </span>
            <h1 className="mt-2 font-serif text-3xl font-bold leading-snug tracking-wide sm:text-4xl">
              {entry.title}
            </h1>
          </div>
        ) : entry.type === "essay" && entry.cover_url ? null : (
          <div className="mb-8">
            <h1 className="font-serif text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
              {entry.title}
            </h1>
            <p className="mt-4 font-serif text-lg leading-relaxed text-muted">{entry.excerpt}</p>
          </div>
        )}

        <div className="my-8 h-px bg-[var(--border-subtle)]" />

        <CollectionMetaPlaque collection={resolveEntryCollection(entry)} meta={entry.meta} />

        <ReadingPreferences slug={entry.slug}><MarkdownViewer
          content={entry.content}
          dropCap={entry.type === "essay"}
          allEntries={homeData.entries}
        /></ReadingPreferences>

        <div className="byline">Marsflier</div>
        {entry.status==="published"&&isPublicEntry(entry)&&resolveEntryCollection(entry)!=="politics"&&
          <div className="my-4"><ClipButton kind="entry" id={entry.id}/></div>}
        <EntryEngagement slug={entry.slug} initialClaps={entry.views_count ?? 0} />

        <BacklinksSection backlinks={backlinks} />

        <RelatedEntries entries={related} />

        <footer className="mt-14 border-t border-subtle pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-subtle bg-card px-3 py-1 font-mono text-[11px] text-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
            <Link
              href="/"
              className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted transition-colors hover:text-accent"
            >
              ← Back to Gallery
            </Link>
          </div>
          <div className="mt-10 text-center font-serif text-sm tracking-[0.6em] text-accent/65">
            — ❦ —
          </div>
        </footer>
        </article>
      </EntryShareShell>
    </div>
  );
}

function EntryFallback() {
  return (
    <div className="mx-auto max-w-[740px] px-6 pt-28 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted">
      Loading Entry…
    </div>
  );
}

export default function EntryPage({ params }: PageProps<"/entry/[slug]">) {
  return (
    <Suspense fallback={<EntryFallback />}>
      <EntryArticle params={params} />
    </Suspense>
  );
}
