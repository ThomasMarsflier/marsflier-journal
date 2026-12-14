"use client";
import { useEffect,useState } from "react";
import { Clock3 } from "lucide-react";

export function Daylight(){
 const [active,set]=useState(false);
 useEffect(()=>{
   function sync(){
    let enabled=false;
    try{enabled=localStorage.getItem("mars-clock")==="on"}catch{return}
    set(enabled);
    const root=document.documentElement;
    if(!enabled){delete root.dataset.hourTone;return}
    const h=new Date().getHours();
    const tone=h<5||h>=23?"midnight":h<8?"dawn":h<16?"day":h<19?"gold":"night";
    root.dataset.hourTone=tone;
    const dark=tone==="night"||tone==="midnight";
    root.classList.toggle("dark",dark);
    root.style.colorScheme=dark?"dark":"light";
    window.dispatchEvent(new Event("mars-theme"));
   }
   sync();
   const timer=setInterval(sync,60000);
   window.addEventListener("mars-clock",sync);
   return ()=>{clearInterval(timer);window.removeEventListener("mars-clock",sync)};
 },[]);
 return <button className="grid size-9 shrink-0 place-items-center rounded-full border border-subtle text-muted aria-pressed:bg-accent aria-pressed:text-canvas" aria-pressed={active} aria-label="跟随当地时间切换主题" title={active?"关闭自动光影":"跟随当地时间切换主题"} onClick={()=>{
   try{localStorage.setItem("mars-clock",active?"off":"on")}catch{return}
   window.dispatchEvent(new Event("mars-clock"));
 }}><Clock3 size={16}/></button>
}
