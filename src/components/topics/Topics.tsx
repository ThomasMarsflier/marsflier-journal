"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useEffect,useState,type FormEvent} from "react";
import {useReaderAuth} from "@/components/providers/ReaderAuthProvider";
import {TopicPulse} from "./TopicPulse";
import {sections,sectionName,validSection,type Section} from "@/lib/topics/community";
import {CommunityReport} from "@/components/community/CommunityReport";
import {ClipButton} from "@/components/site/ClippingControls";
import {DEMO_ID,DEMO_USER,sampleAnswers,sampleIssue,sampleQuestion,type Answer,type Digest,type Issue,type Question,type Visibility} from "./model";
import s from "./topics.module.css";

type Data=Omit<Digest,"following">&{question?:Question|null;following:boolean|string[];following_ids?:string[];canCurate?:boolean;issue?:Issue};
type Action=Record<string,unknown>;
type MockEdition={n:number;title:string;note:string;refs:string[]};
type Mock={questions:Question[];answers:Answer[];issues:Issue[];follow:string[];clips:string[];editions:MockEdition[]};
const key="marsflier:topics-demo-v1";
const mockStart:Mock={questions:[sampleQuestion],answers:sampleAnswers,issues:[sampleIssue],follow:[],clips:[],editions:[]};
const VIS:Record<Visibility,string>={public:"公开",draft:"草稿",withdrawn:"已撤回"};
const isMine=(x:Question|Answer)=>Boolean((x as {mine?:boolean}).mine||x.author_uid===DEMO_USER);
const dates=(value:string)=>value.slice(0,10);
const safeUrl=(x?:string|null)=>{try{const u=new URL(x||"");return ["https:","http:"].includes(u.protocol)?u.href:null}catch{return null}};
const clipTitle=(a:Answer)=>a.perspective||a.body.slice(0,34)+(a.body.length>34?"…":"");

async function request(path:string,action?:Action,signal?:AbortSignal){
  const r=await fetch(path,{cache:"no-store",signal,...(action?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(action)}:{})});
  const result=await r.json().catch(()=>null);
  if(!r.ok||!result)throw new Error(result?.error||"现在无法读取议题，请稍后重试。");
  return result;
}

function updateMock(old:Mock,a:Action):Mock{
  const stamp=new Date().toISOString();
  const id=()=>globalThis.crypto?.randomUUID?.()??String(Date.now());
  if(a.action==="question"&&a.id)return {...old,questions:old.questions.map(q=>q.id===a.id?{...q,title:String(a.title),body:String(a.body)}:q)};
  if(a.action==="answer"&&a.id)return {...old,answers:old.answers.map(x=>x.id===a.id?{...x,body:String(a.body),perspective:String(a.perspective||""),source_url:safeUrl(String(a.source_url||""))}:x)};
  if(a.action==="question")return {...old,questions:[{id:id(),section:validSection(a.section)?a.section:"general",title:String(a.title),body:String(a.body),author:"你 · 预览",author_uid:DEMO_USER,kind:a.kind==="practical"?"practical":"discussion",state:a.state==="draft"?"draft":"public",created_at:stamp},...old.questions]};
  if(a.action==="answer")return {...old,answers:[...old.answers,{id:id(),question_id:String(a.question_id),body:String(a.body),perspective:String(a.perspective||""),source_url:safeUrl(String(a.source_url||"")),author:"你 · 预览",author_uid:DEMO_USER,state:a.state==="draft"?"draft":"public",created_at:stamp,helpful:false}]};
  if(a.action==="state"){
    const state=a.state as Visibility;
    return a.target==="question"?{...old,questions:old.questions.map(q=>q.id===a.id?{...q,state}:q)}:{...old,answers:old.answers.map(x=>x.id===a.id?{...x,state}:x)};
  }
  if(a.action==="helpful")return {...old,answers:old.answers.map(x=>x.id===a.answer_id?{...x,helpful:!!a.enabled}:x)};
  if(a.action==="follow")return {...old,follow:a.enabled?[...new Set([...old.follow,String(a.question_id)])]:old.follow.filter(x=>x!==a.question_id)};
  if(a.action==="issue")return {...old,issues:[{slug:String(a.slug),title:String(a.title),summary:String(a.summary),question_ids:a.question_ids as string[],answer_ids:a.answer_ids as string[],published_at:stamp},...old.issues]};
  return old;
}

export default function Topics({standalone=false}:{standalone?:boolean}){
  const params=useSearchParams();
  const {user,loading,isAdmin}=useReaderAuth();
  const sample=standalone||params.get("preview")==="1";
  const [local,setLocal]=useState<Mock|null>(null);
  const [demoQuery,setDemoQuery]=useState<{id?:string;issue?:string;view?:string}>({});
  const sel=(name:"id"|"issue"|"view")=>sample?(demoQuery[name]??params.get(name)??""):(params.get(name)??"");
  const fromIssue=sel("issue");
  const selectedId=sel("id")||(sample&&!fromIssue&&sel("view")!=="square"&&sel("view")!=="following"&&sel("view")!=="studio"&&sel("view")!=="community"?DEMO_ID:"");
  const view=sel("view");
  const [remote,setRemote]=useState<{key:string;data:Data}|null>(null);
  const [err,setErr]=useState("");
  const [feedback,setFeedback]=useState("");
  const [pending,setPending]=useState(false);
  const [version,setVersion]=useState(0);
  const [section,setSection]=useState<Section|"all">("all");
  const [filter,setFilter]=useState<"all"|"following"|"mine">("all");
  const [selectedAnswers,setSelectedAnswers]=useState<string[]>([]);
  const query=new URLSearchParams(selectedId?{id:selectedId}:fromIssue?{issue:fromIssue}:{});
  const path="/api/topics?"+query;
  const remoteKey=path+"|"+(user?.id??"guest");

  useEffect(()=>{
    if(!sample)return;
    const t=window.setTimeout(()=>{try{const saved=JSON.parse(localStorage.getItem(key)||"null") as Mock|null;
      setLocal(saved&&Array.isArray(saved.questions)&&Array.isArray(saved.editions)?saved:mockStart);
    }catch{setLocal(mockStart)}},0);
    return ()=>window.clearTimeout(t);
  },[sample]);
  useEffect(()=>{
    if(sample||loading)return;
    const c=new AbortController();
    void request(path,undefined,c.signal).then((data:Data)=>{setRemote({key:remoteKey,data});setErr("");}).catch(e=>{if(e.name!=="AbortError")setErr(e.message);});
    return ()=>c.abort();
  },[path,remoteKey,sample,loading,version]);

  const demo=local??mockStart;
  const demoIssue=fromIssue?demo.issues.find(i=>i.slug===fromIssue):undefined;
  const demoQ=selectedId||demoIssue?.question_ids[0];
  const data:Data|null=sample?{questions:demo.questions,answers:demo.answers.filter(a=>a.question_id===demoQ),issues:demo.issues,following:demo.follow,canCurate:true,issue:demoIssue}:remote?.key===remoteKey?remote.data:null;
  const issue=data?.issue??(fromIssue?data?.issues.find(i=>i.slug===fromIssue):data?.issues[0]);
  const question=data?.question??data?.questions.find(q=>q.id===(selectedId||issue?.question_ids[0]));
  const detail=Boolean((selectedId||fromIssue)&&question);
  const qId=question?.id;
  const answers=(data?.answers??[]).filter(a=>a.question_id===qId);
  const featuredIds=issue?.question_ids.includes(question?.id??"")?issue.answer_ids:[];
  const orderedAnswers=[...answers].sort((a,b)=>(featuredIds.includes(a.id)?featuredIds.indexOf(a.id):999)-(featuredIds.includes(b.id)?featuredIds.indexOf(b.id):999));
  const followingIds=data?.following_ids??(Array.isArray(data?.following)?data.following:[]);
  const followed=followingIds.includes(qId??"")||data?.following===true;
  const signedIn=sample||Boolean(user);
  const editor=sample||Boolean(data?.canCurate??isAdmin);
  const activeFilter=view==="following"?"following":filter;
  const list=(data?.questions??[]).filter(q=>section==="all"||(q.section??"general")===section).filter(q=>activeFilter==="mine"?isMine(q):activeFilter==="following"?q.state==="public"&&followingIds.includes(q.id):q.state==="public");

  useEffect(()=>{
    if(!detail||!answers.length)return;
    const hash=window.location.hash.slice(1);
    if(/^answer-[a-z\d-]+$/i.test(hash))document.getElementById(hash)?.scrollIntoView({block:"center"});
  },[detail,answers.length]);

  function saveMock(value:Mock){setLocal(value);try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
  async function mutate(a:Action,message:string){
    if(pending)return false;
    setPending(true);setFeedback("");
    try{if(sample)saveMock(updateMock(demo,a));else{await request("/api/topics",a);setVersion(v=>v+1)}
      setFeedback(message);return true;
    }catch(e){setFeedback(e instanceof Error?e.message:"没有保存成功。");return false;}
    finally{setPending(false)}
  }
  function go(next:{id?:string;issue?:string;view?:string}){
    setDemoQuery({id:next.id??"",issue:next.issue??"",view:next.view??""});setFeedback("");setSelectedAnswers([]);window.scrollTo(0,0);
  }
  function href(next:{id?:string;issue?:string;view?:string}){return "/topics"+(Object.keys(next).length?"?"+new URLSearchParams(next as Record<string,string>):"")}
  function nav(next:{id?:string;issue?:string;view?:string},label:string,cls?:string){
    return sample?<button className={cls} type="button" onClick={()=>go(next)}>{label}</button>:<Link className={cls} href={href(next)}>{label}</Link>;
  }
  async function submitQuestion(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;const f=new FormData(form);const draft=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="draft";
    if(await mutate({action:"question",title:f.get("title"),body:f.get("body"),kind:f.get("kind"),section:f.get("section"),state:draft?"draft":"public"},draft?"问题已存草稿。":"问题已送往议题广场。")){form.reset();setFilter(draft?"mine":"all");}
  }
  async function submitAnswer(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;const f=new FormData(form);const draft=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="draft";
    if(await mutate({action:"answer",question_id:qId,body:f.get("body"),perspective:f.get("perspective")||undefined,source_url:f.get("source")||undefined,state:draft?"draft":"public"},draft?"回答已存草稿。":"回答已公开。"))form.reset();
  }
  async function publishIssue(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget;const f=new FormData(form);
    if(await mutate({action:"issue",slug:String(f.get("slug")).trim(),title:f.get("title"),summary:f.get("summary"),week_start:f.get("week_start")||undefined,question_ids:[qId],answer_ids:selectedAnswers.filter(id=>answers.some(a=>a.id===id&&a.state==="public"))},"本期已发刊，往期继续保留。")){form.reset();setSelectedAnswers([]);}
  }
  async function saveEdit(e:FormEvent<HTMLFormElement>,x:Question|Answer,target:"question"|"answer"){
    e.preventDefault();const f=new FormData(e.currentTarget);
    await mutate(target==="question"?{action:target,id:x.id,title:f.get("title"),body:f.get("body")}:
      {action:target,id:x.id,body:f.get("body"),perspective:f.get("perspective")||undefined,source_url:f.get("source")||undefined},"修改已保存，原来的可见范围不变。");
  }
  function editControl(x:Question|Answer,target:"question"|"answer"){
    if(!isMine(x)||x.state==="withdrawn")return null;
    return <details className={s.formBox}><summary>{target==="question"?"编辑提问":"编辑回答"}</summary>
      <form className={s.form} onSubmit={e=>void saveEdit(e,x,target)}>
        {"title" in x?<label>标题<input name="title" required minLength={2} maxLength={100} defaultValue={x.title}/></label>:
          <label>观点小标题<input name="perspective" maxLength={32} defaultValue={x.perspective??""}/></label>}
        <label>正文<textarea name="body" rows={4} required minLength={2} maxLength={target==="question"?4000:6000} defaultValue={x.body}/></label>
        {"question_id" in x&&<label>来源链接<input name="source" type="url" maxLength={500} defaultValue={x.source_url??""}/></label>}
        <button type="submit" disabled={pending}>保存修改</button>
      </form>
    </details>;
  }
  function stateControl(x:Question|Answer,target:"question"|"answer"){
    if(!isMine(x))return null;
    return x.state==="withdrawn"?<small>已撤回</small>:<div className={s.actions}>
      {x.state==="draft"?<button type="button" disabled={pending} onClick={()=>void mutate({action:"state",target,id:x.id,state:"public"},"内容已公开。")}>公开此稿</button>:
      <button type="button" disabled={pending} onClick={()=>void mutate({action:"state",target,id:x.id,state:"draft"},"已改为不公开。")}>改为不公开</button>}
      <button type="button" disabled={pending} onClick={()=>void mutate({action:"state",target,id:x.id,state:"withdrawn"},"已撤回。")}>撤回</button>
    </div>;
  }

  return <main className={s.page}>
    {sample&&<div className={s.demo}><span><b>试排样张</b> · 问答为演示内容，操作仅保存在本浏览器</span>
      <button type="button" onClick={()=>{saveMock(mockStart);go({id:DEMO_ID})}}>重置样张</button></div>}
    <header className={s.mast}>
      <div className={s.kicker}><span>MARSFLIER / FORUM</span><span>THE WEEKLY EDITION</span></div>
      <div className={s.name}><span aria-hidden="true">M.</span><div><h1>每周议题</h1><p>一个问题，多种答案。一场讨论，留下一期报。</p></div></div>
      <nav className={s.nav} aria-label="议题导航">
        {!standalone&&<Link href="/">← 报刊头版</Link>}
        {nav({view:"square"},"议题广场")}
        {nav({view:"following"},"我的关注")}
        {nav({view:"community"},"栏目与动态")}
        {!sample&&<Link href="/messages">站内私信</Link>}
        {!sample&&editor&&user&&<Link href="/moderation">审核台</Link>}
        {sample?nav({view:"studio"},"副刊排版室"+(demo.clips.length?" · "+demo.clips.length:"")):<Link href="/studio?edit=clippings">副刊排版室</Link>}
      </nav>
    </header>
    <p className={s.feedback} role="status">{feedback}</p>
    {!sample&&err&&<p className={s.notice} role="alert">{err} <button type="button" onClick={()=>{setErr("");setVersion(v=>v+1)}}>重试</button> · <Link href="/topics?preview=1">打开演示样张</Link></p>}
    {!data&&!err&&<p className={s.notice}>正在打开议题…</p>}
    {view==="community"?<div className={s.layout}><section className={s.main}>
      <div className={s.rule}>COMMUNITY DESK <span>栏目与动态</span></div><h2>你的读者台</h2>
      <TopicPulse key={sample?"preview":user?.id??"guest"} sample={sample} userId={user?.id} section={section} onSection={setSection} onQuestion={id=>go({id})}/>
      {!signedIn&&<p className={s.notice}><Link href="/login">登录后查看订阅与个人贡献 ↗</Link></p>}{nav({view:"square"},"返回议题广场")}
    </section></div>:sample&&view==="studio"?<div className={s.layout}><section className={s.main}>
      <div className={s.rule}>STUDIO <span>个人副刊 · 试排</span></div><h2>剪报排版室</h2>
      {!demo.clips.length&&<p className={s.notice}>还没有剪报。{nav({id:DEMO_ID},"去读第一期")}</p>}
      <ol className={s.clipList}>{demo.clips.map((id,i)=>{const a=demo.answers.find(x=>x.id===id);return a?.state==="public"&&demo.questions.some(q=>q.id===a.question_id&&q.state==="public")?<li key={id}><strong>{clipTitle(a)}</strong><small>原作者：{a.author}</small><div className={s.actions}>
        <button disabled={i===0} onClick={()=>{const clips=[...demo.clips];[clips[i],clips[i-1]]=[clips[i-1],clips[i]];saveMock({...demo,clips})}}>上移</button>
        <button onClick={()=>saveMock({...demo,clips:demo.clips.filter(x=>x!==id)})}>移除</button></div></li>:null})}</ol>
      <form className={s.form} onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const fd=new FormData(f);saveMock({...demo,editions:[{n:(demo.editions[0]?.n??0)+1,title:String(fd.get("title")),note:String(fd.get("note")),refs:[...demo.clips]},...demo.editions]});setFeedback("样刊已收进本地往期，没有对外发布。");f.reset();}}>
        <label>本期刊名<input name="title" required maxLength={72} placeholder="例如：我怎样补回线代第一章"/></label>
        <label>编者按<textarea name="note" maxLength={600} rows={3} placeholder="解释你为什么选这些回答"/></label>
        <button className={s.primary} type="submit" disabled={!demo.clips.some(id=>demo.answers.some(x=>x.id===id&&x.state==="public"&&demo.questions.some(q=>q.id===x.question_id&&q.state==="public")))}>保存一期样刊</button>
      </form>
    </section><aside className={s.side}><div className={s.rule}>ARCHIVE <span>我的往期</span></div>{!demo.editions.length&&<p>尚无样刊。</p>}{demo.editions.map(i=><details key={i.n}><summary>第 {i.n} 期 · {i.title}</summary><p>{i.note}</p>{i.refs.map(id=>{const a=demo.answers.find(x=>x.id===id);return a?.state==="public"&&demo.questions.some(q=>q.id===a.question_id&&q.state==="public")?<div key={id}>{nav({id:a.question_id},clipTitle(a))}<small> · {a.author}</small></div>:null})}</details>)}</aside></div>:
    data&&<div className={s.layout}>
      <section className={s.main} aria-label={detail?"议题正文":"议题广场"}>
      {detail&&question?<div>
        <div className={s.rule}>{fromIssue?"THE ARCHIVE":issue?.question_ids.includes(question.id)?"EDITOR'S PICK":"FORUM"}<span>{fromIssue?dates(issue?.published_at??""):question.kind==="practical"?"实操问题":"开放讨论"}</span></div>
        {(fromIssue||issue?.question_ids.includes(question.id))&&issue&&<p className={s.editorial}><b>{issue.title}</b>{issue.summary&&<span> · {issue.summary}</span>}</p>}
        <h2 className={s.headline}>{question.title}</h2>
        <p className={s.byline}>{question.author} · {sectionName(question.section)} · {dates(question.created_at)}{question.state!=="public"?" · "+VIS[question.state]:""}</p>
        <p className={s.prose}>{question.body}</p>
        <div className={s.actions}>
          {signedIn&&question.state==="public"&&<button type="button" aria-pressed={followed} disabled={pending} onClick={()=>void mutate({action:"follow",question_id:qId,enabled:!followed},followed?"已取消关注。":"已关注，在「我的关注」可以回来追更。")}>{followed?"已关注 · 取消":"关注此议题"}</button>}
          {!signedIn&&<Link href="/login">登录后关注或回答 ↗</Link>}
          {nav({view:"square"},"看其他问题")}
          {!sample&&user&&!isMine(question)&&question.state==="public"&&<CommunityReport kind="question" id={question.id}/>}

        </div>
        {stateControl(question,"question")}{editControl(question,"question")}
        <div className={s.rule+" "+s.answersRule}>ANSWERS <span>{answers.length} 条可见回答</span></div>
        {!answers.length&&<p className={s.notice}>还没有回答。可以先写下你的做法，以及它适合什么情况。</p>}
        <div className={s.answers}>{orderedAnswers.map((a,i)=><article className={s.answer} key={a.id} id={"answer-"+a.id}>
          <div className={s.answerMeta}><span>{featuredIds.includes(a.id)?"编辑选读":String(i+1).padStart(2,"0")}</span>{a.helpful&&<small>提问者试过有用</small>}{a.state!=="public"&&<small>{VIS[a.state]}</small>}</div>
          {a.perspective&&<h3>{a.perspective}</h3>}
          <p className={s.byline}>{a.author} · {dates(a.created_at)}</p><p className={s.prose}>{a.body}</p>
          {safeUrl(a.source_url)&&<a className={s.source} href={safeUrl(a.source_url)!} target="_blank" rel="noopener noreferrer nofollow ugc">查看答主提供的来源 ↗</a>}
          <div className={s.actions}>
            {a.state==="public"&&question.state==="public"&&(sample?<button type="button" disabled={demo.clips.includes(a.id)||demo.clips.length>=12} onClick={()=>{saveMock({...demo,clips:[...demo.clips,a.id]});setFeedback("已剪进副刊，可去排版。");}}>{demo.clips.includes(a.id)?"已剪入":"剪报"}</button>:<ClipButton kind="answer" id={a.id}/>)}
            {question.kind==="practical"&&isMine(question)&&!isMine(a)&&a.state==="public"&&<button type="button" aria-pressed={a.helpful} disabled={pending} onClick={()=>void mutate({action:"helpful",answer_id:a.id,enabled:!a.helpful},a.helpful?"已取消标记。":"已标为试过有用。")}>{a.helpful?"取消有用标记":"试过有用"}</button>}
            {editor&&a.state==="public"&&question.state==="public"&&<label className={s.check}><input type="checkbox" checked={selectedAnswers.includes(a.id)} onChange={e=>setSelectedAnswers(xs=>e.target.checked?[...xs,a.id]:xs.filter(id=>id!==a.id))}/>选入新刊</label>}
          </div>
          {!sample&&user&&!isMine(a)&&a.state==="public"&&question.state==="public"&&<CommunityReport kind="answer" id={a.id}/>}
          {stateControl(a,"answer")}{editControl(a,"answer")}
        </article>)}</div>
        {signedIn&&question.state==="public"&&<details className={s.formBox}><summary>写一条回答</summary><form className={s.form} onSubmit={submitAnswer}>
          <label>观点小标题（选填）<input name="perspective" maxLength={32} placeholder="一句话讲清楚你的做法"/></label>
          <label>回答<textarea name="body" required rows={5} maxLength={6000} placeholder="你试了什么？它适合谁，什么时候不管用？"/></label>
          <label>来源链接（选填）<input name="source" type="url" maxLength={500} placeholder="https://…"/></label>
          <div className={s.actions}><button type="submit" className={s.primary} disabled={pending}>发布回答</button><button type="submit" value="draft" disabled={pending}>存为草稿</button></div>
        </form></details>}
        {editor&&question.state==="public"&&<details className={s.formBox}><summary>编辑台 · 选答发刊</summary>
          <p className={s.notice}>在上方勾选回答，再填写刊名。新一期不会覆盖往期。</p>
          <form className={s.form} onSubmit={publishIssue}>
            <label>本期标题<input name="title" required maxLength={100}/></label>
            <label>编者按<textarea name="summary" required rows={3} maxLength={1000}/></label>
            <label>独立网址短名<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={64} placeholder="linear-algebra-01"/></label>
            <label>刊期（选填）<input type="date" name="week_start"/></label>
            <button type="submit" className={s.primary} disabled={pending||!selectedAnswers.some(id=>answers.some(a=>a.id===id&&a.state==="public"))}>发布本期议题</button>
          </form></details>}
      </div>:<div>
        <div className={s.rule}>THE DESK <span>{activeFilter==="following"?"我的关注":"议题广场"}</span></div>
        {(selectedId||fromIssue)&&<p className={s.notice}>这篇议题不存在、未公开或已撤回。</p>}
        {issue&&!selectedId&&!fromIssue&&<div className={s.lead}><small>本周议题 · {dates(issue.published_at)}</small><h2>{issue.title}</h2><p>{issue.summary}</p>{nav({issue:issue.slug},"读本期 ↗",s.primary)}</div>}
        <div className={s.actions} aria-label="议题筛选">
          {view!=="following"&&(["all","following","mine"] as const).filter(x=>x==="all"||signedIn).map(x=><button type="button" key={x} aria-pressed={activeFilter===x} onClick={()=>setFilter(x)}>{x==="all"?"公开议题":x==="following"?"我的关注":"我的投稿"}</button>)}
        </div>
        {!signedIn&&view==="following"&&<p className={s.notice}><Link href="/login">登录后查看自己关注的议题 ↗</Link></p>}
        {!list.length&&<p className={s.notice}>{activeFilter==="following"?"尚未关注议题。阅读时点「关注此议题」，有新答也能回来看。":activeFilter==="mine"?"还没有你的提问或草稿。":"广场还没有公开提问。你可以从一个具体问题开始。"} {!sample&&<Link href="/topics?preview=1">先读演示样张 ↗</Link>}</p>}
        <ol className={s.rows}>{list.map(q=><li key={q.id}><small>{sectionName(q.section)} · {q.kind==="practical"?"实操":"讨论"} · {q.state==="public"?dates(q.created_at):VIS[q.state]}</small><h3>{nav({id:q.id},q.title)}</h3><p>{q.body}</p></li>)}</ol>
        {signedIn&&<details className={s.formBox}><summary>向广场投稿：提出一个问题</summary><form className={s.form} onSubmit={submitQuestion}>
          <label>问题标题<input name="title" required maxLength={100} placeholder="一句话写出想解决的事"/></label>
          <label>栏目<select name="section" key={section} defaultValue={section==="all"?"general":section}>{sections.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>问题类型<select name="kind"><option value="practical">实操问题</option><option value="discussion">开放讨论</option></select></label>
          <label>补充背景<textarea name="body" required rows={5} maxLength={4000} placeholder="交代现状、你试过的办法和遇到的困难。"/></label>
          <div className={s.actions}><button type="submit" className={s.primary} disabled={pending}>公开提问</button><button type="submit" value="draft" disabled={pending}>存为草稿</button></div>
        </form></details>}
      </div>}
      </section>
      <aside className={s.side} aria-label="刊期与栏目规则">
        <TopicPulse key={sample?"preview":user?.id??"guest"} sample={sample} userId={user?.id} section={section} onSection={setSection} onQuestion={id=>go({id})}/>
        <div className={s.rule}>PAST ISSUES <span>往期</span></div>
        {!data.issues.length&&<p>正式刊期尚未发布。</p>}
        <ol className={s.history}>{data.issues.map(i=><li key={i.slug}><small>{dates(i.published_at)}</small>{nav({issue:i.slug},i.title)}</li>)}</ol>
        <div className={s.rule}>HOUSE RULES <span>编务说明</span></div>
        <p>经验尽量写清适用条件，转述尽量给来源。开放题不设唯一最佳答案。剪报保留署名与原文，不搬运全文。</p>
        {nav({view:"following"},"去我的关注 ↗")}
      </aside>
    </div>}
    <footer className={s.footer}><span>MARSFLIER JOURNAL</span><span>DISCUSS · CLIP · PUBLISH</span></footer>
  </main>;
}
