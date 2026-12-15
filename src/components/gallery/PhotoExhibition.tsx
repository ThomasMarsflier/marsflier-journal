"use client";
/* eslint-disable @next/next/no-img-element -- Uses existing same-origin image proxy. */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PhotoLightbox } from "./PhotoLightbox";
import type { PhotoEntry } from "@/lib/types";

export function PhotoExhibition({photos}: {photos: PhotoEntry[]}) {
  const router=useRouter();
  const [place,setPlace]=useState("");
  const [year,setYear]=useState("");
  const [index,setIndex]=useState<number|null>(null);
  const [compare,setCompare]=useState(false);
  const [pair,setPair]=useState<string[]>([]);
  const [split,setSplit]=useState(50);
  const visible=useMemo(()=>photos.filter(p=>(!place||p.location===place)&&(!year||p.created_at.startsWith(year))),[photos,place,year]);
  const left=photos.find(p=>p.slug===pair[0]),right=photos.find(p=>p.slug===pair[1]);
  return <main className="mx-auto min-h-dvh max-w-6xl px-5 py-10 pb-28 text-ink">
    <nav className="flex flex-wrap gap-5 text-sm text-muted"><Link href="/">返回画廊</Link><Link href="/journeys">人生地图 ↗</Link><Link href="/now">此刻的我 ↗</Link></nav>
    <header className="my-10"><p className="font-mono text-xs tracking-[.24em] text-accent">MARSFLIER / PHOTOGRAPHIC ARCHIVE</p><h1 className="mt-4 font-serif text-4xl sm:text-6xl">光影里的生活</h1><p className="mt-4 text-sm leading-7 text-muted">按地点和年份翻阅。挑选两张影像，看看时间留下的变化。</p></header>
    <div className="mb-7 flex flex-wrap gap-3">
      <select aria-label="按拍摄地点筛选" value={place} onChange={e=>{setPlace(e.target.value);setIndex(null)}} className="max-w-full rounded-full border border-subtle bg-card px-4 py-3 text-sm"><option value="">所有地点</option>{[...new Set(photos.map(p=>p.location).filter(Boolean))].map(l=><option key={l}>{l}</option>)}</select>
      <select aria-label="按拍摄年份筛选" value={year} onChange={e=>{setYear(e.target.value);setIndex(null)}} className="rounded-full border border-subtle bg-card px-4 py-3 text-sm"><option value="">所有年份</option>{[...new Set(photos.map(p=>p.created_at.slice(0,4)))].sort().reverse().map(y=><option key={y}>{y}</option>)}</select>
      <button aria-pressed={compare} onClick={()=>{setCompare(!compare);setPair([])}} className="rounded-full border border-accent/40 px-4 py-3 text-sm">{compare?"结束对照":"挑两张照片对照"}</button>
    </div>
    {compare&&<p role="status" className="mb-5 text-sm text-muted">{pair.length<2?`请选择${2-pair.length}张照片`:`拖动分割线对照两张照片，影像是否同一机位由你判断。`}</p>}
    {compare&&left&&right&&<figure className="mb-8 rounded-2xl border border-subtle bg-card p-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        {}<img src={right.cover_url} alt={right.title} className="absolute size-full object-contain"/>
        <div className="absolute inset-0 bg-black" style={{clipPath:`inset(0 ${100-split}% 0 0)`}}>{}<img src={left.cover_url} alt={left.title} className="size-full object-contain"/></div>
        <div className="pointer-events-none absolute inset-y-0 border-l-2 border-white" style={{left:`${split}%`}}/>
      </div>
      <label className="mt-4 flex items-center gap-3 text-xs">影像对照<input aria-label="影像对照分割线" type="range" min="0" max="100" value={split} onChange={e=>setSplit(Number(e.target.value))} className="flex-1 accent-[var(--accent)]"/></label>
      <figcaption className="mt-3 flex justify-between gap-4 text-xs text-muted"><span>{left.title} · {left.created_at.slice(0,10)}</span><span>{right.title} · {right.created_at.slice(0,10)}</span></figcaption>
    </figure>}
    {!visible.length&&<p className="py-16 text-center text-muted">这个相册还没有影像。</p>}
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((p,i)=><button key={p.id} aria-label={`查看影像 ${p.title}`} aria-pressed={compare?pair.includes(p.slug):undefined} onClick={()=>compare?setPair(prev=>prev.includes(p.slug)?prev.filter(s=>s!==p.slug):[...prev.slice(-1),p.slug]):setIndex(i)} className={`overflow-hidden rounded-2xl border bg-card text-left ${pair.includes(p.slug)?"border-accent":"border-subtle"}`}>
      {}<img src={p.cover_url} alt={p.title} loading="lazy" className="aspect-[4/3] w-full object-cover"/>
      <span className="block p-4"><strong className="font-serif">{p.title}</strong><span className="mt-2 block text-xs text-muted">{p.location} · {p.created_at.slice(0,10)}</span><span className="mt-1 block text-xs text-muted">{p.camera}</span></span>
    </button>)}</div>
    <PhotoLightbox photos={visible} activeIndex={index} onChangeIndex={setIndex} onOpenStory={p=>{router.push(`/entry/${encodeURIComponent(p.slug)}`)}}/>
  </main>;
}
