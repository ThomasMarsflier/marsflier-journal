import Link from "next/link";
import {Suspense} from "react";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {ClippingSection} from "@/components/site/ClippingControls";
import {isClippingId} from "@/lib/clippings/model";
import {readReaderIssue} from "@/lib/topics/reader-issues";
import s from "@/components/topics/topics.module.css";

type Props={searchParams:Promise<{id?:string}>};
async function EditionDetail({searchParams}:Props){
  await connection();
  const {id}=await searchParams;
  if(!isClippingId(id))notFound();
  const issue=await readReaderIssue(id);
  if(!issue)notFound();
  return <main className={s.page}><header className={s.mast}>
    <div className={s.kicker}><span>MARSFLIER / READER EDITION</span><span>读者副刊 · 第 {issue.number} 期</span></div>
    <h1 className={s.headline}>{issue.title}</h1><p className={s.byline}>{issue.name} · {issue.published_at.slice(0,10)}</p>
    <nav className={s.nav}><Link href="/">← 返回头版</Link><Link href="/topics">每周议题</Link></nav>
  </header>{issue.preface&&<p className={s.prose}>{issue.preface}</p>}
  {issue.clippings.length?<ClippingSection items={issue.clippings}/>:<p className={s.notice}>本期没有仍可阅读的引用；被撤回或转为非公开的原文不会显示。</p>}</main>;
}
export default function Edition(props:Props){return <Suspense fallback={<p>正在打开副刊…</p>}><EditionDetail {...props}/></Suspense>}
