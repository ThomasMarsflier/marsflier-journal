export const sections=[{id:"general",name:"读者来信",rule:"从具体问题开始，交代背景和你试过的办法。"},
  {id:"study",name:"大学学习",rule:"说明课程和已有基础，分享适用条件。"},
  {id:"making",name:"独立开发",rule:"说清实际做法、验证结果和取舍。"},
  {id:"culture",name:"阅读与生活",rule:"欢迎不同经验，引用作品请注明来源。"}] as const;
export type Section=typeof sections[number]["id"];
export const validSection=(v:unknown):v is Section=>sections.some(s=>s.id===v);
export const sectionName=(v:unknown)=>sections.find(s=>s.id===v)?.name??"读者来信";
export type CommunityHit={kind:"question"|"answer";id:string;question_id:string;title:string;label:string;section:Section};
export type Heat={id:string;title:string;section:Section;responders:number;last_activity:string};
export type Update={kind:"section"|"answer";id:string;title:string;section:Section;changed_at:string;unread:boolean};
export type Signals={subscriptions:Section[];hot:Heat[];updates:Update[];contribution:{answers:number;helpful:number;selected:number}|null};
export const emptySignals:Signals={subscriptions:[],hot:[],updates:[],contribution:null};
