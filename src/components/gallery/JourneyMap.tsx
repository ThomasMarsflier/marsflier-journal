"use client";

import {useMemo,useState} from "react";
import Link from "next/link";
import {WORLD_LAND_PATH} from "@/lib/world-land";
import type {Entry} from "@/lib/types";

function coordinates(e:Entry):[number,number]|null {
  if(e.meta?.map_visible!==true)return null;
  const lat=Number(e.meta.latitude),lon=Number(e.meta.longitude);
  if(e.meta.latitude==null||e.meta.longitude==null||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  return [lat,lon];
}
export function JourneyMap({entries}:{entries:Entry[]}) {
  const [place,setPlace]=useState("");
  const places=useMemo(()=>{
    const groups=new Map<string,Entry[]>();
    for(const e of entries){const name=e.type==="photo"?e.location:typeof e.meta?.location==="string"?e.meta.location:"";if(!name||name==="某处")continue;groups.set(name,[...(groups.get(name)||[]),e])}
    return [...groups.entries()].map(([name,works])=>({name,works:works.sort((a,b)=>b.created_at.localeCompare(a.created_at)),point:works.map(coordinates).find(Boolean)}));
  },[entries]);
  const selected=places.find(p=>p.name===place)||places[0];
  /* eslint-disable @next/next/no-img-element -- Uses existing same-origin image proxy. */
  return <main className="mx-auto max-w-6xl px-5 py-10 pb-28">
    <nav className="flex flex-wrap gap-5 text-sm text-muted"><Link href="/">返回画廊</Link><Link href="/photos">摄影展 ↗</Link><Link href="/now">此刻的我 ↗</Link></nav>
    <header className="my-10"><p className="font-mono text-xs tracking-[.24em] text-accent">PLACES / MOMENTS / STORIES</p><h1 className="mt-4 font-serif text-4xl sm:text-6xl">人生地图</h1><p className="mt-4 max-w-xl text-sm leading-7 text-muted">地点串起影像与随笔。只有创作者主动公开的坐标会出现在地图上。</p></header>
    <div className="relative overflow-hidden rounded-3xl border border-subtle bg-card p-4 sm:p-7">
      <svg viewBox="0 0 900 450" role="img" aria-label="公开记忆坐标图，横轴为经度，纵轴为纬度" className="w-full text-muted">
        <rect width="900" height="450" rx="18" fill="var(--bg-canvas)"/><path d={WORLD_LAND_PATH} fill="var(--accent)" fillOpacity=".12" stroke="var(--accent)" strokeWidth=".5" opacity=".7"/>
        {Array.from({length:13},(_,i)=><line key={`v${i}`} x1={i*75} x2={i*75} y1="0" y2="450" stroke="currentColor" opacity=".12"/>)}
        {Array.from({length:7},(_,i)=><line key={`h${i}`} x1="0" x2="900" y1={i*75} y2={i*75} stroke="currentColor" opacity=".12"/>)}
        {places.filter(p=>p.point).map(p=>{const [lat,lon]=p.point!;const x=(lon+180)*2.5,y=(90-lat)*2.5;return <g key={p.name} role="button" tabIndex={0} aria-label={`查看 ${p.name}`} onClick={()=>setPlace(p.name)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setPlace(p.name)}}} className="cursor-pointer"><circle cx={x} cy={y} r={selected?.name===p.name?13:8} fill="var(--accent)"/><text x={Math.min(720,x+18)} y={y+5} fill="currentColor" fontSize="14">{p.name}</text></g>})}
        {!places.some(p=>p.point)&&<text x="450" y="225" textAnchor="middle" fill="currentColor" fontSize="17">记忆已按地点收录，地图坐标尚未公开</text>}
        <text x="10" y="440" fill="currentColor" fontSize="12">180°W</text><text x="440" y="440" fill="currentColor" fontSize="12">0°</text><text x="840" y="440" fill="currentColor" fontSize="12">180°E</text>
      </svg><p className="mt-2 text-right font-mono text-[10px] text-muted">Made with Natural Earth · 公开记忆坐标</p>
    </div>
    <div className="my-7 flex flex-wrap gap-3" aria-label="地点筛选">{places.map(p=><button key={p.name} onClick={()=>setPlace(p.name)} aria-pressed={selected?.name===p.name} className="rounded-full border border-subtle bg-card px-4 py-3 text-sm aria-pressed:border-accent">{p.name} · {p.works.length}</button>)}</div>
    {!selected&&<p className="py-10 text-muted">摄影和随笔填写地点后，会在这里留下足迹。</p>}
    {selected&&<section aria-label={`${selected.name}的记忆`}><h2 className="mb-5 font-serif text-2xl">{selected.name}</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{selected.works.map(e=><Link href={`/entry/${encodeURIComponent(e.slug)}`} key={e.id} className="overflow-hidden rounded-2xl border border-subtle bg-card">
      {"cover_url" in e&&e.cover_url&&<img src={e.cover_url} alt={e.title} loading="lazy" className="aspect-[4/3] w-full object-cover"/>}
      <div className="p-5"><p className="text-xs text-accent">{e.created_at.slice(0,10)}</p><h3 className="mt-2 font-serif text-xl">{e.title}</h3><p className="mt-2 line-clamp-3 text-sm text-muted">{e.excerpt}</p></div>
    </Link>)}</div></section>}
  </main>;
}
