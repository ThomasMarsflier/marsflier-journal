"use client";
/* eslint-disable @next/next/no-img-element */
import {useRef,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,ArrowLeft,ArrowRight,ArrowUp,Camera,BookOpen,X,Feather} from "lucide-react";
import {MarkdownViewer} from "@/components/common/MarkdownViewer";
import {imagePath,selected,type Site,type Work} from "./model";
import s from "./site.module.css";
import {ClippingSection} from "./ClippingControls";
import type {Clipping} from "@/lib/clippings/model";

import {Nameplate,covers} from "./Edition";
import {BrandEmblem} from "@/components/common/BrandEmblem";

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

export function Portfolio({site,works,preview=false,clippings=[]}:{site:Site;works:Work[];preview?:boolean;clippings?:Clipping[]}){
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
    <nav className={s.nav} aria-label="读者副刊导航">
      <Link href="/" aria-label="返回博客头版"><Nameplate name="Marsflier" small/></Link>
      <span>SECTION B　/　读者副刊</span>
      {lead&&<div>{["首页","归档"].map(label=><button key={label} onClick={()=>go(label)} aria-pressed={tab===label}>{label==="首页"?"本期":"归档"}</button>)}</div>}
    </nav>
    <header className={s.imprint}>
      <div className={s.author}><BrandEmblem className={s.seal}/><span>EX LIBRIS<br/>@{site.slug||"未命名"}</span></div>
      <div className={s.banner}>
        <small>THE READER’S EDITION</small>
        <h1>{site.name||"你的名字"}<i>.</i></h1>
      </div>
      <div className={s.number}><span>{issue||"PERSONAL EDITION"}</span>
        <b>{String(list.length).padStart(2,"0")} 篇作品</b>
      </div>
    </header>
    {site.bio&&<p className={s.byline}>{site.bio}</p>}
    <div className={s.opening} key={site.theme} data-cover-only={!lead}>
      <figure className={s.landscape}>
        <img alt="" src={mainPhoto} referrerPolicy="no-referrer"/>
        <figcaption><span>FIG. 01　/　封面</span><em>{site.name}　·　{issue}</em></figcaption>
      </figure>
      {lead&&<button className={s.story} onClick={()=>open(lead)}>
        <span className={s.slug}><b>B1　/　头版 · {lead.category}</b><time>{date(lead)}</time></span>
        <strong>{title(lead)}</strong>
        <span className={s.abstract}>{excerpt(lead)}</span>
        {imagePath(lead.cover_url)?<img src={lead.cover_url} alt=""/>:<Diagram/>}
        <span className={s.read}><BookOpen size={15}/> 阅读主打 <ArrowUpRight size={16}/></span>
      </button>}
    </div>
    <ClippingSection items={clippings}/>
    {lead&&<>
    {(recent||slide)&&<div className={s.inside}>
      {recent&&<button className={s.letter} onClick={()=>open(recent)}>
        <span className={s.slug}><b>B2　/　近况</b><time>{date(recent)}</time></span>
        <strong>{title(recent)}</strong>
        <span>{excerpt(recent).slice(0,122)}</span>
        <em><Feather size={16}/> {site.name}</em>
      </button>}
      {slide&&<section className={s.roll}>
        <div className={s.head}><Camera size={17}/><h2>胶片</h2><em>Contact sheet</em>
          <div>{index%images.length+1} / {images.length}
          {images.length>1&&<>
            <button aria-label="上一张" onClick={()=>setIndex((index+images.length-1)%images.length)}><ArrowLeft size={16}/></button>
            <button aria-label="下一张" onClick={()=>setIndex((index+1)%images.length)}><ArrowRight size={16}/></button>
          </>}</div>
        </div>
        <div className={s.photos}>
          {images.slice(0,3).map((_,i)=>{
            const w=images[(i+index)%images.length];
            return <button key={w.id} onClick={()=>open(w)}>
              <img src={w.cover_url} alt="" referrerPolicy="no-referrer"/>
              <span>{String((i+index)%images.length+1).padStart(2,"0")}　{title(w)}</span>
            </button>
          })}
        </div>
      </section>}
    </div>}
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
      {current&&<><div className={s.slug}><Nameplate name="Marsflier" small/><small>副刊 · {site.name}　/　{date(current)}</small></div><h2>{title(current)}</h2>
        {imagePath(current.cover_url)&&<img src={current.cover_url} alt=""/>}
        <MarkdownViewer content={current.content} dropCap={false}/></>}
      </article>
    </dialog>
  </div>;
}
