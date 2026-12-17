/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowUpRight, Asterisk } from "lucide-react";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import { imagePath, selected, type Site, type Work } from "./model";
import s from "./site.module.css";

export const covers = {
  press: "/images/lakeside.svg",
  folio: "/images/hero-portrait.jpg",
  night: "/images/hero-obsidian.jpg",
};

export function Portfolio({site,works,preview=false}:{site:Site;works:Work[];preview?:boolean}){
  const list=selected(works,site.picks);
  const photo=imagePath(site.cover) || covers[site.theme];
  return <div className={s.sheet} data-theme-name={site.theme}>
    <header className={s.hero} key={site.theme}>
      <img alt="" src={photo} referrerPolicy="no-referrer"/>
      <div className={s.mast}><span><Asterisk size={26}/> Marsflier</span>
        <small>@{site.slug || "未命名"}</small>
      </div>
      <div className={s.identity}>
        <h1>{site.name || "你的名字"}</h1>
        <p>{site.bio}</p>
      </div>
    </header>
    {list.length>0 && <section className={s.collection}>
      <div className={s.heading}><h2>精选作品</h2><span>Selected works</span><small>({String(list.length).padStart(2,"0")})</small></div>
      {list.map(w=><details key={w.id} className={s.article}>
        <summary>
          {imagePath(w.cover_url) ? <img alt="" src={w.cover_url} loading="lazy" referrerPolicy="no-referrer"/> :
            <div className={s.diagram} aria-hidden><svg viewBox="0 0 100 70" fill="none" stroke="currentColor" strokeWidth=".68">
              {Array.from({length:16},(_,i)=><ellipse key={i} cx="50" cy="35" rx="34" ry="14" transform={`rotate(${i*10-40} 50 35)`}/>)}
            </svg></div>}
          <span><small>{w.category}　·　{w.created_at.slice(0,10).replaceAll("-",".")}</small>
          <strong>{w.title || w.content.slice(0,36)}</strong></span><i aria-hidden><ArrowUpRight size={19}/></i>
        </summary>
        <MarkdownViewer content={w.content} dropCap={false}/>
      </details>)}
    </section>}
    <footer className={s.foot}><span>© {site.name}</span>
      {!preview && <Link href={"/studio?theme="+site.theme}>用同款模板创建主页 ↗</Link>}
    </footer>
  </div>;
}
