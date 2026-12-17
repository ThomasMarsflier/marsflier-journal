import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClippingPublicClient,resolveClippings } from "@/lib/clippings/resolve";
import { normalizeClippingRefs } from "@/lib/clippings/model";
import { topicId,topicText } from "@/lib/topics/model";

const FIELDS="id,number,name,title,preface,published_at";
const DETAIL_FIELDS = "id,number,name,title,preface,published_at,clippings";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private,no-store"}});

export async function GET(request:Request) {
  const params=new URL(request.url).searchParams;
  const id=topicId(params.get("id"));
  if (params.has("id")&&!id) return reply({error:"无效的刊号"},400);
  const publicDb=createClippingPublicClient();
  if (!publicDb) return id ? reply({error:"刊号服务尚未配置"},503) : reply({issues:[],configured:false});
  if (id) {
    const {data,error}=await publicDb.from("reader_issues").select(DETAIL_FIELDS).eq("id",id).maybeSingle();
    if (error) return reply({error:"刊号暂时无法读取"},503);
    if (!data) return reply({error:"未找到刊号"},404);
    try { return reply({issue:{...data,clippings:await resolveClippings(publicDb,data.clippings)}}); }
    catch { return reply({error:"原文暂时无法读取"},503); }
  }
  if (params.get("mine") !== "1") return reply({error:"请指定刊号"},400);
  const db=await createClient();
  if (!db) return reply({issues:[],configured:false});
  const {data:{user}}=await db.auth.getUser();
  if (!user) return reply({error:"请先登录"},401);
  const {data,error}=await db.from("reader_issues").select(FIELDS).eq("author_id",user.id).order("published_at",{ascending:false}).limit(100);
  if (error?.code==="PGRST205"||error?.code==="42P01") return reply({issues:[],configured:false});
  if (error) return reply({error:"往期暂时无法读取"},503);
  return reply({issues:data??[],configured:true});
}

export async function POST(request:Request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")??"")) return reply({error:"请提交 JSON"},400);
  let body:Record<string,unknown>;
  try {
    const value:unknown=await request.json();
    if (!value || typeof value!=="object" || Array.isArray(value)) return reply({error:"请求格式错误"},400);
    body=value as Record<string,unknown>;
  } catch { return reply({error:"请求格式错误"},400); }
  const name=topicText(body.name,1,40),title=topicText(body.title,2,100),preface=topicText(body.preface??"",0,500);
  const clippings=normalizeClippingRefs(body.clippings);
  if (!name||!title||preface===null||!clippings?.length) return reply({error:"请检查刊名、标题、卷首语及剪报"},400);
  const db=await createClient();
  const publicDb=createClippingPublicClient();
  if (!db||!publicDb) return reply({error:"刊号服务尚未配置"},503);
  const {data:{user}}=await db.auth.getUser();
  if (!user) return reply({error:"请先登录"},401);
  try {
    if ((await resolveClippings(publicDb,clippings)).length!==clippings.length) return reply({error:"有原文未公开或已撤回，请重新选择"},404);
    const {data,error}=await db.from("reader_issues").insert({author_id:user.id,name,title,preface,clippings}).select("id").single();
    if (error) return reply({error:"刊号暂时无法发布"},503);
    return reply({ok:true,id:data.id});
  } catch { return reply({error:"原文暂时无法读取"},503); }
}
