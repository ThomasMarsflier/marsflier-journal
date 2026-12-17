import {validSection} from "@/lib/topics/community";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClippingPublicClient } from "@/lib/clippings/resolve";
import { readFrontTopics } from "@/lib/topics/front";
import {
  currentPressWeek, emptyTopics, issueSlug, isWeekStart, orderedTopicIds,
  publicSourceUrl, topicId, topicState, topicText,
  type TopicAnswer, type TopicIssue, type TopicQuestion,
} from "@/lib/topics/model";

const Q = "id,title,body,author,author_id,created_at,kind,state,section";
const A = "id,question_id,body,author,author_id,created_at,perspective,source_url,state";
const I = "id,slug,title,summary,week_start,question_ids,answer_ids,published_at";
const reply = (data:unknown,status=200) => NextResponse.json(data, {status,headers:{"Cache-Control":"private, no-store"}});
const bad = (error:string) => reply({error},400);

function mine<T extends { author_id: string }>(row:T,userId?:string) {
  const {author_id,...rest}=row;
  return {...rest,mine:author_id===userId};
}
function missingMigration(code?:string) {
  return code === "PGRST205" || code === "42P01";
}

export async function GET(request:Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("front")==="1") {
    try { return reply(await readFrontTopics()); }
    catch { return reply({error:"头版议题暂时无法读取"},503); }
  }
  const id = topicId(params.get("id"));
  const selectedSlug = params.get("issue");
  if ((params.has("id") && !id) || (selectedSlug !== null && !issueSlug(selectedSlug))) return bad("无效的话题或刊号");
  const db = await createClient();
  const publicDb = createClippingPublicClient();
  if (!db || !publicDb) return reply(emptyTopics);
  const {data:{user}} = await db.auth.getUser();
  const [list, history, detail, follows, curator] = await Promise.all([
    db.from("topic_questions").select(Q).order("created_at",{ascending:false}).limit(60),
    publicDb.from("topic_issues").select(I).order("week_start",{ascending:false}).limit(24),
    id ? db.from("topic_questions").select(Q).eq("id",id).maybeSingle() : {data:null,error:null},
    user ? db.from("topic_follows").select("question_id").eq("user_id",user.id) : {data:[],error:null},
    user ? db.rpc("topic_can_curate") : {data:false,error:null},
  ]);
  if ([list,history,detail,follows].some(r=>missingMigration(r.error?.code))) return reply(emptyTopics);
  if (list.error || history.error || detail.error || follows.error) return reply({error:"话题暂时无法读取"},503);
  if (id && !detail.data) return reply({error:"话题未公开或已撤回"},404);

  const issueRows = (history.data ?? []) as TopicIssue[];
  if (selectedSlug && !issueRows.some(row=>row.slug===selectedSlug)) {
    const {data,error} = await publicDb.from("topic_issues").select(I).eq("slug",selectedSlug).maybeSingle();
    if (error) return reply({error:"历史刊号暂时无法读取"},503);
    if (!data) return reply({error:"未找到刊号"},404);
    issueRows.push(data);
  }

  // Return only existing public issue references, without publishing restricted rows
  // accidentally through the current viewer's ability to read their own drafts.
  const qIds = [...new Set(issueRows.flatMap(row=>row.question_ids))];
  const aIds = [...new Set(issueRows.flatMap(row=>row.answer_ids))];
  const qResults = await Promise.all(Array.from({length:Math.ceil(qIds.length/50)},(_,i)=>
    publicDb.from("topic_questions").select(Q).eq("state","public").in("id",qIds.slice(i*50,(i+1)*50))));
  const aResults = await Promise.all(Array.from({length:Math.ceil(aIds.length/50)},(_,i)=>
    publicDb.from("topic_answers").select("id").eq("state","public").in("id",aIds.slice(i*50,(i+1)*50))));
  if ([...qResults,...aResults].some(r=>r.error)) return reply({error:"往期原文暂时无法读取"},503);
  const publicQuestions = qResults.flatMap(r=>r.data ?? []);
  const availableQuestions = new Set(publicQuestions.map(row=>row.id));
  const availableAnswers = new Set(aResults.flatMap(r=>(r.data ?? []).map(row=>row.id)));
  const issues = issueRows.map(row=>({...row,
    question_ids:row.question_ids.filter(id=>availableQuestions.has(id)),
    answer_ids:row.answer_ids.filter(id=>availableAnswers.has(id)),
  }));
  const issue = selectedSlug ? issues.find(row=>row.slug===selectedSlug) ?? null : null;

  const issueQuestion = issue
    ? publicQuestions.find(row=>row.id===(id || issue.question_ids[0]) && issue.question_ids.includes(row.id))
    : null;
  if (issue && id && !issueQuestion) return reply({error:"这个话题不在该期可公开的内容中"},404);
  const selected = issue ? issueQuestion : detail.data;
  const answerDb = issue ? publicDb : db;
  let answers:TopicAnswer[] = [];
  if (selected) {
    const lookup=answerDb.from("topic_answers").select(A).eq("question_id",selected.id).order("created_at").limit(200);
    const {data,error} = issue && issue.answer_ids.length===0 ? {data:[],error:null}
      : await (issue ? lookup.in("id",issue.answer_ids) : lookup);
    if (error) return reply({error:"回应暂时无法读取"},503);
    const relevant = (data??[]).filter(row=>(selected.state==="public"||row.author_id===user?.id));
    const answerIds = relevant.map(row=>row.id);
    const {data:marks,error:markError} = answerIds.length
      ? await answerDb.from("topic_helpful").select("answer_id").in("answer_id",answerIds)
      : {data:[],error:null};
    if (markError) return reply({error:"有帮助标记暂时无法读取"},503);
    const marked = new Set((marks??[]).map(row=>row.answer_id));
    answers = relevant.map(row=>({
      ...mine(row,user?.id),source_url:publicSourceUrl(row.source_url) ?? "",helpful:marked.has(row.id)
    })) as TopicAnswer[];
  }
  const mapped = (list.data??[]).map(row=>mine(row,user?.id));
  if(selected && !mapped.some(row=>row.id===selected.id)) mapped.push(mine(selected,user?.id));
  const ids = new Set(mapped.map(row=>row.id));
  const questions = [...mapped,...publicQuestions.filter(row=>!ids.has(row.id)).map(row=>mine(row,user?.id))] as TopicQuestion[];
  return reply({
    questions,answers,question:selected ? mine(selected,user?.id) : null,issues,issue,
    following:(follows.data??[]).map(row=>row.question_id),
    canCurate:curator.data===true,configured:true,
  });
}

export async function POST(request:Request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")??"")) return bad("请提交 JSON");
  let body: Record<string,unknown>;
  try {
    const value:unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return bad("请求格式错误");
    body = value as Record<string,unknown>;
  } catch { return bad("请求格式错误"); }
  const db=await createClient();
  if (!db) return reply({error:"话题服务尚未配置"},503);
  const {data:{user}}=await db.auth.getUser();
  if (!user) return reply({error:"请先登录"},401);

  const state = body.state ?? "draft";
  const {action} = body;
  let result: {data?:unknown;error:{code?:string}|null};
  if (action==="question" || action==="answer") {
    const text=topicText(body.body,2,action==="question"?4000:6000);
    if (!text || !topicState(state)) return bad("检查正文长度及发布状态");
    const editId = body.id === undefined ? "" : topicId(body.id);
    if (body.id !== undefined && !editId) return bad("无效的作品编号");
    const {data:profile} = await db.from("guest_profiles").select("display_name").eq("user_id",user.id).maybeSingle();
    const author=topicText(profile?.display_name,1,60) || topicText(user.user_metadata?.display_name,1,60) || "读者";
    if (action==="question") {
      const title=topicText(body.title,2,100);
      const section=body.section??"general";
      if(!validSection(section)) return bad("没有这个栏目");
      if (!title || (!editId && body.kind!=="practical" && body.kind!=="discussion")) return bad("检查标题或话题类别");
      result = editId
        ? await db.from("topic_questions").update({title,body:text,...(body.state===undefined?{}:{state})}).eq("id",editId).eq("author_id",user.id).select("id").maybeSingle()
        : await db.from("topic_questions").insert({title,body:text,kind:body.kind,section,state,author,author_id:user.id}).select("id").single();
    } else {
      const question_id=topicId(body.question_id);
      const perspective=topicText(body.perspective??"",0,32);
      const source_url=publicSourceUrl(body.source_url??"");
      if ((!editId&&!question_id) || perspective===null || source_url===null) return bad("检查话题编号、观点标签或参考链接");
      result = editId
        ? await db.from("topic_answers").update({body:text,perspective,source_url,...(body.state===undefined?{}:{state})}).eq("id",editId).eq("author_id",user.id).select("id").maybeSingle()
        : await db.from("topic_answers").insert({question_id,body:text,perspective,source_url,state,author,author_id:user.id}).select("id").single();
    }
    if (!result.error && !result.data) return reply({error:"未找到你的作品"},404);
  } else if (action==="state") {
    const id=topicId(body.id);
    if (!id || !topicState(body.state) || (body.target!=="question" && body.target!=="answer")) return bad("无效的发布操作");
    result=await db.from(body.target==="question"?"topic_questions":"topic_answers")
      .update({state:body.state}).eq("id",id).eq("author_id",user.id).select("id").maybeSingle();
    if (!result.error && !result.data) return reply({error:"未找到你的作品"},404);
  } else if (action==="follow") {
    const question_id=topicId(body.question_id);
    if (!question_id || typeof body.enabled!=="boolean") return bad("无效的关注操作");
    result=body.enabled
      ? await db.from("topic_follows").upsert({user_id:user.id,question_id},{onConflict:"user_id,question_id",ignoreDuplicates:true})
      : await db.from("topic_follows").delete().eq("user_id",user.id).eq("question_id",question_id);
  } else if (action==="helpful") {
    const answer_id=topicId(body.answer_id);
    if (!answer_id || typeof body.enabled!=="boolean") return bad("无效的有帮助标记");
    // The database also enforces authority for inserts, including direct Supabase calls.
    const {data:answer,error}=await db.from("topic_answers").select("question_id,author_id,state").eq("id",answer_id).maybeSingle();
    if (error) return reply({error:"回应暂时无法读取"},503);
    if (!answer || answer.state!=="public") return reply({error:"回应未公开或已撤回"},404);
    const {data:question,error:questionError}=await db.from("topic_questions").select("author_id,kind,state").eq("id",answer.question_id).maybeSingle();
    if (questionError) return reply({error:"话题暂时无法读取"},503);
    if (question?.author_id!==user.id || question.kind!=="practical" || question.state!=="public" || answer.author_id===user.id) {
      return reply({error:"只有求助的提问者可以标记其他读者的回应"},403);
    }
    result=body.enabled
      ? await db.from("topic_helpful").upsert({answer_id},{onConflict:"answer_id",ignoreDuplicates:true})
      : await db.from("topic_helpful").delete().eq("answer_id",answer_id);
  } else if (action==="issue") {
    const curator=await db.rpc("topic_can_curate");
    if (curator.error) return reply({error:"暂时无法核对编者权限"},503);
    if (curator.data!==true) return reply({error:"只有编者可以发布每周议题"},403);
    const {slug} = body;
    const title=topicText(body.title,2,100);
    const summary=topicText(body.summary,2,1000);
    const week_start=body.week_start ?? currentPressWeek();
    const question_ids=orderedTopicIds(body.question_ids,12);
    const answer_ids=orderedTopicIds(body.answer_ids??[],24);
    if (!issueSlug(slug)||!title||!summary||!isWeekStart(week_start)||!question_ids?.length||!answer_ids) return bad("请检查刊号、日期和所选作品");
    result=await db.from("topic_issues").insert({slug,title,summary,week_start,question_ids,answer_ids}).select("id").single();
  } else {
    return bad("未知的话题操作");
  }

  if (result.error?.code==="42501") return reply({error:"没有权限操作，或原文已不再公开"},403);
  if (result.error?.code==="23505") return reply({error:"本周或同名刊号已发布"},409);
  if (result.error?.code==="23503"||result.error?.code==="23514") return bad("请检查输入或作品是否仍然存在");
  if (result.error) return reply({error:"话题服务暂不可用"},503);
  const data=result.data as {id?:string}|undefined;
  return reply({ok:true,...(data?.id?{id:data.id}:{})});
}
