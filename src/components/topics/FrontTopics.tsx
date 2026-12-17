"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import type {FrontTopicsResponse} from "@/lib/topics/front";

export default function FrontTopics(){
  const [stats,setStats]=useState<FrontTopicsResponse|null>(null);
  useEffect(()=>{
    const c=new AbortController();
    void fetch("/api/topics?front=1",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null).then(setStats).catch(()=>{});
    return ()=>c.abort();
  },[]);
  const issue=stats?.issue;
  const question=stats?.question;
  return <section aria-label="本周议题" className="border-t-2 border-[var(--ink-vermilion)] pt-2">
    <header className="flex items-center justify-between border-b border-[var(--ink-rule)] pb-1.5 font-mono text-[10px] tracking-[.16em]">
      <h3 className="font-semibold text-[var(--ink-vermilion)]">WEEKLY FORUM · 本周议题</h3><span className="text-[var(--ink-meta)]">A3</span>
    </header>
    <Link href={issue?"/topics?issue="+issue.slug:"/topics"} className="group block py-2.5">
      <strong className="font-serif text-[17px] text-[var(--ink-headline-warm)] group-hover:text-[var(--ink-vermilion)]">{question?.title||issue?.title||"同一个问题，不止一种答案"}</strong>
      <p className="mt-1 line-clamp-3 font-serif text-[12px] leading-relaxed text-[var(--ink-body-warm)]">{issue?.summary||"从访客广场的提问开始，把值得留下的回答剪进自己的副刊。"} </p>
      <span className="mt-1 block font-mono text-[10px] text-[var(--ink-vermilion)]">{issue?"读本期议题":"进入议题广场"} ↗</span>
    </Link>
    {!!stats?.highlights.length&&<ol className="grid gap-2 border-t border-[var(--ink-rule)] py-2 sm:grid-cols-3">
      {stats.highlights.map((answer,i)=><li key={answer.id} className="min-w-0"><Link href={"/topics?id="+answer.question_id+"#answer-"+answer.id} className="line-clamp-2 font-serif text-[12px] leading-snug text-[var(--ink-body-warm)] hover:text-[var(--ink-vermilion)]"><span className="mr-1 font-mono text-[10px] text-[var(--ink-vermilion)]">0{i+1}</span>{answer.label}</Link></li>)}
    </ol>}
  </section>
}
