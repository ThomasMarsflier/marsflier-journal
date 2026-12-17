"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useReaderAuth} from "@/components/providers/ReaderAuthProvider";
import {REPORT_STATUSES,statusLabels,reasonLabels,type CommunityReportRow,type ReportStatus,type ReviewDecision} from "@/lib/community-moderation";

export function ModerationDesk(){
  const {user,loading}=useReaderAuth();
  const [status,setStatus]=useState<ReportStatus>("pending");
  const [revision,refresh]=useState(0);
  const session=user?.id;
  const key=status+":"+revision+":"+session;
  const [result,setResult]=useState<{key:string;rows?:CommunityReportRow[];error?:string}|null>(null);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<{id:string;decision:ReviewDecision}|null>(null);
  useEffect(()=>{
    if(!session)return;
    const c=new AbortController();
    fetch("/api/community-moderation?status="+status,{signal:c.signal,cache:"no-store"})
      .then(async r=>{
        const v=await r.json();
        if(!r.ok)throw Error(v.error??"暂时无法加载。");
        if(!c.signal.aborted)setResult({key,rows:v.reports});
      }).catch(e=>{if(!c.signal.aborted)setResult({key,error:e instanceof Error?e.message:"暂时无法加载。"});});
    return ()=>c.abort();
  },[key,session,status]);

  async function review(id:string,decision:ReviewDecision){
    if(busy)return;
    setBusy(true);setNotice("");
    try{
      const r=await fetch("/api/community-moderation",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"review",id,decision})});
      const data=await r.json();
      if(!r.ok)throw Error(data.error??"处理失败。");
      setNotice(decision==="release"?"已解除审核锁定。原作者自行决定是否重新公开。":decision==="hide"?"内容已转为非公开。":"已驳回举报。");
      setConfirm(null);refresh(n=>n+1);
    }catch(e){setNotice(e instanceof Error?e.message:"处理失败。");}
    finally{setBusy(false);}
  }
  if(loading)return <p>正在核对权限…</p>;
  if(!session)return <p className="text-sm text-muted">审核台只对有权限的编者开放。<Link href="/login" className="underline">登录</Link></p>;
  const active=result?.key===key?result:null;
  return <section>
    <div className="flex flex-wrap gap-2" aria-label="举报状态">
      {REPORT_STATUSES.map(x=><button key={x} className="rounded border border-subtle px-3 py-1.5 text-sm aria-pressed:bg-accent/15" type="button" aria-pressed={status===x} onClick={()=>{setStatus(x);setNotice("");setConfirm(null);}}>{statusLabels[x]}</button>)}
    </div>
    <p className="my-4 text-sm" aria-live="polite">{notice}</p>
    {!active?<p>加载中…</p>:active.error?<p role="alert">{active.error}</p>:!active.rows?.length?<p className="text-sm text-muted">此状态下没有举报。</p>:
      <ul className="grid gap-4">{active.rows.map(row=><li key={row.id} className="rounded border border-subtle bg-card p-4">
        <p className="mb-1 text-xs text-muted">{row.kind==="question"?"提问":"回答"} · {new Date(row.created_at).toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai"})}</p>
        <h2 className="font-serif text-lg font-semibold">{row.question_title??"内容已隐藏或不可用"}</h2>
        {row.target_public&&row.question_id&&<Link className="text-sm underline" href={"/topics?id="+row.question_id+(row.kind==="answer"?"#answer-"+row.target_id:"")}>查看公开原文</Link>}
        <p className="mt-2 text-sm">{reasonLabels[row.reason]}</p>
        {row.detail&&<p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">{row.detail}</p>}
        {row.status==="pending"&&<div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded border border-subtle px-3 py-1.5 text-sm" disabled={busy} onClick={()=>setConfirm({id:row.id,decision:"dismiss"})}>驳回</button>
          {row.target_public&&<button type="button" className="rounded border border-subtle px-3 py-1.5 text-sm" disabled={busy} onClick={()=>setConfirm({id:row.id,decision:"hide"})}>隐藏内容</button>}
        </div>}
        {row.status==="hidden"&&row.is_held&&<button type="button" className="mt-3 rounded border border-subtle px-3 py-1.5 text-sm" disabled={busy} onClick={()=>setConfirm({id:row.id,decision:"release"})}>解除审核锁定</button>}
        {confirm?.id===row.id&&<div className="mt-3 rounded border border-subtle p-3 text-sm">
          <p>{confirm.decision==="hide"?"内容将不再公开，剪报也将隐藏这条引用。":confirm.decision==="release"?"解除后内容不会自动公开。":"驳回后保留审核记录，不改变内容的公开状态。"}</p>
          <div className="mt-2 flex gap-4">
            <button type="button" className="font-semibold underline" disabled={busy} onClick={()=>void review(row.id,confirm.decision)}>确认操作</button>
            <button type="button" disabled={busy} onClick={()=>setConfirm(null)}>取消</button>
          </div>
        </div>}
      </li>)}</ul>}
  </section>;
}
