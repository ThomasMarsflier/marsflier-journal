"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,Search} from "lucide-react";
import {discover,matchesTopic} from "@/lib/discovery";
import {printDeck} from "@/lib/print-deck";
import {isPublicEntry} from "@/lib/entry-access";
import {resolveEntryCollection} from "@/lib/collections";
import {sectionName} from "@/lib/topics/community";
import {briefMatches,previewLine,type BriefQuestion} from "@/lib/reading-brief";
import type {Entry} from "@/lib/types";
import {Density,type Mode} from "./Discovery";
import s from "./reading-brief.module.css";

const scopes=["全部","文章","问答"] as const;
const articleSections:Record<string,string>={essay:"随笔",figures:"人物",study:"学习",tech:"技术"};
type Props={entries:Entry[]; initialTopic?:string; select:(m:Mode)=>void; onSelectEntry?:(entry:Entry)=>void; onOpenSearch:()=>void};
type Row={key:string;title:string;excerpt:string;date:string;section:string;tags:string[]}
  & ({kind:"文章";entry:Entry}|{kind:"问答";id:string});

function dateLabel(date:string){return date.slice(0,10).replaceAll("-",".")}
export function ReadingBrief({entries,initialTopic="",select,onSelectEntry,onOpenSearch}:Props){
  const [state,setState]=useState<{status:"loading"|"ready"|"error";questions:BriefQuestion[]}>({status:"loading",questions:[]});
  const [attempt,retry]=useState(0);
  const [scope,setScope]=useState<typeof scopes[number]>("全部");
  const [topic,setTopic]=useState(initialTopic);
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(14);
  useEffect(()=>{
    let current=true;
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),6000);
    fetch("/api/reading-brief",{credentials:"omit",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw new Error("读取失败");return r.json() as Promise<{questions:BriefQuestion[]}>})
      .then(data=>{if(current)setState({status:"ready",questions:data.questions})})
      .catch(()=>{if(current)setState({status:"error",questions:[]})})
      .finally(()=>window.clearTimeout(timer));
    return ()=>{current=false;window.clearTimeout(timer);controller.abort()};
  },[attempt]);
  const articles=useMemo(()=>discover(entries.filter(e=>e.type==="essay")),[entries]);
  const rows=useMemo(()=>{
    const a:Row[]=scope==="问答"?[]:articles.rows
      .filter(r=>matchesTopic(r,topic))
      .map(({entry,topics})=>({
        key:"a:"+entry.id,kind:"文章",entry,title:entry.title,excerpt:previewLine(printDeck(entry)[0]||entry.excerpt,165),
        date:entry.created_at,section:articleSections[resolveEntryCollection(entry)]??"文章",
        tags:[...topics,...entry.tags]
      }));
    const q:Row[]=scope==="文章"?[]:state.questions
      .map<Row>(item=>({
        key:"q:"+item.id,kind:"问答",id:item.id,title:item.title,excerpt:item.excerpt,date:item.created_at,
        section:sectionName(item.section),tags:[sectionName(item.section)]
      }))
      .filter(item=>!topic||briefMatches(topic,item.title,item.excerpt,...item.tags));
    return [...a,...q].filter(row=>briefMatches(query,row.title,row.excerpt,row.section,...row.tags))
      .sort((l,r)=>r.date.localeCompare(l.date)||l.key.localeCompare(r.key));
  },[articles,query,scope,state.questions,topic]);
  const filters=topic&&!articles.topics.includes(topic)?[topic,...articles.topics]:articles.topics;
  const isLoading=scope!=="文章"&&state.status==="loading";
  const showError=scope!=="文章"&&state.status==="error";

  return <section className={s.brief} aria-label="速览版">
    <header className={s.header}>
      <div>
        <div className={s.kicker}>MARSFLIER / READING DESK</div>
        <h1>速览</h1>
        <p>按标题找内容。文章和问答，同一张目录。</p>
      </div>
      <Density mode="速览" select={select}/>
    </header>
    <div className={s.body}>
      <div className={s.main}>
        <div id="journal-topics" className={s.controls}>
          <div className={s.tabs} role="group" aria-label="内容类型">{scopes.map(item=><button type="button" key={item} aria-pressed={scope===item} onClick={()=>{setScope(item);setLimit(14);if(item==="问答")setTopic("")}}>{item}</button>)}</div>
          <label className={s.search}><Search size={17} aria-hidden="true"/><input type="search" aria-label="筛选速览文章和问答" placeholder="筛选标题或摘要" maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setLimit(14)}}/></label>
        </div>
        {topic&&<div className={s.activeTopic}>正在看：{topic} <button onClick={()=>{setTopic("");setLimit(14)}}>清除主题</button></div>}
        <p className={s.status} role="status">{rows.length} 条{isLoading?" · 正在读取问答":""}</p>
        {showError&&<p className={s.notice}>问答暂时无法读取。<button onClick={()=>{setState({status:"loading",questions:[]});retry(n=>n+1)}}>重试</button></p>}
        {!rows.length&&!isLoading&&!showError&&<div className={s.notice}>{query.trim()||topic?"换个关键词或主题试试。":scope==="问答"?"目前还没有公开问答。":"这里还没有可浏览的内容。"}{scope==="问答"&&<Link href="/topics">前往每周议题 ↗</Link>}</div>}
        <ol className={s.list}>
          {rows.slice(0,limit).map(row=><li key={row.key} className={s.row}>
            <span className={s.kind} data-kind={row.kind}>{row.kind}</span>
            <div className={s.copy}>
              <h3>{row.kind==="文章"
                ?<button type="button" onClick={()=>onSelectEntry?.(row.entry)}>{row.title}<ArrowUpRight aria-hidden="true" size={15}/></button>
                :<Link href={`/topics?id=${encodeURIComponent(row.id)}`}>{row.title}<ArrowUpRight aria-hidden="true" size={15}/></Link>}</h3>
              {row.excerpt&&row.excerpt!==row.title&&<p>{row.excerpt}</p>}
              <div className={s.meta}><span>{row.section}</span><time dateTime={row.date.slice(0,10)}>{dateLabel(row.date)}</time>
                {row.kind==="文章"&&!isPublicEntry(row.entry)&&<span>全文需登录</span>}</div>
            </div>
          </li>)}
        </ol>
        {limit<rows.length&&<button className={s.more} onClick={()=>setLimit(n=>n+14)}>再看 {Math.min(14,rows.length-limit)} 条 ↓</button>}
      </div>
      <aside className={s.rail} aria-label="速览索引">
        <h3>主题索引</h3>
        <div className={s.chips}>{["",...filters].map(label=><button key={label} aria-pressed={label===topic} onClick={()=>{setTopic(label);setLimit(14);if(scope==="问答")setScope("全部")}}>{label||"所有主题"}</button>)}</div>
        <div className={s.shortcuts}><button onClick={onOpenSearch}>搜索全站 <ArrowUpRight size={14}/></button><Link href="/topics">进入每周议题 <ArrowUpRight size={14}/></Link><button onClick={()=>select("报刊")}>切回原报刊 <ArrowUpRight size={14}/></button></div>
      </aside>
    </div>
  </section>;
}
