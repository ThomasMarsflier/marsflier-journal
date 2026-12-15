import type { Entry } from "./types";

export type ReadingAccess = "public" | "reader" | "private";
export function readingAccess(meta?: Record<string, unknown> | null): ReadingAccess {
  return meta?.reading_access === "public" ? "public" : meta?.reading_access === "private" ? "private" : "reader";
}
export function isPublicEntry(entry: Entry): boolean {
  return readingAccess(entry.meta) === "public";
}
export function isListedEntry(entry: Entry): boolean {
  return entry.status === "published" && readingAccess(entry.meta) !== "private";
}

export function coverPosition(meta?: Record<string, unknown> | null): {objectPosition:string}|undefined {
  if (meta?.cover_x == null || meta?.cover_y == null) return undefined;
  const x=Number(meta.cover_x), y=Number(meta.cover_y);
  if(!Number.isFinite(x)||!Number.isFinite(y))return undefined;
  return {objectPosition:`${Math.max(0,Math.min(100,x))}% ${Math.max(0,Math.min(100,y))}%`};
}
