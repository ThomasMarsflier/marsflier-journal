"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowDown,ArrowUp,ArrowUpRight,Check,GripVertical,Scissors,X} from "lucide-react";
import {useReaderAuth} from "@/components/providers/ReaderAuthProvider";
import type {Clipping,ClippingRef} from "@/lib/clippings/model";
import s from "./clippings.module.css";

export const clippingLimit=12;
export const clippingNoteLimit=240;
export const clipKey=(item:ClippingRef)=>item.kind+":"+item.id;
export const clippingRefs=(items:Clipping[]):ClippingRef[]=>items.map(({kind,id,note})=>({kind,id,note}));

export async function clipsRequest(method:"GET"|"POST"|"PUT",body?:unknown,signal?:AbortSignal):Promise<Clipping[]>{
  const response=await fetch("/api/clippings",{method,cache:"no-store",signal,
    ...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||!Array.isArray(data.items)) throw new Error(data.error||"剪报暂时不可用，请稍后再试。");
  return data.items;
}

export function ClipButton({kind,id,onLogin}:{kind:ClippingRef["kind"];id:string;onLogin?:()=>void}){
  const {user,loading}=useReaderAuth();
  const [state,setState]=useState<"ready"|"saving"|"saved"|"error">("ready");
  const [error,setError]=useState("");
  if(!user&&!onLogin&&!loading)return <Link className={s.trigger} href="/login" aria-label="登录剪报"><Scissors size={15}/><span>登录剪报</span></Link>;
  async function add(){
    if(!user){onLogin?.();return}
    setState("saving");
    try{await clipsRequest("POST",{kind,id,note:""});setState("saved")}
    catch(e){setError(e instanceof Error?e.message:"暂时无法剪报。");setState("error")}
  }
  return <div className={s.action}>
    {state==="saved"?<Link href="/studio?edit=clippings#clippings" className={s.trigger} aria-label="已剪入，去排版"><Check size={15}/><span>已剪入 · 去排版</span></Link>:
      <button type="button" aria-label="剪进我的副刊" title="剪进我的副刊" className={s.trigger}
        disabled={loading||state==="saving"} onClick={()=>void add()}><Scissors size={15}/><span>{state==="saving"?"剪入中…":"剪报"}</span></button>}
    <span className={s.feedback} role="status">{state==="error"?error:""}</span>
  </div>;
}

export function ClippingEditor({items,onChange,onSave,saving,dirty,problem,demo,onExample}:{
  items:Clipping[];onChange:(x:Clipping[])=>void;onSave:()=>void;saving:boolean;dirty:boolean;problem:string;demo:boolean;onExample:()=>void;
}){
  const [drag,setDrag]=useState("");
  function move(from:number,to:number){
    if(from<0||to<0||to>=items.length||from===to)return;
    const list=[...items];const [item]=list.splice(from,1);list.splice(to,0,item);onChange(list);
  }
  return <section className={s.editor} id="clippings" aria-label="剪报草稿">
    <header><h2><Scissors size={17}/> 剪报草稿</h2><small>{items.length} / {clippingLimit}</small></header>
    <p>{demo?"这份样刊可以试排示例剪报，不会公开。":"在公开文章或访客广场点「剪报」后，来这里加编者按、拖动排序。未发刊的内容只有自己可见。"}</p>
    {demo&&<button type="button" className={s.trigger} onClick={onExample}>剪入示例文章</button>}
    {items.length>0&&<ol className={s.stack}>
      {items.map((item,i)=><li key={clipKey(item)} className={s.slip} data-dragging={drag===clipKey(item)}
        onDragOver={e=>{if(drag)e.preventDefault()}} onDrop={e=>{if(!drag)return;e.preventDefault();move(items.findIndex(x=>clipKey(x)===drag),i);setDrag("")}}>
        <div className={s.slipHead}>
          <span className={s.handle} draggable title="拖动排序"
            onDragStart={e=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",clipKey(item));setDrag(clipKey(item))}} onDragEnd={()=>setDrag("")}><GripVertical size={16}/></span>
          <strong>{item.title}</strong>
          <button type="button" title="上移" aria-label={item.title+" 上移"} disabled={i===0} onClick={()=>move(i,i-1)}><ArrowUp size={15}/></button>
          <button type="button" title="下移" aria-label={item.title+" 下移"} disabled={i===items.length-1} onClick={()=>move(i,i+1)}><ArrowDown size={15}/></button>
          <button type="button" title="从副刊移除" aria-label={item.title+" 移除"} onClick={()=>onChange(items.filter((_,j)=>i!==j))}><X size={15}/></button>
        </div>
        <small className={s.by}>原作者：{item.author}</small>
        <label><span>编者按（选填）</span><textarea rows={2} maxLength={clippingNoteLimit} value={item.note} onChange={e=>onChange(items.map((x,j)=>i===j?{...x,note:e.target.value}:x))}/></label>
      </li>)}
    </ol>}
    {!demo&&!problem&&<button type="button" className={s.trigger} disabled={!dirty||saving} onClick={onSave}>{saving?"正在保存…":dirty?"保存剪报草稿":"剪报草稿已同步"}</button>}
    {problem&&<p className={s.problem} role="status">{problem}</p>}
  </section>;
}

export function ClippingSection({items}:{items:Clipping[]}){
  if(!items.length)return null;
  return <section className={s.column} aria-label="本期剪报">
    <div className={s.paperHead}><div><small>CURATED CLIPPINGS</small><h2>本期剪报</h2></div><span>{String(items.length).padStart(2,"0")} 则选读</span></div>
    <div className={s.sheet}>
      {items.map((item,i)=><article key={clipKey(item)} className={s.cut}>
        <div className={s.folio}><Scissors size={13}/><span>选摘 {String(i+1).padStart(2,"0")}</span></div>
        <h3>{item.title}</h3><p className={s.byline}>原作者 · {item.author}</p>
        {item.excerpt&&<p className={s.excerpt}>{item.excerpt}</p>}
        {item.note&&<p className={s.note}><b>编者按</b>{item.note}</p>}
        {item.href==="/entry/sample-proof"||item.href==="/community/post/sample"?
          <details className={s.sample}><summary>读示例原文</summary><p>{item.excerpt||
          "我会先让 AI 提出一个反例，再自己核对它是否满足原题的条件。重要的不是它直接给出结论，而是它让我多问了一次：这里漏了哪个前提？"}</p></details>:
          <a href={item.href}>读原文 <ArrowUpRight size={16}/></a>}
      </article>)}
    </div>
  </section>;
}
