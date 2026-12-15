"use client";

import {useEffect,useState} from "react";
const eventName="mars-season-change";
export function SeasonalToggle(){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{const id=setTimeout(()=>{try{setEnabled(localStorage.getItem("mars-season")==="on")}catch{}},0);return()=>clearTimeout(id)},[]);
  return <button className="rounded-full border border-subtle bg-card px-4 py-2 text-xs text-muted" aria-pressed={enabled} onClick={()=>{const next=!enabled;setEnabled(next);try{localStorage.setItem("mars-season",next?"on":"off")}catch{}window.dispatchEvent(new Event(eventName))}}>{enabled?"关闭季节氛围":"开启季节氛围"}</button>;
}
export function SeasonalAtmosphere(){
  const [season,setSeason]=useState("");
  useEffect(()=>{
    const mq=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>{
      const nav=navigator as Navigator&{connection?:{saveData?:boolean}};
      const device=navigator as Navigator&{deviceMemory?:number};
      let enabled=false;try{enabled=localStorage.getItem("mars-season")==="on"}catch{}
      if(!enabled||mq.matches||nav.connection?.saveData||(device.deviceMemory&&device.deviceMemory<4)||document.hidden){setSeason("");return}
      const month=Number(new Intl.DateTimeFormat("en",{month:"numeric",timeZone:"Asia/Shanghai"}).format(new Date()));
      setSeason(month>=3&&month<=5?"spring":month>=6&&month<=8?"summer":month>=9&&month<=11?"autumn":"winter");
    };
    const id=setTimeout(update,0);window.addEventListener(eventName,update);window.addEventListener("storage",update);document.addEventListener("visibilitychange",update);mq.addEventListener("change",update);
    return()=>{clearTimeout(id);window.removeEventListener(eventName,update);window.removeEventListener("storage",update);document.removeEventListener("visibilitychange",update);mq.removeEventListener("change",update)};
  },[]);
  return season?<div className={`seasonal-atmosphere ${season}`} aria-hidden>{Array.from({length:12},(_,i)=><i key={i} style={{left:`${(i*37)%100}%`,animationDelay:`-${i*1.9}s`,animationDuration:`${18+i%5*3}s`}}/>)}</div>:null;
}
