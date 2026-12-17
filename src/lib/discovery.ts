import type {Entry} from "./types";
import {resolveEntryCollection} from "./collections";
import {isListedEntry} from "./entry-access";

const subjects=[
  ["数学",/数学|代数|微积分|矩阵|极限|概率|函数|几何|定理|坐标|换基|无穷|线性|math/i],
  ["计算机",/计算机|编程|算法|芯片|硬件|软件|机器学习|人工智能|前端|代码|显卡|计算架构|网页开发|\b(ai|cpu|gpu|python|rust|javascript)\b/i],
  ["阅读",/阅读|读书|书评|书单|文学|藏书|小说/],
  ["人文",/历史|社会|人文|哲学|文学|艺术|电影/],
] as const;
export function topicsOf(entry:Entry){
  const text=[entry.title,...entry.tags,entry.excerpt].join(" ");
  const keys=new Set<string>();
  const section=resolveEntryCollection(entry);
  if(entry.type==="photo") keys.add("摄影");
  for(const [label,pattern] of subjects) if(pattern.test(text)) keys.add(label);
  if(section==="tech")keys.add("计算机");
  if(entry.type==="media")keys.add(entry.media_kind==="book"?"阅读":"人文");
  if(section==="figures")keys.add("人文");
  if(section==="study"&&!keys.size)keys.add("学习");
  if(!keys.size||/生活|日常|校园|旅行|散步/.test(text))keys.add("生活");
  return [...keys];
}

export function discover(entries:Entry[]){
  const rows=entries.filter(e=>isListedEntry(e)&&resolveEntryCollection(e)!=="politics")
    .map(entry=>({entry,topics:topicsOf(entry)}));
  const topics=["数学","计算机","摄影","阅读","人文","学习","生活"].filter(t=>rows.some(r=>r.topics.includes(t)));
  return {rows,topics};
}

export const TOPIC_EVENT = "marsflier:open-topic";

export function matchesTopic(row: ReturnType<typeof discover>["rows"][number], topic: string) {
  const q = topic.trim().toLocaleLowerCase();
  if (!q) return true;
  const { entry, topics } = row;
  return topics.some(label => label.toLocaleLowerCase() === q)
    || [entry.title, entry.excerpt, ...entry.tags].some(value => value?.toLocaleLowerCase().includes(q));
}
