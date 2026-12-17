export function previewLine(value:unknown,max=150){
  if(typeof value!=="string")return "";
  const text=value.replace(/!\[[^\]]*\]\([^)]*\)/g," ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g,"$1")
    .replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+)/gm,"")
    .replace(/\s+/g," ").trim();
  const chars=Array.from(text);
  return chars.length>max ? chars.slice(0,max).join("").replace(/[。！？；，、…\s]+$/u,"")+"…" : text;
}

export function briefMatches(q:string,...fields:string[]){
  const haystack=fields.join(" ").normalize("NFKC").toLowerCase();
  return q.normalize("NFKC").toLowerCase().trim().split(/\s+/u).every(term=>haystack.includes(term));
}

export type BriefQuestion={id:string;title:string;excerpt:string;section:string;created_at:string};
