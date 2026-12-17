import { createClippingPublicClient } from "../clippings/resolve";
import type { TopicIssue } from "./model";

export type FrontTopicsResponse = {
  issue:TopicIssue|null;
  question:{id:string;title:string}|null;
  highlights:{id:string;question_id:string;label:string}[];
};
export const emptyFrontTopics:FrontTopicsResponse={issue:null,question:null,highlights:[]};

export async function readFrontTopics():Promise<FrontTopicsResponse> {
  const db=createClippingPublicClient();
  if (!db) return emptyFrontTopics;
  const {data:issue,error}=await db.from("topic_issues")
    .select("id,slug,title,summary,week_start,question_ids,answer_ids,published_at")
    .order("week_start",{ascending:false}).limit(1).maybeSingle();
  if (error?.code==="PGRST205" || error?.code==="42P01") return emptyFrontTopics;
  if (error) throw new Error("刊号暂时无法读取");
  if (!issue) return emptyFrontTopics;
  const [{data:questions,error:qError},{data:answers,error:aError}]=await Promise.all([
    db.from("topic_questions").select("id,title").eq("state","public").in("id",issue.question_ids),
    issue.answer_ids.length ? db.from("topic_answers").select("id,question_id,author,perspective")
      .eq("state","public").in("id",issue.answer_ids).in("question_id",issue.question_ids)
      : {data:[],error:null},
  ]);
  if (qError || aError) throw new Error("刊号暂时无法读取");
  const qMap=new Map(questions?.map(row=>[row.id,row]));
  const aMap=new Map(answers?.filter(row=>qMap.has(row.question_id)).map(row=>[row.id,row]));
  const question_ids=issue.question_ids.filter((id:string)=>qMap.has(id));
  const answer_ids=issue.answer_ids.filter((id:string)=>aMap.has(id));
  return {
    issue:{...issue,question_ids,answer_ids},
    question:qMap.get(question_ids[0])??null,
    highlights:answer_ids.slice(0,3).flatMap((id:string)=>{
      const row=aMap.get(id);
      return row ? [{id,question_id:row.question_id,label:row.perspective || row.author+"的回应"}] : [];
    }),
  };
}
