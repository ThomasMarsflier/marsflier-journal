"use client";

import { useEffect, useState, type RefObject, type ReactNode } from "react";

export function ReadingPreferences({slug, containerRef, ready = true, children}: {
  slug: string; containerRef?: RefObject<HTMLDivElement | null>; ready?: boolean; children?: ReactNode;
}) {
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.95);
  const [wide, setWide] = useState(false);
  const [focus, setFocus] = useState(false);
  const [resume, setResume] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const prefs = JSON.parse(localStorage.getItem("marsflier:reading-preferences") || "{}");
        setFontSize(Math.min(26, Math.max(15, Number(prefs.fontSize) || 18)));
        setLineHeight(Math.min(2.4, Math.max(1.5, Number(prefs.lineHeight) || 1.95)));
        setWide(Boolean(prefs.wide));
        setResume(Number(localStorage.getItem(`marsflier:progress:${slug}`)) || 0);
      } catch { /* browser storage is optional */ }
    }, 0);
    return () => clearTimeout(id);
  }, [slug]);
  useEffect(() => {
    if (!ready) return;
    const el = containerRef?.current;
    const target = el || window;
    const saveProgress = () => {
      const current = el ? el.scrollTop : window.scrollY;
      const max = el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - innerHeight;
      try { localStorage.setItem(`marsflier:progress:${slug}`, String(max > 0 ? current / max : 0)); } catch {}
    };
    target.addEventListener("scrollend", saveProgress);
    window.addEventListener("pagehide", saveProgress);
    return () => { target.removeEventListener("scrollend", saveProgress); window.removeEventListener("pagehide", saveProgress); saveProgress(); };
  }, [slug, containerRef, ready]);
  function save(size: number, height: number, width: boolean) {
    setFontSize(size); setLineHeight(height); setWide(width);
    try { localStorage.setItem("marsflier:reading-preferences", JSON.stringify({fontSize:size,lineHeight:height,wide:width})); } catch {}
  }
  return <div data-reader-focus={focus} className="reader-preferences" style={{"--reader-size":`${fontSize}px`,"--reader-leading":lineHeight,"--reader-width":wide?"100%":"640px"} as React.CSSProperties}>
    <details className="mb-4 text-xs text-muted">
      <summary className="w-fit cursor-pointer rounded-full border border-subtle px-3 py-2 hover:text-ink">阅读设置</summary>
      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-subtle bg-canvas p-3 text-xs text-muted">
      <label className="flex items-center gap-1">字号 <select aria-label="阅读字号" value={fontSize} onChange={e=>save(Number(e.target.value),lineHeight,wide)} className="bg-card p-2">{[16,18,20,22,24].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <label className="flex items-center gap-1">行距 <select aria-label="阅读行距" value={lineHeight} onChange={e=>save(fontSize,Number(e.target.value),wide)} className="bg-card p-2">{[1.6,1.95,2.3].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <button className="min-h-10 rounded-full border border-subtle px-3" onClick={()=>save(fontSize,lineHeight,!wide)} aria-pressed={wide}>{wide?"宽版":"窄版"}</button>
      <button className="min-h-10 rounded-full border border-subtle px-3" onClick={()=>setFocus(!focus)} aria-pressed={focus}>{focus?"退出专注":"专注阅读"}</button>
      {resume>0.03&&resume<0.97&&<button className="min-h-10 px-3 text-accent" onClick={()=>{const el=containerRef?.current;if(el)el.scrollTo({top:resume*(el.scrollHeight-el.clientHeight),behavior:"smooth"});else window.scrollTo({top:resume*(document.documentElement.scrollHeight-innerHeight),behavior:"smooth"});setResume(0)}}>接着上次读 · {Math.round(resume*100)}%</button>}
      </div>
    </details>
    <div className="reader-prose mx-auto" style={{maxWidth:"var(--reader-width)"}}>{children}</div>
  </div>;
}
