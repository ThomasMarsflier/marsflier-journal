"use client";
import {useState} from "react";
import type {Entry} from "@/lib/types";
import {ChevronLeft,ChevronRight} from "lucide-react";
export function Edition({entries,open}:{entries:Entry[];open:(e:Entry)=>void}){
 const [page,turn]=useState(0);
 const issues=[...new Set(entries.filter(e=>e.type==="essay").map(e=>e.created_at.slice(0,7)))].sort().reverse();
 const month=issues[page]||issues[0];
 const items=entries.filter(e=>e.created_at.startsWith(month));
 const essay=items.find(e=>e.type==="essay"&&e.is_pinned)||items.find(e=>e.type==="essay");
 const image=items.find(e=>e.type==="photo");
 const thought=items.find(e=>e.type==="thought");
 if(!essay)return null;
 const cover=image||essay;
 return <section className="edition" aria-label="每月选刊">
   <div><div className="flex items-center gap-3 font-mono text-[11px] tracking-widest text-muted">
    VOL. {String(issues.length-page).padStart(2,"0")}　/　{month.replace("-"," · ")}
    {issues.length>1&&<><button aria-label="上一期" disabled={page>=issues.length-1} onClick={()=>turn(page+1)}><ChevronLeft size={17}/></button><button aria-label="下一期" disabled={!page} onClick={()=>turn(page-1)}><ChevronRight size={17}/></button></>}
    </div>
    <button className="text-left" onClick={()=>open(essay)}><h2>{essay.title}</h2><p>{essay.excerpt}</p><span>阅读全文　↗</span></button>
   </div>
   {cover.cover_url&&<button className="plate" onClick={()=>open(cover)} aria-label={cover.title}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={cover.cover_url} alt={cover.title}/>
    <small>{image?.location || cover.title}　 /　{cover.created_at.slice(0,10)}</small>
   </button>}
   {thought&&<button className="marginal" onClick={()=>open(thought)}>{thought.excerpt||thought.title}</button>}
 </section>
}
