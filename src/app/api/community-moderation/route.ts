import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {topicId,topicText} from "@/lib/topics/model";
import {REPORT_REASONS,REPORT_STATUSES,REVIEW_DECISIONS,isMember} from "@/lib/community-moderation";

const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
function dbError(code:string|undefined){
  if(code==="42501")return reply({error:"没有权限处理此操作。"},403);
  if(code==="P0002")return reply({error:"内容已不公开、已处理或不存在。"},404);
  if(code==="22023")return reply({error:"无法处理当前状态，请刷新重试。"},400);
  if(code==="54000")return reply({error:"今日举报次数已达上限。"},429);
  return reply({error:"审核服务暂不可用，请稍后重试。"},503);
}
async function context(){
  const db=await createClient();
  if(!db)return {response:reply({error:"审核服务尚未连接。"},503),db:null};
  const {data:{user}}=await db.auth.getUser();
  if(!user)return {response:reply({error:"请先登录。"},401),db:null};
  return {response:null,db};
}
export async function GET(request:Request){
  const {db,response}=await context();
  if(response)return response;
  if(!db)return reply({error:"审核服务尚未连接。"},503);
  const status=new URL(request.url).searchParams.get("status")??"pending";
  if(!isMember(REPORT_STATUSES,status))return reply({error:"筛选条件不正确。"},400);
  const {data,error}=await db.rpc("community_topic_report_queue",{p_status:status});
  return error?dbError(error.code):reply({reports:data??[]});
}
export async function POST(request:Request){
  if(!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")??""))return reply({error:"请提交 JSON。"},400);
  let data:unknown;
  try{data=await request.json();}catch{return reply({error:"内容读取失败。"},400);}
  if(!data||typeof data!=="object"||Array.isArray(data))return reply({error:"内容读取失败。"},400);
  const b=data as Record<string,unknown>;
  const id=topicId(b.id);
  if(!id)return reply({error:"目标编号不正确。"},400);
  const {db,response}=await context();
  if(response)return response;
  if(!db)return reply({error:"审核服务尚未连接。"},503);
  if(b.action==="report"&&(b.kind==="question"||b.kind==="answer")&&isMember(REPORT_REASONS,b.reason)){
    const detail=topicText(b.detail??"",0,300);
    if(detail===null)return reply({error:"举报说明最多 300 字。"},400);
    const {error}=await db.rpc("community_report_topic",{p_kind:b.kind,p_target_id:id,p_reason:b.reason,p_detail:detail});
    return error?dbError(error.code):reply({ok:true});
  }
  if(b.action==="review"&&isMember(REVIEW_DECISIONS,b.decision)){
    const {error}=await db.rpc("community_review_topic_report",{p_report_id:id,p_decision:b.decision});
    return error?dbError(error.code):reply({ok:true});
  }
  return reply({error:"无法识别请求。"},400);
}
