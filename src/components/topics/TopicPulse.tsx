"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {emptySignals,sections,sectionName,type Section,type Signals} from "@/lib/topics/community";
import {DEMO_ID} from "./model";
import s from "./topics.module.css";

const storage="marsflier:forum-sections-preview";
const demoSignals:Signals={subscriptions:[],hot:[{id:DEMO_ID,title:"大学第一年，线代听不懂怎么办？",section:"study",responders:3,last_activity:"2026-12-17"}],updates:[],contribution:{answers:3,helpful:1,selected:2}};
type Props={sample:boolean;userId?:string;section:Section|"all";onSection:(v:Section|"all")=>void;onQuestion?:(id:string)=>void};
export function TopicPulse({sample,userId,section,onSection,onQuestion}:Props){
  const [data,setData]=useState<Signals|null>(null);
  const [owner,setOwner]=useState("");
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const session=sample?"preview":userId??"guest";
  useEffect(()=>{
    const ctrl=new AbortController();
    if(sample){
      const t=window.setTimeout(()=>{let subscriptions:Section[]=[];try{subscriptions=JSON.parse(localStorage.getItem(storage)||"[]")}catch{}
        subscriptions=Array.isArray(subscriptions)?subscriptions.filter(x=>sections.some(s=>s.id===x)):[];
        setData({...demoSignals,subscriptions,updates:subscriptions.includes("study")?[{kind:"section",id:DEMO_ID,title:demoSignals.hot[0].title,section:"study",changed_at:"2026-12-17",unread:localStorage.getItem(storage+"-read")!=="1"}]:[]});setOwner(session);},0);
      return ()=>window.clearTimeout(t);
    }
    void fetch("/api/topic-community",{signal:ctrl.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw Error("动态暂时无法读取。");return r.json() as Promise<Signals>;
    }).then(d=>{setData(d);setOwner(session);setNote("");}).catch(e=>{if(e.name!=="AbortError")setNote(e.message);});
    return ()=>ctrl.abort();
  },[sample,session,version]);
  const state=(owner===session?data:null)??emptySignals;
  const unread=state.updates.filter(x=>x.unread).length;
  const active=sections.find(x=>x.id===section);
  const signed=sample||!!userId;
  async function send(action:{action:"subscription";section:Section;enabled:boolean}|{action:"read"}){
    if(busy)return;setBusy(true);setNote("");
    try{
      if(sample){
        if(action.action==="read")localStorage.setItem(storage+"-read","1");
        else{const next=action.enabled?[...new Set([...state.subscriptions,action.section])]:state.subscriptions.filter(x=>x!==action.section);localStorage.setItem(storage,JSON.stringify(next));if(action.enabled&&action.section==="study")localStorage.removeItem(storage+"-read");}
      }else{
        const r=await fetch("/api/topic-community",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(action)});
        if(!r.ok)throw Error((await r.json().catch(()=>null))?.error||"操作暂时失败。");
      }
      setVersion(v=>v+1);
    }catch(e){setNote(e instanceof Error?e.message:"操作暂时失败。")}finally{setBusy(false);}
  }
  function link(id:string,title:string){
    return sample?<button type="button" onClick={()=>onQuestion?.(id)}>{title}</button>:<Link href={"/topics?id="+id}>{title}</Link>;
  }
  return <section className={s.pulse} aria-label="栏目、动态和热议">
    <div className={s.rule}>SECTIONS <span>分栏阅读</span></div>
    <div className={s.actions}><button type="button" aria-pressed={section==="all"} onClick={()=>onSection("all")}>全部</button>
      {sections.map(x=><button type="button" key={x.id} aria-pressed={section===x.id} onClick={()=>onSection(x.id)}>{x.name}</button>)}
    </div>
    {active&&<><p>{active.rule}</p><div className={s.actions}>{signed?
      <button type="button" disabled={busy} aria-pressed={state.subscriptions.includes(active.id)} onClick={()=>void send({action:"subscription",section:active.id,enabled:!state.subscriptions.includes(active.id)})}>{state.subscriptions.includes(active.id)?"已订阅 · 取消":"订阅 "+active.name}</button>:<Link href="/login">登录后订阅此栏目</Link>}</div></>}
    <div className={s.rule}>HOT THIS WEEK <span>一周热议</span></div>
    {state.hot.length?<ol className={s.history}>{state.hot.map((x,i)=><li key={x.id}><small>{String(i+1).padStart(2,"0")} · {sectionName(x.section)} · {x.responders} 人参与回答</small>{link(x.id,x.title)}</li>)}</ol>:<p>还没有足够的讨论。这里只按近七天参与回答的人数排，不按浏览量。</p>}
    {signed&&<><div className={s.rule}>READER DESK <span>我的更新{unread>0?" · "+unread:""}</span></div>
      <p>{state.subscriptions.length?"已订阅："+state.subscriptions.map(sectionName).join("、"):"暂未订阅栏目。"}只在站内显示，不发邮件。</p>
      <div className={s.actions}><button type="button" disabled={busy||!unread} onClick={()=>void send({action:"read"})}>全部标为已读</button></div>
      {state.updates.length?<ol className={s.history}>{state.updates.map(u=><li key={u.kind+":"+u.id}><small>{u.unread?"未读 · ":""}{u.kind==="answer"?"关注的议题有新答":sectionName(u.section)+"有新议题"}</small>{link(u.id,u.title)}</li>)}</ol>:<p>暂无更新。</p>}
      {state.contribution&&<dl className={s.stats}>
        <div><dt>公开回答</dt><dd>{state.contribution.answers}</dd></div><div><dt>被标有用</dt><dd>{state.contribution.helpful}</dd></div><div><dt>入选刊期</dt><dd>{state.contribution.selected}</dd></div>
      </dl>}
    </>}
    {note&&<p role="status">{note}</p>}
  </section>;
}
