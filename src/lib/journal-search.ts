import type { Entry, FavoriteTrack, WeReadShelfBook } from "./types";
import { COLLECTION_MAP, resolveEntryCollection } from "./collections";
import { isListedEntry, isPublicEntry } from "./entry-access";
import { discover, matchesTopic } from "./discovery";

export type IssueHit = { slug: string; name: string };
export type SearchHit = {
  key: string;
  group: string;
  label: string;
  detail: string;
  image?: string | null;
} & (
  | { kind: "entry"; entry: Entry }
  | { kind: "topic"; topic: string }
  | { kind: "issue" | "external"; href: string }
);

const matches = (q: string, ...fields: (string | null | undefined)[]) =>
  fields.some(value => value?.toLocaleLowerCase().includes(q));
const validUrl = (url?: string | null): url is string => !!url && /^https:\/\//i.test(url);

export function searchJournal(
  entries: Entry[], query: string, issues: IssueHit[] = [],
  books: WeReadShelfBook[] = [], tracks: FavoriteTrack[] = [],
): SearchHit[] {
  const value = query.trim().toLocaleLowerCase();
  const tagOnly = value.startsWith("#");
  const authorOnly = value.startsWith("@");
  const q = tagOnly || authorOnly ? value.slice(1).trim() : value;
  const results: SearchHit[] = [];
  if (!authorOnly) {
    const { topics, rows } = discover(entries);
    const names = new Set<string>(topics);
    if (tagOnly || q) {
      for (const { entry } of rows) {
        for (const tag of entry.tags) {
          const normalized = tag.trim().replace(/^#/, "");
          if (normalized && normalized.length <= 30) names.add(normalized);
        }
      }
    }
    // A typed subject can also be a useful one-off issue, e.g. #线性代数.
    if (tagOnly && q && q.length <= 30 && rows.some(row => matchesTopic(row, q))) {
      if (![...names].some(name => name.toLocaleLowerCase() === q)) names.add(q);
    }
    for (const name of names) {
      if (!matches(q, name)) continue;
      const count = rows.filter(row => matchesTopic(row, name)).length;
      if (!count) continue;
      results.push({kind:"topic", key:"topic:"+name, group:"话题", topic:name, label:"#"+name, detail:count+" 篇相关作品 · 打开专题"});
    }
    if (tagOnly) return results;
  }
  if (authorOnly || q) {
    for (const issue of issues) {
      if (!/^[a-z0-9_]{3,24}$/.test(issue.slug) || !matches(q, issue.name, issue.slug)) continue;
      results.push({kind:"issue", key:"site:"+issue.slug, group:"读者副刊", label:issue.name, detail:"@"+issue.slug, href:"/u/"+issue.slug});
    }
    if (authorOnly) return results;
  }
  const grouped = new Map<string, SearchHit[]>();
  for (const entry of entries) {
    if (!isListedEntry(entry)) continue;
    const group = COLLECTION_MAP[resolveEntryCollection(entry)].zhHint;
    // Reader-only and private text must not be searchable through a cached passage.
    if (q && !matches(q, group, entry.title, entry.excerpt, ...entry.tags,
      isPublicEntry(entry) ? entry.content : "",
      entry.type === "photo" ? entry.location : "", entry.type === "photo" ? entry.camera : "",
      entry.type === "media" ? entry.creator : "", entry.type === "media" ? entry.verdict : "")) continue;
    const batch = grouped.get(group) ?? [];
    batch.push({kind:"entry",key:"entry:"+entry.id,group,label:entry.title,detail:entry.excerpt || entry.created_at.slice(0,10),image:entry.cover_url,entry});
    grouped.set(group,batch);
  }
  for (const batch of grouped.values()) results.push(...batch);
  for (const book of books) {
    if (!validUrl(book.readerLink) || !matches(q,book.title,book.author,"藏书")) continue;
    results.push({kind:"external",key:"book:"+book.bookId,group:"藏书",label:book.title,detail:book.author+" · 微信读书 ↗",href:book.readerLink,image:book.cover});
  }
  for (const track of tracks) {
    if (!validUrl(track.external_url) || !matches(q,track.title,track.artist,track.album,"音乐","黑胶")) continue;
    results.push({kind:"external",key:"track:"+track.id,group:"黑胶",label:track.title,detail:track.artist+" · 打开音乐 ↗",href:track.external_url,image:track.cover_url});
  }
  return results;
}
