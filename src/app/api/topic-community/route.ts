import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createClippingPublicClient} from "@/lib/clippings/resolve";
import {emptySignals,validSection} from "@/lib/topics/community";

const send=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const unavailable=(error:{code?:string}|null)=>["42883","PGRST202","PGRST205","42P01"].includes(error?.code??"");
export async function GET(request:Request) {
  const query=new URL(request.url).searchParams.get("q");
  const publicDb=createClippingPublicClient();
  if(query!==null){
    if(!query.trim()||Array.from(query.trim()).length>80||query.includes("\0"))return send({hits:[]});
    if(!publicDb)return send({hits:[]});
    const {data,error}=await publicDb.rpc("journal_search_topics",{phrase:query.trim()});
    if(error&&!unavailable(error))return send({error:"议题搜索暂时不可用。"},503);
    return send({hits:data??[]});
  }
  if(!publicDb)return send(emptySignals);
  const db=await createClient();
  const [who,hot]=await Promise.all([db?.auth.getUser(),publicDb.rpc("topic_community_hot")]);
  const id=who?.data.user?.id;
  if(hot.error&&!unavailable(hot.error))return send({error:"暂时无法读取热议。"},503);
  if(!db||!id)return send({...emptySignals,hot:hot.data??[]});
  const [subscriptions,updates,work]=await Promise.all([
    db.from("topic_subscriptions").select("section").eq("user_id",id),
    db.rpc("topic_community_updates"),
    db.rpc("topic_my_contribution").maybeSingle(),
  ]);
  if([subscriptions,updates,work].some(r=>r.error&&!unavailable(r.error)))return send({error:"暂时无法读取你的社区动态。"},503);
  return send({subscriptions:(subscriptions.data??[]).map(r=>r.section),hot:hot.data??[],updates:updates.data??[],contribution:work.data??null});
}
export async function POST(request:Request) {
  if(!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")??""))return send({error:"请提交 JSON。"},400);
  const db=await createClient();
  if(!db)return send({error:"社区服务未配置。"},503);
  const {data:{user}}=await db.auth.getUser();
  if(!user)return send({error:"请先登录。"},401);
  const data=await request.json().catch(()=>null);
  if(!data||typeof data!=="object"||Array.isArray(data))return send({error:"无效的请求。"},400);
  const result=data.action==="read"
    ? await db.rpc("topic_mark_updates_read")
    : data.action==="subscription"&&validSection(data.section)&&typeof data.enabled==="boolean"
      ? (data.enabled?await db.from("topic_subscriptions").upsert({user_id:user.id,section:data.section},{onConflict:"user_id,section",ignoreDuplicates:true}):
        await db.from("topic_subscriptions").delete().eq("user_id",user.id).eq("section",data.section))
      : null;
  if(!result)return send({error:"无效的栏目或操作。"},400);
  if(result.error)return send({error:"暂时无法保存，请稍后重试。"},503);
  return send({ok:true});
}
