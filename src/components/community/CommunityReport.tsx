"use client";
import {useState,type FormEvent} from "react";
import {useReaderAuth} from "@/components/providers/ReaderAuthProvider";
import {REPORT_REASONS,reasonLabels} from "@/lib/community-moderation";

export function CommunityReport({kind,id}:{kind:"question"|"answer";id:string}){
  const {user,loading}=useReaderAuth();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState("");
  if(loading||!user)return null;
  if(done)return <span className="text-sm text-muted" role="status">已提交审核</span>;
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try{
      const f=new FormData(e.currentTarget);
      const r=await fetch("/api/community-moderation",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"report",kind,id,reason:f.get("reason"),detail:f.get("detail")})});
      const result=await r.json().catch(()=>null);
      if(!r.ok)throw Error(result?.error??"提交失败，请稍后重试。");
      setDone(true);
    }catch(e){setError(e instanceof Error?e.message:"提交失败，请稍后重试。");}
    finally{setBusy(false);}
  }
  if(!open)return <button type="button" className="text-sm text-muted hover:text-accent" onClick={()=>setOpen(true)}>举报</button>;
  return <form className="grid w-full gap-2 rounded border border-subtle bg-card p-3 text-sm" onSubmit={send}>
    <label className="grid gap-1">原因<select name="reason" className="rounded border border-subtle bg-canvas p-2" required>
      <option value="">请选择</option>{REPORT_REASONS.map(x=><option key={x} value={x}>{reasonLabels[x]}</option>)}
    </select></label>
    <label className="grid gap-1">补充说明（选填）<textarea name="detail" rows={2} maxLength={300} className="rounded border border-subtle bg-canvas p-2" placeholder="请勿填写邮箱、电话等私人信息。"/></label>
    <p className="text-muted">说明只供审核，不会公开。</p>
    {error&&<p role="alert">{error}</p>}
    <div className="flex gap-2">
      <button type="submit" className="rounded border border-subtle px-3 py-1.5" disabled={busy}>{busy?"提交中…":"提交举报"}</button>
      <button type="button" className="px-2 py-1.5 text-muted" disabled={busy} onClick={()=>setOpen(false)}>取消</button>
    </div>
  </form>;
}
