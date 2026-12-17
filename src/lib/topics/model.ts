import { isClippingId } from "../clippings/model";

export type TopicState = "draft" | "public" | "withdrawn";
export type TopicKind = "practical" | "discussion";

export type TopicQuestion = {
  id: string; title: string; body: string; author: string; created_at: string;
  kind: TopicKind; state: TopicState; mine: boolean;
};
export type TopicAnswer = {
  id: string; question_id: string; body: string; author: string; created_at: string;
  state: TopicState; mine: boolean; helpful: boolean; perspective: string; source_url: string;
};
export type TopicIssue = {
  id:string; slug:string; title:string; summary:string; published_at:string;
  week_start:string; question_ids:string[]; answer_ids:string[];
};
export type TopicsResponse = {
  questions: TopicQuestion[]; answers: TopicAnswer[]; question: TopicQuestion | null;
  issues: TopicIssue[]; issue: TopicIssue | null; following: string[]; canCurate:boolean;
  configured: boolean;
};
export const emptyTopics: TopicsResponse = {
  questions:[],answers:[],question:null,issues:[],issue:null,following:[],canCurate:false,configured:false,
};

export const issueSlug = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9-]{2,79}$/.test(value);
export const answerHref = (questionId:string, id:string) => "/topics?id=" + questionId + "#answer-" + id;
export const topicId = (value: unknown) => isClippingId(value) ? value.toLowerCase() : "";
export const topicState = (value: unknown): value is TopicState => value === "draft" || value === "public" || value === "withdrawn";
export function topicText(value:unknown, min:number, max:number) {
  if (typeof value !== "string" || value.includes("\u0000")) return null;
  const text = value.trim();
  const size = Array.from(text).length;
  return size >= min && size <= max ? text : null;
}
export function publicSourceUrl(value: unknown): string | null {
  const text = topicText(value,0,2048);
  if (text === null || !text) return text;
  if (!/^https?:\/\//i.test(text) || /\s/.test(text)) return null;
  try {
    const url = new URL(text);
    return url.username || url.password ? null : text;
  } catch { return null; }
}
export function orderedTopicIds(value: unknown,max:number) {
  if (!Array.isArray(value) || value.length > max) return null;
  const ids = value.map(topicId);
  return ids.every(Boolean) && ids.length === new Set(ids).size ? ids : null;
}
export function currentPressWeek(now = new Date()) {
  const chinaDay = new Date(now.getTime() + 8 * 3600 * 1000);
  chinaDay.setUTCDate(chinaDay.getUTCDate() - ((chinaDay.getUTCDay()+6)%7));
  return chinaDay.toISOString().slice(0,10);
}
export function isWeekStart(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value+"T00:00:00.000Z");
  return Number.isFinite(d.getTime()) && d.getUTCDay() === 1 && d.toISOString().slice(0,10) === value;
}
