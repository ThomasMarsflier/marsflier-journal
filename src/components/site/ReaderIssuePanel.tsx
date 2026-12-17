"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {clippingRefs} from "./ClippingControls";
import type {Clipping} from "@/lib/clippings/model";
import s from "../topics/topics.module.css";

type Row={id:string;title:string;number:number;published_at:string};
export function ReaderIssuePanel({name,clippings,disabled=false}:{name:string;clippings:Clipping[];disabled?:boolean}){
  const [rows,setRows]=useState<Row[]>([]);
  const [status,setStatus]=useState("");
  const [pending,setPending]=useState(false);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    void fetch("/api/reader-issues?mine=1",{cache:"no-store",signal:abort.signal}).then(async r=>{const d=await r.json();if(r.ok&&Array.isArray(d.issues))setRows(d.issues);}).catch(()=>{});
    return ()=>abort.abort();
  },[reload]);
  async function publish(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(disabled||pending)return;
    const form=e.currentTarget;const fd=new FormData(form);setPending(true);setStatus("");
    try{
      const r=await fetch("/api/reader-issues",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title:fd.get("title"),preface:fd.get("preface"),name,clippings:clippingRefs(clippings)})});
      const d=await r.json().catch(()=>null);
      if(!r.ok||!d?.id)throw new Error(d?.error||"没能发刊，请再试一次。");
      setStatus("新一期已独立发布，旧刊没有被覆盖。");form.reset();setReload(x=>x+1);
    }catch(e){setStatus(e instanceof Error?e.message:"没能发刊，请再试一次。");}
    finally{setPending(false);}
  }
  return <details className={s.formBox}><summary>另发一期 · 往期存档</summary>
    <p>把当前剪报和一段编者按发成独立一期，不更新你的公开主页。</p>
    <form onSubmit={publish} className={s.form}>
      <label>本期刊名<input name="title" required minLength={2} maxLength={100}/></label>
      <label>编者按<textarea name="preface" rows={3} maxLength={500}/></label>
      <button className={s.primary} type="submit" disabled={pending||disabled||!name.trim()||!clippings.length}>{pending?"正在发刊…":"公开发布这期副刊"}</button>
    </form>
    <p role="status">{status}</p>
    {!!rows.length&&<ol className={s.history}>{rows.map(row=><li key={row.id}><small>{row.published_at.slice(0,10)}</small><Link href={"/editions?id="+row.id}>第 {row.number} 期 · {row.title} ↗</Link></li>)}</ol>}
  </details>
}
