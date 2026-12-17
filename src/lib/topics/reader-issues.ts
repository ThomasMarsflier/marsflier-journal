import { createClippingPublicClient, resolveClippings } from "../clippings/resolve";
import { topicId } from "./model";
import type { ReaderIssue } from "./reader-issue";
export type { ReaderIssue, ReaderIssueSummary } from "./reader-issue";

export async function readReaderIssue(value:unknown): Promise<ReaderIssue | null> {
  const id=topicId(value);
  const db=createClippingPublicClient();
  if (!db || !id) return null;
  const {data,error}=await db.from("reader_issues")
    .select("id,number,name,title,preface,published_at,clippings").eq("id",id).maybeSingle();
  if (error?.code==="PGRST205" || error?.code==="42P01") return null;
  if (error) throw new Error("刊号暂时无法读取");
  return data ? {...data,clippings:await resolveClippings(db,data.clippings)} : null;
}
