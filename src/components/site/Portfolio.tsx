/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { MarkdownViewer } from "@/components/common/MarkdownViewer";
import { imagePath,selected,type Site,type Work } from "./model";
import s from "./site.module.css";

export function Portfolio({site,works,preview=false}:{site:Site;works:Work[];preview?:boolean}){
  const list=selected(works,site.picks);
  const photo=imagePath(site.cover) || (site.theme==="night"?"/images/hero-obsidian.jpg":"/images/gallery-banner.jpg");
  return <div className={s.sheet} data-theme-name={site.theme}>
    <div className={s.mast}><b>Marsflier</b><span>个人刊物　/　{site.slug || "未命名"}</span></div>
    <header className={s.hero}>
      <img alt="" src={photo} referrerPolicy="no-referrer"/>
      <div><h1>{site.name || "你的名字"}</h1><p>{site.bio}</p></div>
    </header>
    {list.length>0 && <section>
      <div className={s.mast}><b>精选作品</b><span>INDEX　/　{String(list.length).padStart(2,"0")}</span></div>
      {list.map(w=><details key={w.id} className={s.article}>
        <summary>
          {imagePath(w.cover_url) && <img alt="" src={w.cover_url} loading="lazy" referrerPolicy="no-referrer"/>}
          <span><small>{w.created_at.slice(0,10).replaceAll("-",".")}　/　{w.category}</small>
          <strong>{w.title || w.content.slice(0,36)}</strong></span><i aria-hidden>＋</i>
        </summary>
        <MarkdownViewer content={w.content} dropCap={false}/>
      </details>)}
    </section>}
    <footer className={s.foot}><span>© {site.name}</span>
      {!preview && <Link href={"/studio?theme="+site.theme}>用同款模板创建主页 ↗</Link>}
    </footer>
  </div>;
}
