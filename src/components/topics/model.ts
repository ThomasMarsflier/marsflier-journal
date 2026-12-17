import type {Section} from "@/lib/topics/community";
export type Visibility="draft"|"public"|"withdrawn";
export type Question={section?:Section;id:string;title:string;body:string;kind:"practical"|"discussion";author:string;author_id?:string;author_uid?:string;created_at:string;state:Visibility};
export type Answer={id:string;question_id:string;body:string;author:string;author_id?:string;author_uid?:string;created_at:string;state:Visibility;helpful:boolean;perspective?:string;source_url?:string|null};
export type Issue={slug:string;title:string;summary:string;question_ids:string[];answer_ids:string[];published_at:string};
export type Digest={questions:Question[];issues:Issue[];answers?:Answer[];following:boolean;isEditor?:boolean};
export const DEMO_ID="00000000-0000-4000-8000-000000000001";
export const DEMO_USER="preview-editor";
const date="2026-12-17T12:00:00+08:00";
export const sampleQuestion:Question={id:DEMO_ID,section:"study",title:"大学第一年，线代听不懂怎么办？",body:"一节课过去，笔记记满了，但回到宿舍还是不知道从哪道题开始。如果只剩三个晚上，你会先补定义、先做题，还是先找同学讲一遍？也欢迎说说什么情况下你的方法不适用。",kind:"practical",author:"示例提问 · 非真实投稿",author_uid:DEMO_USER,created_at:date,state:"public"};
export const sampleAnswers:Answer[]=[
  ["先用例子抓住定义","如果课上听不懂「核」，不要先把整条定义抄五遍。挑一个 2×2 矩阵，亲手解 Ax=0，再说清楚为什么所有解组成一个子空间。这个办法适合还分不清对象的人；如果你已经知道定义，只是算错，就别停在这一步。"],
  ["从一道典型题倒推","从一题求秩和零空间开始。做完之后给每个步骤写一句「我为什么能这样做」，卡住的那句就是要回去补的地方。适合临近作业截止、但手头有带解例题的时候。"],
  ["找同学把推导讲回去","互相挑一题，不看解答讲两分钟。听的人只追问哪一步不明白，不替对方把题做完。对还能听懂例题、却说不出定理为何成立的人，这比各自再读一遍更容易暴露卡点。"],
].map(([perspective,body],i)=>({id:"sample-"+(i+1),question_id:DEMO_ID,body,perspective,author:"示例答复 "+(i+1),created_at:date,state:"public",helpful:false}));
export const sampleIssue:Issue={slug:"preview-linear-algebra",title:"线代，第一道听不懂的课",summary:"同一个问题，三种起步方式。它们并不互斥：你卡住的是定义、计算，还是说不清为什么？",question_ids:[DEMO_ID],answer_ids:sampleAnswers.map(x=>x.id),published_at:date};
