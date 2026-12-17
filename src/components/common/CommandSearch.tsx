"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useLenis } from "lenis/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {sectionName,type CommunityHit} from "@/lib/topics/community";
import {answerHref,topicId} from "@/lib/topics/model";
import { TOPIC_EVENT } from "@/lib/discovery";
import { searchJournal, type IssueHit, type SearchHit } from "@/lib/journal-search";
import { createClient } from "@/lib/supabase/client";
import type { Entry, FavoriteTrack, WeReadShelfBook } from "@/lib/types";
import s from "./search.module.css";

interface CommandSearchProps {
  open: boolean;
  entries: Entry[];
  initialIssues?: IssueHit[];
  books?: WeReadShelfBook[];
  tracks?: FavoriteTrack[];
  onClose: () => void;
  onSelectEntry: (entry: Entry) => void;
}

export function CommandSearch({open, entries, initialIssues, books, tracks, onClose, onSelectEntry}: CommandSearchProps) {
  const lenis = useLenis();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [issues, setIssues] = useState<IssueHit[]>(initialIssues ?? []);
  const term=query.trim();
  const [community,setCommunity]=useState<{term:string;hits:CommunityHit[]}|null>(null);
  const results = useMemo(() => {
    if(!open)return [];
    const here=searchJournal(entries,query,issues,books,tracks);
    const extras:SearchHit[]=community?.term===term?community.hits.flatMap<SearchHit>(h=>{
      const q=topicId(h.question_id),id=topicId(h.id);
      return !q||!id?[]:[{kind:"issue",key:"qa:"+id,group:"每周议题",label:h.label,detail:sectionName(h.section)+(h.kind==="answer"?" · "+h.title:" · 公开议题"),href:h.kind==="answer"?answerHref(q,id):"/topics?id="+q}];
    }):[];
    return [...extras,...here];
  },[open,entries,query,issues,books,tracks,community,term]);
  useEffect(()=>{
    if(!open||!term||/^[#@]/.test(term)||term.length>80)return;
    const c=new AbortController();
    const timer=window.setTimeout(()=>{
      void fetch("/api/topic-community?q="+encodeURIComponent(term),{cache:"no-store",signal:c.signal})
      .then(async res=>res.ok?res.json():{hits:[]}).then(d=>{if(!c.signal.aborted&&Array.isArray(d.hits))setCommunity({term,hits:d.hits});}).catch(()=>{});
    },200);
    return ()=>{window.clearTimeout(timer);c.abort();};
  },[open,term]);
  const current = Math.max(0, Math.min(index, results.length - 1));
  const selected = results[current];

  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    lenis?.stop();
    el.showModal();
    input.current?.focus();
    return () => {
      el.close();
      document.body.style.overflow = previous;
      lenis?.start();
    };
  }, [open, lenis]);

  useEffect(() => {
    if (!open || initialIssues) return;
    const client = createClient();
    if (!client) return;
    let active = true;
    void client.from("member_sites").select("slug,name").eq("published",true)
      .order("slug").limit(500).then(({ data }) => {
        if (active) setIssues(data ?? []);
      });
    return () => { active = false; };
  }, [open, initialIssues]);

  useEffect(() => {
    if (open) dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest"});
  }, [open, current, query]);

  function clear() { setQuery(""); setIndex(0); }
  function close() { clear(); onClose(); }
  function choose(hit:SearchHit) {
    if (hit.kind === "entry") { onSelectEntry(hit.entry); return; }
    close();
    if (hit.kind === "topic") {
      window.dispatchEvent(new CustomEvent(TOPIC_EVENT, {detail:hit.topic}));
    }
  }
  function keyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || !results.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((current + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (e.key === "Enter" && selected) {
      e.preventDefault();
      dialog.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.click();
    }
  }
  return <dialog ref={dialog} className={s.sheet} aria-label="全局内容搜索"
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className={s.panel}>
      <div className={s.field}>
        <Search size={19} aria-hidden />
        <input ref={input} value={query} type="text" role="combobox" aria-expanded={open}
          aria-label="搜索作品、问答、话题和读者副刊" aria-controls="journal-results"
          aria-activedescendant={selected ? "hit-"+current : undefined}
          onKeyDown={keyDown} onChange={e=>{setQuery(e.target.value);setIndex(0)}}
          placeholder="搜索作品、问答、#话题、@副刊…" autoComplete="off"/>
        {query&&<button onClick={()=>{clear();input.current?.focus()}}>清空</button>}
        <button onClick={close} aria-label="关闭搜索"><X size={18}/></button>
      </div>
      <div className={s.body}>
        <div id="journal-results" role="listbox" aria-label="搜索结果" data-lenis-prevent className={s.results}>
          {!results.length&&<div className={s.empty}>没有找到相关内容。<br/>试试其他词，或单独输入 # 或 @。</div>}
          {results.map((hit,i) => {
            const props = {
              id:"hit-"+i, role:"option", "aria-selected":i===current, tabIndex:-1,
              className:s.row, onMouseMove:()=>setIndex(i), onClick:()=>choose(hit)
            };
            const body = <><span>{hit.label}</span><ArrowUpRight size={15}/></>;
            return <div key={hit.key} role="presentation">
              {hit.group!==results[i-1]?.group&&<div className={s.label}>{hit.group}</div>}
              {hit.kind==="issue"?<Link href={hit.href} {...props}>{body}</Link>:
                hit.kind==="external"?<a href={hit.href} target="_blank" rel="noopener noreferrer" {...props}>{body}</a>:
                <button type="button" {...props}>{body}</button>}
            </div>
          })}
        </div>
        {selected&&<aside className={s.preview} aria-label="即时预览">
          <small>{selected.group}　/　{current+1} · {results.length}</small>
          {selected.image&&<img alt="" src={selected.image} referrerPolicy="no-referrer"/>}
          <strong>{selected.label}</strong><p>{selected.detail}</p>
        </aside>}
      </div>
      <footer className={s.hint}><span>↑ ↓ 选择　↵ 打开　Esc 关闭</span><span aria-live="polite">{results.length} 条结果</span></footer>
    </div>
  </dialog>;
}
