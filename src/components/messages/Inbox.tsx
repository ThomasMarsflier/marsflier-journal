"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useReaderAuth } from "@/components/providers/ReaderAuthProvider";
import s from "../topics/topics.module.css";

type State = "pending" | "accepted" | "closed" | "blocked";
type Thread = { id: string; name: string; handle: string; outgoing: boolean; state: State };
type Message = { id: string; body: string; mine: boolean; created_at: string };
type Data = { enabled: boolean; threads: Thread[] };
type Action = {action:"preferences";enabled:boolean}|{action:"invite";handle:string}|
  {action:"decide";thread:string;decision:"accept"|"decline"|"close"|"block"}|{action:"send";thread:string;text:string};
const labels: Record<State,string> = { pending: "等待接受", accepted: "已接受", closed: "已关闭", blocked: "已屏蔽" };
const demoThreads: Thread[] = [{ id:"sample-reader",name:"示例读者",handle:"sample_reader",outgoing:false,state:"pending" }];

async function api<T>(path = "", action?: Action, signal?: AbortSignal): Promise<T> {
  const res = await fetch("/api/community-messages"+path, {
    cache:"no-store", signal,
    ...(action ? { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(action) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "暂时无法打开私信。");
  return data as T;
}

export default function Inbox() {
  const { user, loading } = useReaderAuth();
  const demo = useSearchParams().get("preview")==="1";
  return <main className={s.page}>
    <header className={s.mast}>
      <p className={s.kicker}><span>MARSFLIER / INBOX</span><span>STATIONERY DESK</span></p>
      <div className={s.name}><span aria-hidden="true">M.</span><div><h1>站内私信</h1><p>先征得对方同意，再开始一段对话。</p></div></div>
      <nav className={s.nav}><Link href="/">← 报刊头版</Link><Link href="/topics">每周议题</Link>{demo?<Link href="/messages">退出演示</Link>:<Link href="/messages?preview=1">试用演示</Link>}</nav>
    </header>
    {demo?<><p className={s.demo}>互动演示 · 所有操作只在当前页面模拟，不连真实账号，也不会发送邀请。</p><Desk key="preview" demo/></>:
      loading?<p className={s.notice}>正在确认登录…</p>:user?<Desk key={user.id}/>:
        <p className={s.notice}><Link href="/login">登录后使用私信 ↗</Link>。接收邀请默认关闭，不会发送邮件或站外通知。</p>}
  </main>;
}

function Desk({demo=false}:{demo?:boolean}) {
  const [data,setData]=useState<Data|null>(demo?{enabled:false,threads:demoThreads}:null);
  const [selected,setSelected]=useState("");
  const [record,setRecord]=useState<{id:string;messages:Message[]}|null>(null);
  const [demoMessages,setDemoMessages]=useState<Record<string,Message[]>>({});
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,refresh]=useState(0);
  useEffect(()=>{
    if(demo)return;
    const c=new AbortController();
    void api<Data>("",undefined,c.signal).then(setData).catch(e=>{if(e.name!=="AbortError")setStatus(e.message)});
    return ()=>c.abort();
  },[demo,version]);
  useEffect(()=>{
    if(demo||!selected)return;
    const c=new AbortController();
    void api<{messages:Message[]}>("?thread="+encodeURIComponent(selected),undefined,c.signal)
      .then(d=>setRecord({id:selected,messages:d.messages})).catch(e=>{if(e.name!=="AbortError")setStatus(e.message)});
    return ()=>c.abort();
  },[demo,selected,version]);
  const thread=data?.threads.find(t=>t.id===selected);
  const messages=demo?demoMessages[selected]??[]:record?.id===selected?record.messages:[];
  async function act(a:Action) {
    if(busy)return false;
    setStatus("");setBusy(true);
    try {
      if(demo){
        if(a.action==="preferences")setData(d=>d?{...d,enabled:a.enabled}:d);
        if(a.action==="invite"){
          const handle=a.handle.trim().replace(/^@/,"").toLowerCase();
          if(handle!=="demo_friend"||data?.threads.some(t=>t.handle===handle))throw new Error("演示可邀请 @demo_friend（同一人只能邀请一次）。");
          setData(d=>d?{...d,threads:[...d.threads,{id:"demo_friend",handle,name:"示例邻居",outgoing:true,state:"pending"}]}:d);
        }
        if(a.action==="decide")setData(d=>d?{...d,threads:d.threads.map(t=>t.id===a.thread?{...t,state:a.decision==="accept"?"accepted":a.decision==="block"?"blocked":"closed"}:t)}:d);
        if(a.action==="send")setDemoMessages(all=>({...all,[a.thread]:[...(all[a.thread]||[]),{id:crypto.randomUUID(),mine:true,body:a.text,created_at:new Date().toISOString()}]}));
      } else {
        await api("",a);refresh(v=>v+1);
      }
      setStatus(a.action==="invite"?"邀请已提交，接受前不能发消息。":a.action==="send"?"已发送。":"已更新。");
      return true;
    } catch(e){setStatus(e instanceof Error?e.message:"操作失败。");return false;}
    finally{setBusy(false);}
  }
  async function invite(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const f=e.currentTarget;const handle=String(new FormData(f).get("handle")??"").trim();
    if(handle&&await act({action:"invite",handle})) f.reset();
  }
  async function send(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(thread?.state!=="accepted")return;
    const f=e.currentTarget;const text=String(new FormData(f).get("message")??"").trim();
    if(text&&await act({action:"send",thread:thread.id,text}))f.reset();
  }

  return <>
    <p role="status" className={s.feedback}>{status}</p>
    <div className={s.layout}>
      <section className={s.main}>
        <p className={s.rule}>CONVERSATIONS <span>会话</span></p>
        {!data?<p className={s.notice}>{status||"正在打开收件箱…"}</p>:<>
          {!data.threads.length&&<p className={s.notice}>还没有邀请或会话。</p>}
          <ul className={s.rows}>{data.threads.map(t=><li key={t.id}>
            <button type="button" aria-pressed={selected===t.id} onClick={()=>{setSelected(t.id);setStatus("");}}>
              {t.name}{t.handle?" @"+t.handle:""} · {t.state==="pending"?(t.outgoing?"等待对方接受":"收到邀请"):labels[t.state]}
            </button>
          </li>)}</ul>
          {thread&&<section aria-label="当前会话" className={s.formBox} key={thread.id}>
            <h2>{thread.name} · {labels[thread.state]}</h2>
            {thread.state==="pending"&&<p className={s.notice}>邀请不包含消息正文。{thread.outgoing?"等待对方接受。":"你可以接受或拒绝。"} </p>}
            {thread.state!=="pending"&&<ol className={s.rows} aria-label="最近 100 条消息">{messages.map(m=><li key={m.id}>
              <small>{m.mine?"你":thread.name} · {m.created_at.slice(0,16).replace("T"," ")}</small>
              <div className={s.prose}>{m.body}</div>
            </li>)}</ol>}
            <div className={s.actions}>
              {thread.state==="pending"&&!thread.outgoing&&<>
                <button disabled={busy} onClick={()=>void act({action:"decide",thread:thread.id,decision:"accept"})}>接受邀请</button>
                <button disabled={busy} onClick={()=>void act({action:"decide",thread:thread.id,decision:"decline"})}>拒绝邀请</button>
              </>}
              {(thread.state==="accepted"||thread.state==="pending"&&thread.outgoing)&&
                <button disabled={busy} onClick={()=>{if(window.confirm("关闭后双方不能再向这段会话发消息，也不能重新邀请。"))void act({action:"decide",thread:thread.id,decision:"close"})}}>{thread.state==="pending"?"撤回邀请":"关闭会话"}</button>}
              {thread.state!=="blocked"&&
                <button disabled={busy} onClick={()=>{if(window.confirm("屏蔽会停止双方继续发消息或重新邀请。"))void act({action:"decide",thread:thread.id,decision:"block"})}}>屏蔽</button>}
            </div>
            {thread.state==="accepted"&&<form className={s.form} onSubmit={send}>
              <label>消息正文<textarea name="message" required maxLength={2000} rows={3} placeholder="仅会话双方可见"/></label>
              <button type="submit" className={s.primary} disabled={busy}>发送站内私信</button>
            </form>}
          </section>}
        </>}
      </section>
      <aside className={s.side}>
        <p className={s.rule}>PRIVACY <span>邀请设置</span></p>
        {data&&<div className={s.actions}><button aria-pressed={data.enabled} disabled={busy} onClick={()=>void act({action:"preferences",enabled:!data.enabled})}>接收新邀请：{data.enabled?"已开启":"已关闭"}</button></div>}
        <p>开启后，拥有公开账号的读者可按你的准确 @账号发出无正文邀请。关闭不会删除或结束已有会话。</p>
        {data&&<form className={s.form} onSubmit={invite}>
          <label>对方的公开 @账号<input name="handle" maxLength={33} required placeholder={demo?"@demo_friend":"@reader"} autoComplete="off" /></label>
          <button className={s.primary} type="submit" disabled={busy}>发出会话邀请</button>
        </form>}
        <div className={s.actions}><button disabled={busy} onClick={()=>refresh(v=>v+1)}>刷新站内收件箱</button></div>
      </aside>
    </div>
  </>;
}
