import assert from "node:assert/strict";
import fs from "node:fs";
const {PGlite}=await import(process.env.PGLITE_MODULE??"@electric-sql/pglite");
const pg=new PGlite();
const id=n=>"a11e0936-0a64-4c56-8dfe-"+String(n).padStart(12,"0");
const query=(s,v=[])=>pg.query(s,v);
const rejected=(f,code="42501")=>assert.rejects(f,e=>e.code===code);
try{
  await pg.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to anon,authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as
      'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${id(1)}'), ('${id(2)}'), ('${id(3)}'), ('${id(4)}');
  `);
  for(const f of ["20261217_public_sites.sql","20261218_clippings.sql","20261219_weekly_topics.sql","20261220_reader_issue_history.sql","20261222_topic_moderation.sql"])
    await pg.exec(fs.readFileSync("supabase/migrations/"+f,"utf8"));
  await query("insert into public.topic_curators(user_id) values($1)",[id(3)]);
  async function session(n){
    if(!n){await pg.exec('set role anon; reset "request.jwt.claim.sub"; reset "request.jwt.claims"');return;}
    await pg.exec("set role authenticated");
    await query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);
  }
  await session(1);
  const q=(await query("insert into public.topic_questions(author_id,author,title,body,kind,state) values($1,'Ada','Public title','Public question','discussion','public') returning id",[id(1)])).rows[0].id;
  const draft=(await query("insert into public.topic_questions(author_id,author,title,body,kind,state) values($1,'Ada','Private title','Private question','discussion','draft') returning id",[id(1)])).rows[0].id;
  await session(2);
  const a=(await query("insert into public.topic_answers(question_id,author_id,author,body,state) values($1,$2,'Grace','Public answer','public') returning id",[q,id(2)])).rows[0].id;
  const report=(k,x,reason="spam")=>query("select public.community_report_topic($1,$2,$3,'test rationale')",[k,x,reason]);
  const queue=(s)=>query("select * from public.community_topic_report_queue($1)",[s]);
  const review=(x,d)=>query("select public.community_review_topic_report($1,$2)",[x,d]);
  await rejected(()=>report("answer",a),"P0002");
  await rejected(()=>report("question",draft),"P0002");
  await rejected(()=>report("question",q,"invalid"),"22023");
  await session(null);
  await rejected(()=>report("question",q));
  await session(2);
  await report("question",q);await report("question",q);
  await rejected(()=>queue("pending"));
  await rejected(()=>query("select * from public.community_topic_reports"));
  await session(1);
  await report("answer",a,"privacy");
  await session(3);
  let rows=(await queue("pending")).rows;
  assert.equal(rows.length,2);
  assert(!("reporter_id" in rows[0]));
  const qr=rows.find(r=>r.kind==="question").id, ar=rows.find(r=>r.kind==="answer").id;
  await review(ar,"dismiss");
  assert.equal((await queue("dismissed")).rows.length,1);
  await review(qr,"hide");
  assert.equal((await queue("hidden")).rows.find(r=>r.id===qr).is_held,true);
  await session(null);
  assert.equal((await query("select id from public.topic_questions where id=$1",[q])).rows.length,0);
  assert.equal((await query("select id from public.topic_answers where id=$1",[a])).rows.length,0);
  await session(1);
  await rejected(()=>query("update public.topic_questions set state='public' where id=$1",[q]));
  assert.equal((await query("select author_id,state from public.topic_questions where id=$1",[q])).rows[0].author_id,id(1));
  assert.equal((await query("select state from public.topic_questions where id=$1",[q])).rows[0].state,"draft");
  await session(3);
  await review(qr,"release");
  await session(null);
  assert.equal((await query("select id from public.topic_questions where id=$1",[q])).rows.length,0);
  await session(1);
  await query("update public.topic_questions set state='public' where id=$1",[q]);
  await session(4); await report("question",q);
  await session(3);
  rows=(await queue("pending")).rows;
  await review(rows[0].id,"hide"); await review(qr,"release");
  await session(1); await rejected(()=>query("update public.topic_questions set state='public' where id=$1",[q]));
  await session(4); await rejected(()=>query("insert into public.community_topic_holds(kind,target_id) values('question',$1)",[q]));
  console.log("PASS moderation: confidential reports, curator authorization, scoped hides, no auto-republish, stale-release isolation, parent answer visibility");
}finally{await pg.close();}
