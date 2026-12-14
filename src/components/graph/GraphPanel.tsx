"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, Minus, Plus, RotateCcw, X, ArrowUpRight } from "lucide-react";
import { extractLinkedSlugs } from "@/lib/wikilinks";
import type { Entry, FavoriteTrack, WeReadShelfBook } from "@/lib/types";
import "./sky.css";

const colors = {随笔:"#ffd38b",闪念:"#fffaf1",影像:"#82d9ff",书影音:"#ffada1",音乐:"#c4a2ff",书架:"#8be1bd",标签:"#ccbdab"};
type Kind = keyof typeof colors;
type Star = {id:string; name:string; kind:Kind; caption:string; open?:()=>void; url?:string; date?:string};
type Point = {x:number;y:number};
function field(canvas:HTMLCanvasElement) {
 const ctx=canvas.getContext("2d");
 if(!ctx)return;
 let seed=703;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const {width:w,height:h}=canvas;
 for(let i=0;i<13800;i++){
  const dust=i<11500,x=rand()*w,y=dust?h*(.87-.76*x/w+(rand()+rand()+rand()-1.5)*.245):rand()*h;
  const r=dust?rand()*.95:rand()**5*1.8+.44;
  ctx.fillStyle=rand()<.24?"#ffdcab":"#dfedff";
  ctx.globalAlpha=dust?.06+rand()*.3:rand()*.78+.12;
  ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  if(r>2){ctx.fillRect(x-6,y-.35,12,.7);ctx.fillRect(x-.35,y-6,.7,12)}
 }
}

export function GraphPanel({entries,tracks,books,onSelectEntry,onTrack}:{
 entries:Entry[];tracks:FavoriteTrack[];books:WeReadShelfBook[];onSelectEntry:(e:Entry)=>void;onTrack:(t:FavoriteTrack)=>void
}){
 const [view,tilt]=useState({x:0,y:0});
 const [full,expand]=useState(false), [filter,choose]=useState<Kind|null>(null);
 const [focus,select]=useState(""),[hover,highlight]=useState("");
 const [zoom,scale]=useState(1),[pan,move]=useState({x:0,y:0});
 const [offset,shift]=useState<Record<string,Point>>({});
 const [size,resize]=useState({w:960,h:520});
 const sky=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null);
 const drag=useRef<{id:string;start:Point;base:Point;moved:boolean}|null>(null);
 const {stars,links}=useMemo(()=>{
   const stars:Star[]=[],tags=new Set<string>(),links:[string,string][]=[];
   const notes=[...entries].sort((a,b)=>b.created_at.localeCompare(a.created_at));
   for(const e of notes){
    const id="e"+e.slug;
    stars.push({id,name:e.title,kind:({essay:"随笔",thought:"闪念",photo:"影像",media:"书影音"} as const)[e.type],caption:e.excerpt,date:e.created_at,open:()=>onSelectEntry(e)});
    for(const tag of e.tags.map(t=>t.trim()).filter(Boolean)){tags.add(tag);links.push([id,"#"+tag])}
    for(const s of extractLinkedSlugs(e,entries))links.push([id,"e"+s]);
   }
   for(const tag of tags) stars.push({id:"#"+tag,name:"#"+tag,kind:"标签",caption:""});
   for(const t of tracks) stars.push({id:"m"+t.id,name:t.title,caption:t.artist,kind:"音乐",date:t.created_at,open:t.audio_url?()=>onTrack(t):undefined,url:t.audio_url?undefined:t.external_url||undefined});
   for(const b of books) stars.push({id:"b"+b.bookId,name:b.title,caption:b.author,kind:"书架",url:b.readerLink});
   return {stars,links};
 },[entries,tracks,books,onSelectEntry,onTrack]);
 useEffect(()=>{
  if(canvas.current)field(canvas.current);
 },[full]);
 useEffect(()=>{
  const el=sky.current!;
  const ob=new ResizeObserver(()=>resize({w:el.clientWidth,h:el.clientHeight}));
  ob.observe(el);
  return ()=>ob.disconnect();
 },[full]);
 useEffect(()=>{
  const old=document.body.style.overflow;
  if(full)document.body.style.overflow="hidden";
  function key(e:KeyboardEvent){if(e.key==="Escape"){if(focus)select("");else expand(false)}}
  window.addEventListener("keydown",key);
  return ()=>{if(full)document.body.style.overflow=old;window.removeEventListener("keydown",key)};
 },[full,focus]);
 const current=stars.find(s=>s.id===focus), active=focus||hover;
 const neighbors=new Set(links.flatMap(([a,b])=>a===active?[b]:b===active?[a]:[]));
 const visible=stars.filter(s=>!filter||s.kind===filter);
 const spots=new Map<string,Point>(), seats:Point[]=[];
 const {w,h}=size;
 const nodes=visible.map((s,i)=>{
   const angle=i*2.39996, radius=Math.sqrt((i+.5)/visible.length);
   const x=w*.445*radius*Math.cos(angle), y=h*.425*radius*Math.sin(angle);
   const depth=1+.14*Math.sin(i*4.73);
   const pos={x:w/2+(x+(offset[s.id]?.x||0))*zoom+pan.x+view.x*(depth-1),y:h/2+(y+(offset[s.id]?.y||0))*zoom+pan.y+view.y*(depth-1)};
   spots.set(s.id,pos);
   const nearby=neighbors.has(s.id),lit=s.id===active;
   const label=(lit||nearby||(!active&&s.kind!=="标签"&&i<(w<600?7:19)))&&pos.x>52&&pos.x<w-52&&pos.y<h-32&&!seats.some(p=>Math.abs(p.x-pos.x)<126&&Math.abs(p.y-pos.y)<42);
   if(label)seats.push(pos);
   return <button key={s.id} data-star={s.id} className="star" aria-label={s.kind+" · "+s.name}
     aria-pressed={focus===s.id} style={{left:pos.x,top:pos.y,color:colors[s.kind],opacity:active&&!lit&&!nearby?.28:1}}
     onMouseEnter={()=>highlight(s.id)} onMouseLeave={()=>highlight("")}
     onClick={e=>{if(e.detail&&drag.current?.moved)return;select(focus===s.id?"":s.id)}}>
     <i style={{transform:"scale("+(lit?1.65:depth)+") rotate(45deg)",borderRadius:s.kind==="标签"?"1px":"100%"}}/>
     {label&&<span>{s.name}</span>}</button>
 });
 function reset(){move({x:0,y:0});scale(1);shift({});select("");highlight("")}
 function magnify(k:number){const next=Math.max(.6,Math.min(3,zoom*k));move({x:pan.x*next/zoom,y:pan.y*next/zoom});scale(next)}
 const content=<section className={"memory-sky"+(full?" expanded":"")} aria-label="记忆星空" data-lenis-prevent={full?true:undefined}>
  <canvas ref={canvas} width={2000} height={1200} aria-hidden/>
  <header><div><small>MARSFLIER　 /　 STAR ATLAS</small><h2>记忆星空</h2></div>
   <nav>{([[Minus,"缩小",()=>magnify(.8)],[Plus,"放大",()=>magnify(1.25)],[RotateCcw,"复位",reset],[full?Minimize2:Maximize2,full?"退出全屏":"全屏",()=>expand(!full)]] as const).map(([Icon,title,fn])=>
    <button key={String(title)} aria-label={String(title)} title={String(title)} onClick={fn}><Icon size={16}/></button>)}</nav>
  </header>
  <div className="sky-field" ref={sky}
   onPointerDown={e=>{
     if(!e.isPrimary)return;
     const target=(e.target as HTMLElement).closest<HTMLElement>("[data-star]");
     const id=target?.dataset.star||"";
     (target||e.currentTarget).setPointerCapture(e.pointerId);
     drag.current={id,start:{x:e.clientX,y:e.clientY},base:id?(offset[id]||{x:0,y:0}):pan,moved:false};
   }}
   onPointerLeave={()=>tilt({x:0,y:0})}
   onPointerMove={e=>{
    if(!e.buttons&&e.pointerType==="mouse"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      const box=e.currentTarget.getBoundingClientRect();
      tilt({x:90*((e.clientX-box.left)/box.width-.5),y:80*((e.clientY-box.top)/box.height-.5)});
    }
    const d=drag.current;if(!d||!e.buttons||!e.isPrimary)return;
    const x=e.clientX-d.start.x,y=e.clientY-d.start.y;
    if(Math.hypot(x,y)<4)return;
    d.moved=true;
    if(d.id)shift(o=>({...o,[d.id]:{x:d.base.x+x/zoom,y:d.base.y+y/zoom}}));
    else move({x:d.base.x+x,y:d.base.y+y});
   }}
   onPointerCancel={()=>{drag.current=null}}
   onClick={e=>{if(e.target===e.currentTarget&&!drag.current?.moved)select("")}}>
   <svg width="100%" height="100%" aria-hidden>{links.map(([a,b],i)=>{
    const p=spots.get(a),q=spots.get(b);if(!p||!q)return null;
    const hot=active===a||active===b;
    return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={hot?"#ffdda3":"#aecff3"} opacity={hot?.88:active?.06:.28} strokeWidth={hot?1.2:.7} strokeDasharray={b.startsWith("#")?"3 4":undefined}/>
   })}</svg>{nodes}
  </div>
  <div className="sky-index">{([null,...Object.keys(colors)] as (Kind|null)[]).map(k=><button key={k||"all"} aria-pressed={filter===k} onClick={()=>{reset();choose(k)}}>{k&&<i style={{background:colors[k]}}/>}{k||"全部"}</button>)}</div>
  <footer>{visible.length} 颗星　 ·　拖动星图或星点，轻点查看</footer>
  {current&&<aside><button aria-label="收起预览" onClick={()=>select("")}><X size={16}/></button>
   <small>{current.kind}　{current.date?.slice(0,10)}</small><h3>{current.name}</h3>
   {current.kind==="标签"?<div>{stars.filter(s=>neighbors.has(s.id)).map(s=><button key={s.id} onClick={()=>select(s.id)}>{s.name} ↗</button>)}</div>:<p>{current.caption}</p>}
   {current.open&&<button onClick={()=>{expand(false);current.open?.()}}>{current.kind==="音乐"?"播放曲目":"打开作品"} <ArrowUpRight size={15}/></button>}
   {current.url&&<a href={current.url} target="_blank" rel="noreferrer">{current.kind==="音乐"?"在 Apple Music 打开":"在微信读书打开"} ↗</a>}
  </aside>}
 </section>;
 return full?createPortal(content,document.body):content;
}
