/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowUpRight,PenLine} from "lucide-react";
import {BrandEmblem} from "@/components/common/BrandEmblem";
import {createClient} from "@/lib/supabase/client";
import {imagePath,validTheme,type Site} from "./model";
import s from "./edition.module.css";

export const covers = {
  press:"/images/lakeside.svg",
  folio:"/images/hero-portrait.jpg",
  night:"/images/hero-obsidian.jpg",
};

export function Nameplate({name,small=false}:{name:string;small?:boolean}){
  return <span className={s.name} data-small={small}>{name}<i>.</i></span>;
}

type Issue=Pick<Site,"slug"|"name"|"cover"|"theme">;

export function EditionStrip(){
  const [issues,setIssues]=useState<Issue[]>([]);
  useEffect(()=>{
    const db=createClient();
    if(!db)return;
    let mounted=true;
    void db.from("member_sites").select("slug,name,cover,theme")
      .eq("published",true).order("slug").limit(15)
      .then(({data})=>{if(mounted&&data)setIssues(data.filter(row=>validTheme(row.theme)) as Issue[])});
    return ()=>{mounted=false};
  },[]);
  return <section className={s.strip} aria-label="读者副刊">
    <div className={s.issue}>
      <Link href="/studio" className={s.launch}>
        <BrandEmblem className={s.mark}/>
        <span><small>SECTION B　/　READER EDITIONS</small><b>读者副刊</b></span>
        <em>把你的作品，排成一份报纸。</em>
        <strong><PenLine size={14}/> 编排我的副刊 <ArrowUpRight size={14}/></strong>
      </Link>
      {issues.length>0&&<div className={s.shelf} data-lenis-prevent>
        {issues.map(site=><Link href={"/u/"+site.slug} key={site.slug}>
          <img src={imagePath(site.cover)||covers[site.theme]} alt="" loading="lazy" referrerPolicy="no-referrer"/>
          <span><small>@{site.slug}</small><b>{site.name} ↗</b></span>
        </Link>)}
      </div>}
    </div>
  </section>;
}
