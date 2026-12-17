import {Suspense,cache} from "react";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {createClippingPublicClient,resolveClippings} from "@/lib/clippings/resolve";
import {createPublicClient} from "@/lib/supabase/server";
import {Portfolio} from "@/components/site/Portfolio";
import {validSlug} from "@/components/site/model";

type Props={params:Promise<{slug:string}>};
const load=cache(async(slug:string)=>{
  if(!validSlug.test(slug)) notFound();
  const db=createPublicClient();
  if(!db) return null;
  const {data:site,error}=await db.from("member_sites")
    .select("user_id,name,slug,bio,cover,theme,picks").eq("slug",slug).eq("published",true).maybeSingle();
  if(error) throw new Error("主页暂时无法读取");
  if(!site) notFound();
  return site;
});
export async function generateMetadata({params}:Props){
  const site=await load((await params).slug);
  return {title:site?site.name+" · Marsflier":"Marsflier",description:site?.bio};
}
async function loadLiveClippings(userId:string) {
  const db=createClippingPublicClient();
  if(!db) return [];
  // The column is optional until the migration is applied.
  const {data,error}=await db.from("member_sites").select("clippings")
    .eq("user_id",userId).eq("published",true).maybeSingle();
  if(error || !data) return [];
  try {
    return await resolveClippings(db,data.clippings);
  } catch {
    return [];
  }
}
async function Published({params}:Props){
  await connection();
  const site=await load((await params).slug);
  const db=createPublicClient();
  if(!db || !site) return <p>尚未连接主页服务。</p>;
  const [{data,error},clippings]=await Promise.all([
    site.picks.length ? db.from("guest_posts")
      .select("id,title,content,category,cover_url,created_at").eq("user_id",site.user_id)
      .in("id",site.picks).order("created_at",{ascending:false}) : {data:[],error:null},
    loadLiveClippings(site.user_id),
  ]);
  if(error) throw new Error("作品暂时无法读取");
  return <Portfolio site={site} works={data??[]} clippings={clippings}/>;
}
export default function Page({params}:Props){
  return <main><Suspense fallback={<p>正在翻开主页…</p>}><Published params={params}/></Suspense></main>;
}
