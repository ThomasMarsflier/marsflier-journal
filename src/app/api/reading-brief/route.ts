import {connection,NextResponse} from "next/server";
import {createClippingPublicClient} from "@/lib/clippings/resolve";
import {previewLine} from "@/lib/reading-brief";

const send=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
  // Do not snapshot public questions at build time; withdrawals must disappear.
  await connection();
  const db=createClippingPublicClient();
  if(!db)return send({questions:[]});
  const {data,error}=await db.from("topic_questions")
    .select("id,title,body,created_at,section")
    .eq("state","public").order("created_at",{ascending:false}).order("id",{ascending:false}).limit(48);
  if(error)return send({error:"暂时无法读取公开问答。"},503);
  return send({questions:(data??[]).map(({body,...q})=>({...q,excerpt:previewLine(body,150)}))});
}
