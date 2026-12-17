"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ReaderPassDrawer} from "@/components/common/ReaderPassDrawer";
import {useReaderAuth} from "@/components/providers/ReaderAuthProvider";
import {createClient} from "@/lib/supabase/client";
import {Monitor, Smartphone, PenLine, X, Check} from "lucide-react";
import {covers} from "./Edition";
import {Portfolio} from "./Portfolio";
import {ReaderIssuePanel} from "./ReaderIssuePanel";
import {ClippingEditor,clipKey,clippingRefs,clipsRequest} from "./ClippingControls";
import type {Clipping} from "@/lib/clippings/model";
import {styles,validTheme,validSlug,type Site,type Theme,type Work} from "./model";
import s from "./site.module.css";

export const demo:Site={name:"林知夏",slug:"zhixia",bio:"在湖边学数学，偶尔拍照。这里收藏一些尚未想完的问题。",theme:"press",cover:"",picks:["one","two","three","four","five","six"]};
export const examples:Work[]=[
  {id:"one",title:"同一个变换，不同的坐标",category:"笔记",created_at:"2026-12-16",content:"同一支箭头，在两张坐标纸上留下了不同的数字。第一次理解换基，是在我把那两张纸叠起来的晚上。\n\n我把第一张纸上的横轴拉长一倍。原来要走四格的地方，现在只要走两格。向量没动，是我手里的尺变了。\n\n再看矩阵也一样。第 **j** 列记录的是第 **j** 个基向量经过变换后的坐标。换了尺，输入和输出的记录方式都要跟着换。",cover_url:""},
  {id:"two",title:"雨天的窗边",category:"摄影",created_at:"2026-12-15",content:"等雨停的二十分钟，咖啡从冒着热气到映出整扇窗。",cover_url:"/images/hero-portrait.jpg"},
  {id:"three",title:"湖边散步",category:"随想",created_at:"2026-12-14",content:"今天绕湖走了一圈。图书馆的灯亮起来时，湖面上又多了一座图书馆。",cover_url:""},
  {id:"four",title:"蓝调时刻",category:"摄影",created_at:"2026-12-10",content:"天快黑的时候，远山和窗框之间只剩一条蓝线。",cover_url:"/images/hero-obsidian.jpg"},
  {id:"five",title:"关于无穷的一页旁注",category:"笔记",created_at:"2026-12-03",content:"把一个数列的前一百项全部擦去，极限会变吗？这让我重新读了一遍定义里的「存在一个 N」。",cover_url:""},
  {id:"six",title:"走廊尽头的光",category:"摄影",created_at:"2026-11-28",content:"把镜头放低，地上的倒影成了第二条走廊。",cover_url:"/images/gallery-banner.jpg"}
];

export default function Studio(){
  const {user,loading}=useReaderAuth();
  const params=useSearchParams();
  const template=params.get("theme");
  const openClippings=params.get("edit")==="clippings";
  const theme=validTheme(template)?template:undefined;
  if(loading) return <p>正在打开工作室…</p>;
  return <Editor key={user?.id??"demo"} id={user?.id} theme={theme} openClippings={openClippings}/>;
}

const demoClips:Clipping[]=[
  {kind:"entry",id:"sample-1",title:"AI 时代，为什么还要学证明？",author:"Marsflier · 示例",excerpt:"答案越来越容易得到，但看懂一个结论何时不成立，仍然是人的功课。",href:"/entry/sample-proof",note:"这一则从学数学的理由谈起。"},
  {kind:"guest",id:"sample-2",title:"我开始让 AI 先写一个反例",author:"林知夏 · 示例",excerpt:"",href:"/community/post/sample",note:"把这一则放在正反两篇之间，问一个更具体的问题。"}
];
function Editor({id,theme,openClippings}:{id?:string;theme?:Theme;openClippings:boolean}){
  const [site,setSite]=useState<Site>({...demo,theme:theme??"press"});
  const [works,setWorks]=useState(examples);
  const [live,setLive]=useState("");
  const [ready,setReady]=useState(!id);
  const [busy,setBusy]=useState(false);
  const [login,setLogin]=useState(false);
  const [message,setMessage]=useState("");
  const [failed,setFailed]=useState(false);
  const [phone,setPhone]=useState(false);
  const [wide,setWide]=useState(!openClippings);
  const [clippings,setClippings]=useState<Clipping[]>([]);
  const [clipsReady,setClipsReady]=useState(!id);
  const [clipDirty,setClipDirty]=useState(false);
  const [clipBusy,setClipBusy]=useState(false);
  const [clipProblem,setClipProblem]=useState("");
  const [clipStatus,setClipStatus]=useState("");
  useEffect(()=>{
    if(!id)return;
    const abort=new AbortController();
    clipsRequest("GET",undefined,abort.signal).then(items=>{
      if(!abort.signal.aborted){setClippings(items);setClipsReady(true)}
    }).catch(()=>{
      if(!abort.signal.aborted){setClipProblem("无法读取剪报草稿；现有公开剪报不会被覆盖。刷新可重试。");setClipsReady(true)}
    });
    return ()=>abort.abort();
  },[id]);
  useEffect(()=>{
    if(!openClippings||!ready||!clipsReady)return;
    document.getElementById("clippings")?.scrollIntoView({block:"nearest"});
  },[openClippings,ready,clipsReady]);
  function editClippings(items:Clipping[]){
    setClippings(items);setClipDirty(true);setClipStatus("");
  }
  async function saveClippings(){
    if(!id||clipBusy||!clipDirty||clipProblem)return;
    setClipBusy(true);
    try{
      const items=await clipsRequest("PUT",{items:clippingRefs(clippings)});
      setClippings(items);setClipDirty(false);setClipStatus("剪报已保存为私密草稿。");
    }catch(e){setClipStatus(e instanceof Error?e.message:"剪报保存失败，请重试。")}
    finally{setClipBusy(false)}
  }
  useEffect(()=>{
    function escape(e:KeyboardEvent){if(e.key==="Escape"&&!document.querySelector("dialog[open]"))setWide(true)}
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[]);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!id) return;
    let ignore=false;
    async function init(){
      const db=createClient();
      if(!db) throw Error();
      const [current,profile,posts]=await Promise.all([
        db.from("member_sites").select("slug,name,bio,cover,theme,picks,published").eq("user_id",id).maybeSingle(),
        db.from("guest_profiles").select("handle,display_name,bio,banner_url").eq("user_id",id).maybeSingle(),
        db.from("guest_posts").select("id,title,category,content,created_at,cover_url").eq("user_id",id).order("created_at",{ascending:false}).limit(60)
      ]);
      if(ignore) return;
      if(current.error||posts.error||profile.error) throw Error();
      const old=current.data;
      const rows=posts.data??[];
      if(old?.picks.length){
        const missing=old.picks.filter((key:string)=>!rows.some(w=>w.id===key));
        if(missing.length){
          const more=await db.from("guest_posts").select("id,title,category,content,created_at,cover_url").eq("user_id",id).in("id",missing).order("created_at",{ascending:false});
          if(more.error) throw Error();
          rows.push(...more.data);
        }
      }
      if(ignore) return;
      const p=profile.data;
      setSite({slug:old?.slug??p?.handle??"",name:old?.name??p?.display_name??"",bio:old?.bio??p?.bio??"",
        cover:old?.cover??(p?.banner_url?.startsWith("/")?p.banner_url:""),theme:theme??old?.theme??"press",
        picks:((old?.picks??[]) as string[]).filter(key=>rows.some(w=>w.id===key))});
      setWorks(rows);
      setLive(old?.published?old.slug:"");
      setReady(true);
    }
    init().catch(()=>{if(!ignore)setFailed(true)});
    return ()=>{ignore=true};
  },[id,theme,attempt]);
  function edit(change:Partial<Site>){
    setSite({...site,...change});
    setMessage("");
  }
  async function publish(hide=false){
    const db=createClient();
    if(!db||!id||busy||clipBusy||(!hide&&!clipsReady))return;
    if(hide && !window.confirm("暂停公开主页？原有广场作品仍会公开。"))return;
    setBusy(true);
    try{
      let publishedClips:Clipping[]|undefined;
      if(!hide&&!clipProblem){
        publishedClips=await clipsRequest("PUT",{items:clippingRefs(clippings)});
        setClippings(publishedClips);setClipDirty(false);
      }
      const result=hide?await db.from("member_sites").update({published:false}).eq("user_id",id).select("slug").single()
        :await db.from("member_sites").upsert({...site,name:site.name.trim(),user_id:id,published:true,...(publishedClips===undefined?{}:{clippings:clippingRefs(publishedClips)})},{onConflict:"user_id"}).select("slug").single();
      if(result.error){
        setMessage(result.error.code==="23505"?"这个地址已有人使用，请换一个。":"未能保存，请检查连接后重试。");
        return;
      }
      setLive(hide?"":result.data.slug);
      setMessage(hide?"主页已停止公开。":"已发布，可以复制链接分享了。");
    }catch(e){setMessage(e instanceof Error?e.message:"网络异常，请重试。")}finally{setBusy(false)}
  }
  async function upload(file:File){
    if(file.size>4*1024*1024){setMessage("请选择 4 MB 以内的图片。");return}
    const data=new FormData();
    data.append("file",file);
    data.append("kind","banner");
    setBusy(true);
    try{
      const response=await fetch("/api/community/upload",{method:"POST",body:data});
      const body=await response.json();
      if(!response.ok||!body.url)throw Error();
      edit({cover:body.url});
    }catch{setMessage("图片上传失败，请换一张图片重试。")}finally{setBusy(false)}
  }
  if(!ready)return <div className={s.status}>{failed?<>暂时无法读取主页。<button onClick={()=>{setFailed(false);retry(attempt+1)}}>重新加载</button></>:"加载个人资料中…"}</div>;
  return <main className={s.studio} data-wide={wide}>
    <header className={s.bar}>
      <Link href="/">← 返回头版</Link>
      <span>读者副刊　/　排版室</span>
      <div className={s.switcher}>
        <button aria-label="桌面预览" title="桌面预览" aria-pressed={!phone} onClick={()=>setPhone(false)}><Monitor size={18}/></button>
        <button aria-label="手机预览" title="手机预览" aria-pressed={phone} onClick={()=>setPhone(true)}><Smartphone size={17}/></button>
      </div>
      <button className={s.expand} onClick={()=>setWide(!wide)}>{wide?<PenLine size={16}/>:<X size={16}/>}{wide?"编辑副刊":"收起编辑"}</button>
    </header>
    <aside className={s.tools} data-lenis-prevent>
      <h1>编排副刊</h1>
      <p>{id?"选择版式和作品，预览会同步更新。":"自由试排示例内容，登录后创建自己的主页。"}</p>
      <fieldset disabled={busy||clipBusy}>
        <legend>选择风格</legend>
        <div className={s.choices}>
          {(Object.keys(styles) as Theme[]).map(t=><button key={t} aria-pressed={site.theme===t} onClick={()=>edit({theme:t})}>
            <span data-swatch={t} style={{backgroundImage:"url("+covers[t]+")"}}>{site.theme===t&&<Check size={16}/>}</span>{styles[t]}</button>)}
        </div>
        <label>署名<input maxLength={40} value={site.name} onChange={e=>edit({name:e.target.value})}/></label>
        <label>个人简介<small>{site.bio.length} / 180</small><textarea rows={3} maxLength={180} value={site.bio} onChange={e=>edit({bio:e.target.value})}/></label>
        {id&&<>
          <label>主页地址 · /u/<input placeholder="3–24 位小写字母、数字或下划线" readOnly={!!live} value={site.slug} maxLength={24} onChange={e=>edit({slug:e.target.value.toLowerCase()})}/></label>
          {!validSlug.test(site.slug)&&<p>请输入 3–24 位小写字母、数字或下划线。</p>}
          <label>上传公开封面<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=""}}/></label>
          {site.cover&&<button onClick={()=>edit({cover:""})}>恢复默认封面</button>}
        </>}
        {site.picks.length>0&&<label>头版文章<select value={site.picks[0]} onChange={e=>edit({picks:[e.target.value,...site.picks.filter(k=>k!==e.target.value)]})}>
          {works.filter(w=>site.picks.includes(w.id)).map(w=><option key={w.id} value={w.id}>{w.title||w.content.slice(0,25)}</option>)}
        </select></label>}
        <p>精选作品　{site.picks.length} / 12</p>
        {works.length===0?<p>在访客广场发帖后即可选入，暂时也可以只发布名片。</p>:<div className={s.pick}>
          {works.map(w=><label key={w.id}><input type="checkbox" checked={site.picks.includes(w.id)} disabled={site.picks.length>=12&&!site.picks.includes(w.id)} onChange={e=>edit({picks:e.target.checked?[...site.picks,w.id]:site.picks.filter(k=>k!==w.id)})}/>{w.title||w.content.slice(0,25)}</label>)}
        </div>}
        {clipsReady?<ClippingEditor items={clippings} onChange={editClippings} onSave={()=>void saveClippings()}
          saving={clipBusy} dirty={clipDirty} problem={clipProblem} demo={!id}
          onExample={()=>{const next=demoClips.find(x=>!clippings.some(y=>clipKey(x)===clipKey(y)));if(next)editClippings([...clippings,next])}}/>:
          <p>正在打开剪报草稿…</p>}
        {clipStatus&&<p role="status">{clipStatus}</p>}
        {id&&clipsReady&&<ReaderIssuePanel name={site.name} clippings={clippings} disabled={busy||clipBusy||!!clipProblem}/>}
        {id?<><p>展示最近 60 篇广场作品和已选作品。取消勾选仅影响主页。</p>
          <button className={s.action} disabled={!validSlug.test(site.slug)||!site.name.trim()||!clipsReady} onClick={()=>publish()}>{busy?"处理中…":live?"更新公开主页":"公开发布主页"}</button>
          {live&&<div className={s.actions}><Link target="_blank" href={"/u/"+live}>查看主页 ↗</Link>
            <button onClick={async()=>{const url=location.origin+"/u/"+live;try{await navigator.clipboard.writeText(url);setMessage("链接已复制")}catch{setMessage(url)}}}>复制链接</button>
            <button onClick={()=>publish(true)}>取消发布</button></div>}
        </>:<button className={s.action} onClick={()=>{if(!createClient()){setMessage("本地预览未连接账号服务。");return}window.history.replaceState(null,"","/studio?theme="+site.theme);setLogin(true)}}>登录并使用此模板</button>}
      </fieldset>
      <p role="status">{message}</p>
    </aside>
    <div className={s.preview} data-lenis-prevent data-phone={phone}><div className={s.frame}><Portfolio site={site} works={works} clippings={clippings} preview/></div></div>
    <ReaderPassDrawer open={login&&!id} entries={[]} onClose={()=>setLogin(false)} onSelectEntry={()=>{}}/>
  </main>
}
