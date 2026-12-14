"use client";
import {useRef,useState} from "react";
export function LibraryPass({name,number,date,read,saved}:{name:string;number:string;date:string;read:number;saved:number}){
 const card=useRef<HTMLDivElement>(null);
 const [error,setError]=useState(false);
 async function save(){
   try{
    const {toPng}=await import("html-to-image");
    if(!card.current)return;
    const a=document.createElement("a");
    a.download="Marsflier-"+number+".png";
    a.href=await toPng(card.current,{pixelRatio:3,skipFonts:true});
    a.click();setError(false);
   }catch{setError(true)}
 }
 return <>
  <div ref={card} className="library-pass">
    <small>MARSFLIER　/　PRIVATE LIBRARY</small>
    <strong>{name}</strong><span>NO. {number}　·　{date}</span>
    <div>近期阅读 {read}　 /　 收藏 {saved}</div>
    <i>{read>=10?"常读":read?"初阅":"初见"}</i>
  </div>
  <button onClick={save} className="mt-3 text-xs text-muted underline underline-offset-4">{error?"保存失败，点此重试":"保存借阅证 ↓"}</button>
 </>
}
