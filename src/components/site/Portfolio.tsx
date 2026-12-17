"use client";
/* eslint-disable @next/next/no-img-element */
import {useRef,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,ArrowLeft,ArrowRight,ArrowUp,Asterisk,Camera,BookOpen,X,Feather} from "lucide-react";
import {MarkdownViewer} from "@/components/common/MarkdownViewer";
import {imagePath,selected,type Site,type Work} from "./model";
import s from "./site.module.css";

export const covers = {
  press: "/images/lakeside.svg",
  folio: "/images/hero-portrait.jpg",
  night: "/images/hero-obsidian.jpg",
};

function Diagram(){
  return <div className={s.diagram} aria-hidden>
    <svg viewBox="0 0 320 200" fill="none" stroke="currentColor" strokeWidth=".8">
      <path d="M0 100H320M160 0V200M40 180L280 20" strokeDasharray="3 4"/>
      {Array.from({length:38},(_,i)=><ellipse key={i} cx={160+28*Math.cos(i*.165)} cy={100+18*Math.sin(i*.165)} rx="90" ry="42" transform={`rotate(${i*4.74-90} 160 100)`}/>)}
      <circle cx="160" cy="100" r="86" strokeDasharray="1 4"/>
    </svg>
  </div>;
}

function title(w:Work){return w.title||w.content.slice(0,36)}
function date(w:Work){return w.created_at.slice(0,10).replaceAll("-",".")}
function excerpt(w:Work){return w.content.replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/[*#_`>]/g,"").trim()}

export function Portfolio({site,works,preview=false}:{site:Site;works:Work[];preview?:boolean}){
  const list=selected(works,site.picks);
  const lead=list.find(w=>w.id===site.picks[0])??list[0];
  const images=list.filter(w=>w!==lead&&imagePath(w.cover_url));
  const recent=list.find(w=>w.category==="随想"&&w!==lead);
  const [index,setIndex]=useState(0);
  const [filter,choose]=useState("");
  const [reading,read]=useState("");
  const [tab,setTab]=useState("首页");
  const current=list.find(w=>w.id===reading);
  const slide=images.length?images[index%images.length]:undefined;
  const tags=Array.from(new Set(list.map(w=>w.category)));
  const active=tags.includes(filter)?filter:"";
  const archive=useRef<HTMLElement>(null);
  const top=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const mainPhoto=imagePath(site.cover)||covers[site.theme];
  function open(w:Work){
    read(w.id);
    dialog.current?.showModal();
    if(dialog.current)dialog.current.scrollTop=0;
  }
  function go(label:string){
    setTab(label);
    const destination=label==="首页"?top.current:archive.current;
    destination?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  const issue=list[0]?.created_at.slice(0,7).replace("-"," / ");
  return <div ref={top} className={s.sheet} data-theme-name={site.theme}>
    <nav className={s.nav}>
      <b><Asterisk/>Marsflier</b>
      {lead&&<div>{["首页","归档"].map(label=><button key={label} onClick={()=>go(label)} aria-pressed={tab===label}>{label}</button>)}</div>}
      <span>@{site.slug||"未命名"}</span>
    </nav>
    <header className={s.hero} key={site.theme}>
      <img alt="" src={mainPhoto} referrerPolicy="no-referrer"/>
      <div className={s.identity}>
        <div className={s.kicker}>FIELD NOTES　{issue&&" /　"+issue}</div>
        <h1>{site.name||"你的名字"}</h1>
        <p>{site.bio}</p>
        {lead&&<button onClick={()=>open(lead)}><BookOpen size={16}/>阅读主打 <ArrowUpRight size={16}/></button>}
      </div>
      {slide&&site.theme==="press"&&<button className={s.postcard} onClick={()=>open(slide)}>
        <img alt="" src={slide.cover_url} referrerPolicy="no-referrer"/>
        <span>{title(slide)}</span>
        <svg aria-hidden viewBox="0 0 100 100">
          <defs><path id="stamp" d="M50 50m-36 0a36 36 0 1 1 72 0a36 36 0 1 1-72 0"/></defs>
          <circle cx="50" cy="50" r="47"/><circle cx="50" cy="50" r="32"/>
          <text><textPath href="#stamp" textLength="224"> MARSFLIER ✳ PHOTO JOURNAL ✳ </textPath></text>
          <path d="M26 58L44 36L56 49L64 39L77 58ZM24 65H76"/><circle cx="54" cy="32" r="4"/>
        </svg>
      </button>}
    </header>
    {lead&&<>
      <div className={s.spread} data-solo={!slide}>
        <section>
          <div className={s.head}><Feather size={17}/><h2>本期主打</h2><em>Editor’s pick</em></div>
          <button className={s.lead} onClick={()=>open(lead)}>
            {imagePath(lead.cover_url)?<img src={lead.cover_url} alt=""/>:<Diagram/>}
            <div><small>{lead.category}　·　{date(lead)}</small>
              <h3>{title(lead)}</h3><p>{excerpt(lead).slice(0,130)}</p>
              <span>阅读全文 <ArrowUpRight size={15}/></span></div>
          </button>
        </section>
        {slide&&<section className={s.album}>
          <div className={s.head}><Camera size={18}/><h2>影像</h2><em>Frames</em>
          {images.length>1&&<div>
          <button aria-label="上一张" onClick={()=>setIndex((index+images.length-1)%images.length)}><ArrowLeft size={16}/></button>
          <button aria-label="下一张" onClick={()=>setIndex((index+1)%images.length)}><ArrowRight size={16}/></button></div>}</div>
          <button className={s.slide} onClick={()=>open(slide)} key={slide.id}>
            <img src={slide.cover_url} alt="" referrerPolicy="no-referrer"/>
            <span>{title(slide)}</span><small>{index%images.length+1} / {images.length}</small>
          </button>
        </section>}
      </div>
      {recent&&<button className={s.note} onClick={()=>open(recent)}><i>“</i><small>近况　/　{date(recent)}</small><span>{excerpt(recent).slice(0,88)}</span><ArrowUpRight size={18}/></button>}
      <section className={s.collection} ref={archive}>
        <div className={s.head}><h2>作品归档</h2><em>Archive</em><small>{list.length} 篇</small></div>
        {tags.length>1&&<div className={s.tags}>{["",...tags].map(t=><button key={t} aria-pressed={active===t} onClick={()=>choose(t)}>{t||"全部"}</button>)}</div>}
        {list.filter(w=>!active||w.category===active).map(w=><button key={w.id} className={s.row} onClick={()=>open(w)}>
          <small>{date(w)}</small><strong>{title(w)}</strong><span>{w.category}</span><ArrowUpRight size={18}/>
        </button>)}
      </section>
    </>}
    <footer className={s.foot}><span>© {site.name}</span>
      {!preview&&<Link href={"/studio?theme="+site.theme}>用同款模板创建主页 ↗</Link>}
      <button onClick={()=>go("首页")} aria-label="回到顶部"><ArrowUp size={18}/></button>
    </footer>
    <dialog className={s.reader} ref={dialog} data-lenis-prevent onClose={()=>read("")} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <article><button aria-label="关闭阅读" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      {current&&<><small>{site.name}　/　{date(current)}</small><h2>{title(current)}</h2>
        {imagePath(current.cover_url)&&<img src={current.cover_url} alt=""/>}
        <MarkdownViewer content={current.content} dropCap={false}/></>}
      </article>
    </dialog>
  </div>;
}
